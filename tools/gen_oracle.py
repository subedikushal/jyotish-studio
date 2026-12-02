#!/usr/bin/env python3
"""Generate reference values from Swiss Ephemeris for the engine's astronomy tests.

Swiss Ephemeris is used here only as a development-time test oracle (it is the library the
reference desktop program calls for planetary positions). It is not shipped with the site.

Usage: python tools/gen_oracle.py [ephemeris_dir]
Writes tests/oracle/astro.json.
"""
import json
import os
import random
import sys

import swisseph as swe

EPHE = sys.argv[1] if len(sys.argv) > 1 else os.environ.get("SE_EPHE_PATH", "")
if EPHE and os.path.isdir(EPHE):
    swe.set_ephe_path(EPHE)
    BASE = swe.FLG_SWIEPH
else:
    BASE = swe.FLG_MOSEPH
FLAGS = BASE | swe.FLG_SPEED

BODIES = {"Sun": swe.SUN, "Moon": swe.MOON, "Mercury": swe.MERCURY, "Venus": swe.VENUS, "Mars": swe.MARS, "Jupiter": swe.JUPITER, "Saturn": swe.SATURN, "Uranus": swe.URANUS, "Neptune": swe.NEPTUNE, "Pluto": swe.PLUTO}
AYANAMSAS = {"lahiri": swe.SIDM_LAHIRI, "raman": swe.SIDM_RAMAN, "kp": swe.SIDM_KRISHNAMURTI, "fagan": swe.SIDM_FAGAN_BRADLEY, "yukteshwar": swe.SIDM_YUKTESHWAR, "ushashashi": swe.SIDM_USHASHASHI, "bhasin": swe.SIDM_JN_BHASIN, "deluce": swe.SIDM_DELUCE, "djwhalkhul": swe.SIDM_DJWHAL_KHUL, "trueChitraSE": swe.SIDM_TRUE_CITRA}
PLACES = [("Delhi", 28.6139, 77.2090, 216.0), ("Chennai", 13.0827, 80.2707, 6.0), ("Boston", 42.3601, -71.0589, 43.0), ("Sydney", -33.8688, 151.2093, 58.0), ("London", 51.5074, -0.1278, 11.0), ("Quito", -0.1807, -78.4678, 2850.0), ("Reykjavik", 64.1466, -21.9426, 0.0)]
HOUSE_SYSTEMS = "PKORCBTXE"


def epoch_record(jd):
    rec = {"jd_ut": jd, "deltat_days": swe.deltat(jd), "bodies": {}}
    for name, ipl in BODIES.items():
        xx, _ = swe.calc_ut(jd, ipl, FLAGS)
        rec["bodies"][name] = [xx[0], xx[1], xx[2], xx[3]]
        xe, _ = swe.calc_ut(jd, ipl, FLAGS | swe.FLG_EQUATORIAL)
        rec["bodies"][name] += [xe[0], xe[1]]
        rec.setdefault("bodiesTrue", {})[name] = swe.calc_ut(jd, ipl, FLAGS | swe.FLG_TRUEPOS)[0][0]
    rec["meanNode"] = swe.calc_ut(jd, swe.MEAN_NODE, FLAGS)[0][0]
    rec["trueNode"] = swe.calc_ut(jd, swe.TRUE_NODE, FLAGS)[0][0]
    nut = swe.calc_ut(jd, swe.ECL_NUT, BASE)[0]
    rec["obliquityTrue"], rec["obliquityMean"], rec["nutLon"] = nut[0], nut[1], nut[2]
    rec["gast_hours"] = swe.sidtime(jd)
    rec["ayanamsa"] = {}
    for name, mode in AYANAMSAS.items():
        swe.set_sid_mode(mode, 0, 0)
        rec["ayanamsa"][name] = swe.get_ayanamsa_ut(jd)
    spica = swe.fixstar_ut("Spica", jd, FLAGS)[0][0]
    rec["spica"] = spica
    # The reference program's "True Lahiri/Chitrapaksha": apparent tropical longitude of Spica minus 180 degrees.
    rec["ayanamsa"]["trueChitraSpica"] = (spica - 180.0) % 360.0
    rec["spicaTrue"] = swe.fixstar_ut("Spica", jd, FLAGS | swe.FLG_TRUEPOS)[0][0]
    return rec


