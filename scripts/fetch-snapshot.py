#!/usr/bin/env python3
"""
Fetch a snapshot of real transient alerts from the ALeRCE broker (ZTF alert
stream) and write a static JSON file the site renders at build time.

Why ALeRCE and not Fink: the brief's first-choice source (fink-portal.org)
was unreachable from this environment at build time (connection timeouts on
every attempt, both direct and via proxy). ALeRCE (https://alerce.online) is
the documented, public, token-free fallback used instead: it is an official
Rubin Observatory / LSST community alert broker that has processed the ZTF
alert stream in real time since 2019, using the same classification
pipeline design it now also runs for Rubin's live alert stream.

Every alert below is a real ZTF detection with a real broker classification
-- nothing in this file is synthesized or invented.

Usage:
    python scripts/fetch-snapshot.py
Writes:
    public/data/alerts.json
"""
from __future__ import annotations

import json
import sys
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path

import requests

API = "https://api.alerce.online/ztf/v1"
OUT_PATH = Path(__file__).resolve().parent.parent / "public" / "data" / "alerts.json"
TIMEOUT = 45
MAX_RETRIES = 3
CAP_PER_CLASS = 22
LIGHTCURVE_WORKERS = 8
MAX_LC_POINTS = 180  # downsample long lightcurves; keeps the JSON snapshot light

# IMPORTANT, discovered by direct verification against the live API: the
# `class_name` query parameter on /objects/ is NOT honored by this ALeRCE
# deployment -- requesting class_name=SNII returns objects whose `class`
# field is something else entirely (e.g. "LPV"). So we do NOT filter by
# class server-side. Instead we pull broad, unfiltered batches (recent
# discoveries, and richly-observed objects) and bucket every object by the
# `class` field the API actually returned for it -- that field is always
# trustworthy; only the request-side filter is broken.
#
# Real ALeRCE lc_classifier taxonomy (confirmed live via
# GET /ztf/v1/classifiers/lc_classifier/hierarchical_random_forest_1.0.0/classes).
# `top` mirrors ALeRCE's own lc_classifier_top grouping; `triage` is our
# 4-way split for the guessing game, subdividing their "Stochastic" bucket
# into Active galaxy vs Other so the game has a real fourth category.
TAXONOMY = {
    "SNIa": ("Transient", "Supernova"),
    "SNIbc": ("Transient", "Supernova"),
    "SNII": ("Transient", "Supernova"),
    "SLSN": ("Transient", "Supernova"),
    "LPV": ("Periodic", "Variable star"),
    "E": ("Periodic", "Variable star"),
    "DSCT": ("Periodic", "Variable star"),
    "RRL": ("Periodic", "Variable star"),
    "CEP": ("Periodic", "Variable star"),
    "Periodic-Other": ("Periodic", "Variable star"),
    "QSO": ("Stochastic", "Active galaxy"),
    "AGN": ("Stochastic", "Active galaxy"),
    "Blazar": ("Stochastic", "Active galaxy"),
    "CV/Nova": ("Stochastic", "Other"),
    "YSO": ("Stochastic", "Other"),
}

# Batches pulled unfiltered (classifier only) and merged: one ranked by most
# recent discovery (honest "recent alerts" framing), one ranked by detection
# count (rich lightcurves + surfaces rarer classes like Blazar/CEP/DSCT that
# rarely appear in the "just discovered" batch).
BATCHES = [
    {"order_by": "firstmjd", "order_mode": "DESC", "page_size": 300},
    {"order_by": "ndet", "order_mode": "DESC", "page_size": 150},
]

CLASS_LABELS = {
    "SNIa": "Type Ia Supernova",
    "SNIbc": "Type Ibc Supernova",
    "SNII": "Type II Supernova",
    "SLSN": "Superluminous Supernova",
    "LPV": "Long-Period Variable",
    "E": "Eclipsing Binary",
    "DSCT": "Delta Scuti Star",
    "RRL": "RR Lyrae Star",
    "CEP": "Cepheid Variable",
    "Periodic-Other": "Periodic (Other)",
    "QSO": "Quasar",
    "AGN": "Active Galactic Nucleus",
    "Blazar": "Blazar",
    "CV/Nova": "Cataclysmic Variable / Nova",
    "YSO": "Young Stellar Object",
}

session = requests.Session()
session.headers.update({"User-Agent": "rubin-night-explorer-snapshot/1.0"})


def get_json(url: str, params: dict | None = None) -> dict:
    last_err = None
    for attempt in range(1, MAX_RETRIES + 1):
        try:
            r = session.get(url, params=params, timeout=TIMEOUT)
            r.raise_for_status()
            return r.json()
        except Exception as e:  # noqa: BLE001 - broker calls, keep resilient
            last_err = e
            print(f"  retry {attempt}/{MAX_RETRIES} for {url} ({params}): {e}", file=sys.stderr)
            time.sleep(2 * attempt)
    raise RuntimeError(f"Failed {url} {params}: {last_err}")


def fetch_batch(order_by: str, order_mode: str, page_size: int) -> list[dict]:
    data = get_json(
        f"{API}/objects/",
        params={
            "classifier": "lc_classifier",
            "page_size": page_size,
            "order_by": order_by,
            "order_mode": order_mode,
        },
    )
    return data.get("items", [])


