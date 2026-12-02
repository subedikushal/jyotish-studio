#!/usr/bin/env python3
"""Compares the published tables of Bikram Sambat month lengths kept in tools/data/bs (see the README there for
where each came from) and prints the table used by src/engine/bs.ts, with every year in which the sources disagree.

A year's lengths are taken from Hamro Patro's published calendar where it has one (B.S. 2000 onward), which also
gives the Gregorian date each month starts on; before that, from the majority of the other sources."""
import csv, json, re, sys, datetime
from collections import Counter
D = __file__.rsplit("/", 1)[0] + "/data/bs/"
src = {}
src["nepali-datetime"] = {int(r[0]): [int(x) for x in r[1:13]] for r in list(csv.reader(open(D + "nepali-datetime.csv")))[1:]}
src["medic"] = {int(k): v for k, v in json.load(open(D + "medic.json")).items()}
t = open(D + "ashok095.py").read()
t = t[t.index("YEAR_MONTH_DAYS_BS"):]
t = t[:t.index("}")]
src["ashok095"] = {int(m.group(1)): [int(x) for x in m.group(2).split(",")] for m in re.finditer(r"^\s*(\d{4}): \[([\d, ]+)\]", t, re.M)}
src["remotemerge"] = {}
for m in re.finditer(r"years\[(\d{4})\] = (?:\[([\d, ]+)\]|years\[(\d{4})\]);", open(D + "remotemerge.ts").read()):
    src["remotemerge"][int(m.group(1))] = [int(x) for x in m.group(2).split(",")][:12] if m.group(2) else src["remotemerge"][int(m.group(3))]
t = open(D + "subeshb1.ts").read()
src["subeshb1"] = {}
for m in re.finditer(r"['\"]?(\d{4})['\"]?:\s*\{([^}]*)\}", t):
    v = [int(x) for x in re.findall(r":\s*(\d+)", m.group(2))]
    if len(v) >= 12: src["subeshb1"][int(m.group(1))] = v[:12]
t = open(D + "sandipghimire.ts").read()
src["sandipghimire"] = {int(m.group(1)): [int(x) for x in m.group(2).split(",")][:12] for m in re.finditer(r"year: (\d{4}),\s*days: \[([\d, ]+)\]", t)}
hp = json.load(open(D + "hamropatro.json"))["months"]
hamro = {}
for y in range(2000, 2101):
    if all(f"{y}-{m:02d}" in hp for m in range(1, 13)): hamro[y] = ([hp[f"{y}-{m:02d}"]["days"] for m in range(1, 13)], hp[f"{y}-01"]["startAd"])
for k, v in src.items(): print(f"# {k}: {min(v)} to {max(v)} ({len(v)} years)", file=sys.stderr)
print(f"# hamropatro: {min(hamro)} to {max(hamro)}", file=sys.stderr)

FIRST, LAST = int(sys.argv[1]) if len(sys.argv) > 1 else 1975, int(sys.argv[2]) if len(sys.argv) > 2 else 2083
table, notes = {}, []
for y in range(FIRST, LAST + 1):
    have = {k: tuple(v[y]) for k, v in src.items() if y in v}
    votes = Counter(have.values())
    top, n = votes.most_common(1)[0]
    if y in hamro:
        pick = tuple(hamro[y][0])
        if pick != top or len(votes) > 1: notes.append(f"{y}: Hamro Patro {' '.join(map(str, pick))}; differing: {', '.join(k for k, v in have.items() if v != pick) or 'none'}")
    else:
        pick = top
        if len(votes) > 1: notes.append(f"{y}: majority {n} of {len(have)} {' '.join(map(str, pick))}; differing: {', '.join(k + ' (' + ' '.join(map(str, v)) + ')' for k, v in have.items() if v != pick)}")
    table[y] = list(pick)
# Chain from the anchor 1 Baishakh 1975 = 13 April 1918 and check every Hamro Patro month start and the year lengths.
day = datetime.date(1918, 4, 13)
for y in range(1975, FIRST): day += datetime.timedelta(sum(src["nepali-datetime"][y]))
bad = []
for y in range(FIRST, LAST + 1):
    if sum(table[y]) not in (365, 366): bad.append(f"{y}: {sum(table[y])} days")
    d = day
    for m in range(12):
        key = f"{y}-{m + 1:02d}"
        if key in hp and y in hamro and hp[key]["startAd"] != d.isoformat(): bad.append(f"{key}: chain {d} against Hamro Patro {hp[key]['startAd']}")
        d += datetime.timedelta(table[y][m])
    day = d
print("# end of the table:", f"{LAST}-12-{table[LAST][11]} BS =", day - datetime.timedelta(1), file=sys.stderr)
print("# problems:", bad or "none", file=sys.stderr)
print("# disputed years:", file=sys.stderr)
for n in notes: print("#   " + n, file=sys.stderr)
print(json.dumps({"first": FIRST, "last": LAST, "months": [table[y] for y in range(FIRST, LAST + 1)]}))
