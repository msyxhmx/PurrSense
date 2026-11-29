#!/usr/bin/env python3
"""Suggest cat_id_min_similarity from real rescans.

1. On the phone, register each cat, then rescan each one a few times.
2. Capture the scores while scanning:
       adb logcat -c && adb logcat -s CatId > scans.txt
3. Run, listing the cat that was really in each photo, in scan order:
       python3 tools/calibrate_cat_id.py scans.txt --truth Mochi,Mochi,Mochi,Luna,Luna,Luna,Bob,Bob,Bob
   Use "none" for a photo of an unregistered cat or a non-cat.

Same-cat ("genuine") scores should sit above every different-cat ("impostor") score.
The suggestion is the midpoint of the gap; if the two ranges overlap, the embedder can't
separate these cats at any threshold and the script says so.
"""
import argparse
import re
import sys

LINE = re.compile(r"scores (.+?) threshold=")


def parse(path):
    scans = []
    with open(path, encoding="utf-8", errors="replace") as f:
        for line in f:
            m = LINE.search(line)
            if m:
                pairs = (p.rsplit("=", 1) for p in m.group(1).split(", "))
                scans.append({name: float(score) for name, score in pairs})
    return scans


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("log")
    ap.add_argument("--truth", required=True, help="comma-separated true cat per scan, or 'none'")
    args = ap.parse_args()

    scans = parse(args.log)
    truth = [t.strip() for t in args.truth.split(",")]
    if len(scans) != len(truth):
        sys.exit(f"{len(scans)} scans in the log but {len(truth)} names in --truth")

    genuine, impostor = [], []
    for i, (scores, true_cat) in enumerate(zip(scans, truth), 1):
        best = max(scores, key=scores.get)
        mark = "ok" if best == true_cat else "WRONG BEST"
        print(f"scan {i}: true={true_cat:<10} best={best}={scores[best]:.3f}  {mark}")
        for name, s in scores.items():
            (genuine if name == true_cat else impostor).append(s)

    print()
    if genuine:
        print(f"same cat:      n={len(genuine):<3} min={min(genuine):.3f} max={max(genuine):.3f}")
    if impostor:
        print(f"different cat: n={len(impostor):<3} min={min(impostor):.3f} max={max(impostor):.3f}")
    if not genuine or not impostor:
        sys.exit("Need both same-cat and different-cat scores to suggest a threshold.")

    lo, hi = max(impostor), min(genuine)
    if lo < hi:
        print(f"\nGap {lo:.3f}..{hi:.3f}. Suggested cat_id_min_similarity = {(lo + hi) / 2:.2f}")
        print("Few scans, so treat this as a starting value, not a measured accuracy.")
    else:
        fa = sum(s >= hi for s in impostor)
        print(f"\nOVERLAP: {fa} different-cat score(s) reach the lowest same-cat score ({hi:.3f}).")
        print("No threshold separates these cats. Keep the placeholder and note it as a known limitation.")


if __name__ == "__main__":
    main()