def house_record(jd, lat, lon):
    rec = {"jd_ut": jd, "lat": lat, "lon": lon, "systems": {}}
    for hs in HOUSE_SYSTEMS:
        try:
            cusps, ascmc = swe.houses_ex(jd, lat, lon, hs.encode())
        except Exception:
            continue
        rec["systems"][hs] = list(cusps)
        rec["asc"], rec["mc"], rec["armc"] = ascmc[0], ascmc[1], ascmc[2]
    return rec


def rise_record(jd, lat, lon, alt):
    geopos = (lon, lat, alt)
    defs = {"centerTrue": swe.BIT_DISC_CENTER | swe.BIT_NO_REFRACTION, "limbTrue": swe.BIT_NO_REFRACTION, "limbApparent": 0, "centerApparent": swe.BIT_DISC_CENTER}
    rec = {"jd_ut_start": jd, "lat": lat, "lon": lon, "alt": alt, "sun": {}, "moon": {}}
    for key, bits in defs.items():
        for label, ev in (("rise", swe.CALC_RISE), ("set", swe.CALC_SET)):
            try:
                res, tret = swe.rise_trans(jd, swe.SUN, ev | bits, geopos, 1013.25, 15.0, BASE)
                rec["sun"][f"{label}_{key}"] = tret[0] if res == 0 else None
            except Exception:
                rec["sun"][f"{label}_{key}"] = None
    for label, ev in (("rise", swe.CALC_RISE), ("set", swe.CALC_SET)):
        try:
            res, tret = swe.rise_trans(jd, swe.MOON, ev, geopos, 1013.25, 15.0, BASE)
            rec["moon"][label] = tret[0] if res == 0 else None
        except Exception:
            rec["moon"][label] = None
    return rec


def main():
    rng = random.Random(108)
    jd_lo, jd_hi = swe.julday(1800, 1, 1, 0.0), swe.julday(2399, 12, 31, 0.0)
    named = [swe.julday(1869, 10, 2, 7.3333 - 4.654444), swe.julday(1947, 8, 14, 18.5), swe.julday(1970, 4, 4, 12.3444), swe.julday(2000, 1, 1, 12.0), swe.julday(2026, 11, 21, 0.0)]
    epochs = named + [rng.uniform(jd_lo, jd_hi) for _ in range(60)]
    out = {"meta": {"swisseph": swe.version, "ephemeris": "swieph files" if BASE == swe.FLG_SWIEPH else "moshier", "flags": "geocentric apparent, true equinox of date"}, "epochs": [epoch_record(jd) for jd in epochs], "houses": [], "riseset": []}
    for i in range(40):
        jd = rng.uniform(swe.julday(1900, 1, 1, 0.0), swe.julday(2100, 1, 1, 0.0))
        _, lat, lon, _ = PLACES[i % (len(PLACES) - 1)]  # exclude the polar-ish place for houses
        out["houses"].append(house_record(jd, lat, lon))
    for i in range(42):
        jd = float(int(rng.uniform(swe.julday(1900, 1, 1, 0.0), swe.julday(2100, 1, 1, 0.0)))) + 0.5
        _, lat, lon, alt = PLACES[i % len(PLACES)]
        out["riseset"].append(rise_record(jd - lon / 360.0, lat, lon, alt))
    dest = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "tests", "oracle", "astro.json")
    os.makedirs(os.path.dirname(dest), exist_ok=True)
    with open(dest, "w") as fh:
        json.dump(out, fh)
    print("wrote", os.path.normpath(dest), "epochs", len(out["epochs"]), "houses", len(out["houses"]), "riseset", len(out["riseset"]), "| ephemeris:", out["meta"]["ephemeris"])


if __name__ == "__main__":
    main()