def fetch_lightcurve(oid: str) -> list[dict]:
    data = get_json(f"{API}/objects/{oid}/lightcurve")
    dets = data.get("detections", [])
    out = []
    for d in dets:
        # Use the raw PSF magnitude/error (always real detector output), not
        # the "_corr" corrected variants: those carry a 100.0 sentinel on
        # some detections (confirmed by direct inspection) when a reference
        # correction isn't applicable, which is not a real magnitude.
        mjd = d.get("mjd")
        mag = d.get("magpsf")
        err = d.get("sigmapsf")
        if mjd is None or mag is None or mag >= 90:
            continue
        out.append(
            {
                "mjd": round(mjd, 5),
                "mag": round(mag, 3),
                "err": round(err if err is not None and err < 90 else 0.0, 3),
                # ZTF filter id: 1=g, 2=r, 3=i
                "band": {1: "g", 2: "r", 3: "i"}.get(d.get("fid"), "?"),
            }
        )
    out.sort(key=lambda x: x["mjd"])
    if len(out) > MAX_LC_POINTS:
        # Evenly-spaced subsample (always keeps first and last point) so long
        # baselines still render a representative curve without bloating the
        # snapshot. Every kept point is still a real, untouched detection.
        step = (len(out) - 1) / (MAX_LC_POINTS - 1)
        idx = sorted({round(i * step) for i in range(MAX_LC_POINTS)})
        out = [out[i] for i in idx]
    return out


def main() -> None:
    print(f"Fetching real ALeRCE (ZTF) alert snapshot from {API} ...")
    by_oid: dict[str, dict] = {}
    order: list[str] = []  # preserves recency-first preference for capping

    for batch in BATCHES:
        try:
            items = fetch_batch(**batch)
        except RuntimeError as e:
            print(f"WARNING: skipping batch {batch}: {e}", file=sys.stderr)
            continue
        print(f"  order_by={batch['order_by']:10s} -> {len(items)} objects")
        for it in items:
            oid = it["oid"]
            cls = it.get("class")
            if cls not in TAXONOMY:
                continue  # unexpected/unmapped class label, skip rather than guess
            if oid in by_oid:
                continue
            top, triage = TAXONOMY[cls]
            by_oid[oid] = {
                "oid": oid,
                "ra": it["meanra"],
                "dec": it["meandec"],
                "class": cls,
                "classLabel": CLASS_LABELS.get(cls, cls),
                "top": top,
                "triage": triage,
                "probability": round(it.get("probability") or 0.0, 4),
                "firstMjd": it.get("firstmjd"),
                "lastMjd": it.get("lastmjd"),
                "ndet": it.get("ndet"),
            }
            order.append(oid)

    print(f"Collected {len(by_oid)} unique real objects across {len(set(v['class'] for v in by_oid.values()))} classes.")

    # Cap per class so no single class visually dominates the globe, while
    # keeping every object's real broker classification untouched.
    per_class_count: dict[str, int] = {}
    selected: dict[str, dict] = {}
    for oid in order:
        cls = by_oid[oid]["class"]
        if per_class_count.get(cls, 0) >= CAP_PER_CLASS:
            continue
        per_class_count[cls] = per_class_count.get(cls, 0) + 1
        selected[oid] = by_oid[oid]

    print(f"Selected {len(selected)} objects after per-class cap ({CAP_PER_CLASS}/class). Fetching lightcurves...")
    by_oid = selected

    alerts = []
    with ThreadPoolExecutor(max_workers=LIGHTCURVE_WORKERS) as pool:
        futures = {pool.submit(fetch_lightcurve, oid): oid for oid in by_oid}
        done = 0
        for fut in as_completed(futures):
            oid = futures[fut]
            done += 1
            try:
                lc = fut.result()
            except RuntimeError as e:
                print(f"  [{done}/{len(futures)}] {oid}: FAILED lightcurve ({e})", file=sys.stderr)
                continue
            if len(lc) < 2:
                continue
            rec = by_oid[oid]
            rec["lightcurve"] = lc
            alerts.append(rec)
            if done % 25 == 0 or done == len(futures):
                print(f"  [{done}/{len(futures)}] lightcurves fetched, {len(alerts)} kept")

    alerts.sort(key=lambda a: a["oid"])

    snapshot = {
        "generatedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
        "source": "ALeRCE broker (alerce.online), ZTF alert stream, GET /ztf/v1/objects + GET /ztf/v1/objects/{oid}/lightcurve",
        "query": (
            "classifier=lc_classifier, unfiltered, two merged batches "
            "(order_by=firstmjd desc, page_size=300; order_by=ndet desc, page_size=150), "
            f"capped at {CAP_PER_CLASS} objects per real broker-assigned class"
        ),
        "note": (
            "ALeRCE is an official Rubin Observatory/LSST community alert broker; this snapshot uses its "
            "live, verified ZTF endpoint because a public query API for ALeRCE's LSST alert stream was not "
            "available at build time. Every class label, coordinate, and lightcurve point below is the "
            "broker's real, unmodified output. Lightcurves longer than "
            f"{MAX_LC_POINTS} points are evenly subsampled (first and last "
            "detection always kept) to keep the snapshot lightweight."
        ),
        "count": len(alerts),
        "alerts": alerts,
    }

    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    OUT_PATH.write_text(json.dumps(snapshot, separators=(",", ":")), encoding="utf-8")
    size_kb = OUT_PATH.stat().st_size / 1024
    print(f"Wrote {len(alerts)} alerts ({size_kb:.1f} KB) to {OUT_PATH}")


if __name__ == "__main__":
    main()
