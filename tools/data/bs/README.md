# Bikram Sambat month lengths: sources

`src/engine/bs.ts` holds a table of B.S. month lengths. `python3 tools/build-bs.py 1975 2083 > tools/data/bs/table-1975-2083.json` compares the sources below and writes the verified part of it; the comparison (which years the sources dispute) is printed on standard error.

| File | Source | Licence | Years |
| --- | --- | --- | --- |
| `nepali-datetime.csv` | amitgaru/nepali-datetime, `nepali_datetime/data/calendar_bs.csv` | Apache-2.0 | 1975 to 2100 |
| `medic.json` | medic/bikram-sambat, `test-data/daysInMonth.json` | Apache-2.0 | 1970 to 2090 |
| `ashok095.py` | ashok095/bikram-sambat, `bikram_sambat/data/calendar_data.py` | MIT | 1901 to 2199 |
| `remotemerge.ts` | remotemerge/nepali-date-converter, `years.ts` | MIT | 1975 to 2099 |
| `sandipghimire.ts` | SandipGhimire/Nepali-Date-Library-NodeJS, `Constants.ts` | MIT | 1976 to 2100 |
| `subeshb1.ts` | subeshb1/Nepali-Date, `src/date-config.ts` | MIT | 2000 to 2090 |
| `hamropatro.json` | month lengths and Gregorian start dates shown by Hamro Patro, as collected by santosh-kafle/bikram-sambat-date | (facts) | 2000 to 2100 |

The copies of `ashok095.py`, `remotemerge.ts`, `sandipghimire.ts`, `hamropatro.json` and the `kafle-*` files were taken from santosh-kafle/bikram-sambat-date (`data/sources`, `data/references`), whose report (`kafle-report.md`) reaches the same decisions for the disputed years.

Rule: for a year Hamro Patro has published (2000 onward) its lengths are used and every month start is checked against the chain from 1 Baishakh 1975 = 13 April 1918; before 2000 the majority of the libraries is used. Verified range: B.S. 1975 to 2083 (13 April 1918 to 13 April 2027). Disputed years inside it: 1975, 1977, 1981, 1989, 1991, 1993, 1998 (majority taken) and 2062 (Hamro Patro taken). Years 1901 to 1974 and 2084 to 2199 in `bs.ts` come from `ashok095.py` alone and are projections; dates there can be a day off, and the engine marks them `approximate`. Extend the verified range when the official calendar of a new year is published.
