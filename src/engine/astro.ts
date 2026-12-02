/**
 * Astronomy layer: time, apparent geocentric positions, lunar nodes, nutation, sidereal time,
 * ascendant and house cusps, rise/set, ayanamsa.
 *
 * Positions come from astronomy-engine (MIT). Every quantity here is checked in tests/astro.test.ts
 * against Swiss Ephemeris reference values (tests/oracle/astro.json).
 * Angles are degrees, times are Julian days in UT unless a name says otherwise.
 */
import * as A from "astronomy-engine";

export const J2000 = 2451545.0;
export const J1900 = 2415020.0;
const RAD = Math.PI / 180;
const ASEC = 1 / 3600;

export const norm360 = (x: number): number => ((x % 360) + 360) % 360;
/** Signed difference a-b folded into (-180, 180]. */
export const diff180 = (a: number, b: number): number => {
  const d = norm360(a - b);
  return d > 180 ? d - 360 : d;
};
const sind = (x: number) => Math.sin(x * RAD);
const cosd = (x: number) => Math.cos(x * RAD);
const tand = (x: number) => Math.tan(x * RAD);
const asind = (x: number) => Math.asin(Math.max(-1, Math.min(1, x))) / RAD;
const atand = (x: number) => Math.atan(x) / RAD;
const atan2d = (y: number, x: number) => Math.atan2(y, x) / RAD;

// ---------------------------------------------------------------- calendar

/** Julian day from a civil date. `hour` is decimal hours UT. */
export function julianDay(year: number, month: number, day: number, hour = 0, gregorian = true): number {
  let y = year;
  let m = month;
  if (m <= 2) {
    y -= 1;
    m += 12;
  }
  const b = gregorian ? 2 - Math.floor(y / 100) + Math.floor(Math.floor(y / 100) / 4) : 0;
  return Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + day + b - 1524.5 + hour / 24;
}

export interface CivilDate {
  year: number;
  month: number;
  day: number;
  hour: number;
}

/** Civil date from a Julian day. */
export function fromJulianDay(jd: number, gregorian = true): CivilDate {
  const z = Math.floor(jd + 0.5);
  const f = jd + 0.5 - z;
  let a = z;
  if (gregorian) {
    const alpha = Math.floor((z - 1867216.25) / 36524.25);
    a = z + 1 + alpha - Math.floor(alpha / 4);
  }
  const b = a + 1524;
  const c = Math.floor((b - 122.1) / 365.25);
  const d = Math.floor(365.25 * c);
  const e = Math.floor((b - d) / 30.6001);
  const day = b - d - Math.floor(30.6001 * e);
  const month = e < 14 ? e - 1 : e - 13;
  const year = month > 2 ? c - 4716 : c - 4715;
  return { year, month, day, hour: f * 24 };
}

/** Weekday of the civil day containing `jd` (0 = Sunday). */
export const weekdayOfJd = (jd: number): number => ((Math.floor(jd + 1.5) % 7) + 7) % 7;

export const timeOf = (jdUT: number): A.AstroTime => A.MakeTime(jdUT - J2000);
export const jdOf = (t: A.AstroTime): number => t.ut + J2000;
/** TT - UT in days. */
export const deltaT = (jdUT: number): number => {
  const t = timeOf(jdUT);
  return t.tt - t.ut;
};
/** Julian centuries of TT since J2000. */
const centuriesTT = (jdUT: number): number => timeOf(jdUT).tt / 36525;

// ---------------------------------------------------------------- nutation and obliquity

/** Nutation in longitude and obliquity (degrees), IAU 2000B truncated to the five largest terms. */
export function nutation(jdUT: number): { dpsi: number; deps: number } {
  const t = centuriesTT(jdUT);
  const as2r = Math.PI / 648000;
  const mod = (x: number) => (x % 1296000) * as2r;
  const elp = mod(1287104.79305 + t * 129596581.0481);
  const f = mod(335779.526232 + t * 1739527262.8478);
  const d = mod(1072260.70369 + t * 1602961601.209);
  const om = mod(450160.398036 - t * 6962890.5431);
  let dp = 0;
  let de = 0;
  const add = (arg: number, ps: number, pst: number, pc: number, ec: number, ect: number, es: number) => {
    const s = Math.sin(arg);
    const c = Math.cos(arg);
    dp += (ps + pst * t) * s + pc * c;
    de += (ec + ect * t) * c + es * s;
  };
  add(om, -172064161, -174666, 33386, 92052331, 9086, 15377);
  add(2 * (f - d + om), -13170906, -1675, -13696, 5730336, -3015, -4587);
  add(2 * (f + om), -2276413, -234, 2796, 978459, -485, 1374);
  add(2 * om, 2074554, 207, -698, -897492, 470, -291);
  add(elp, 1475877, -3633, 11817, 73871, -184, -1924);
  return { dpsi: (-0.000135 + dp * 1e-7) * ASEC, deps: (0.000388 + de * 1e-7) * ASEC };
}

/** Mean obliquity of the ecliptic (IAU 2006), degrees. */
export function meanObliquity(jdUT: number): number {
  const t = centuriesTT(jdUT);
  return (84381.406 + t * (-46.836769 + t * (-0.0001831 + t * (0.0020034 + t * (-0.000000576 - t * 0.0000000434))))) * ASEC;
}

export const trueObliquity = (jdUT: number): number => meanObliquity(jdUT) + nutation(jdUT).deps;

// ---------------------------------------------------------------- bodies

export type Planet = "Sun" | "Moon" | "Mars" | "Mercury" | "Jupiter" | "Venus" | "Saturn" | "Uranus" | "Neptune" | "Pluto";
const BODY: Record<Planet, A.Body> = { Sun: A.Body.Sun, Moon: A.Body.Moon, Mars: A.Body.Mars, Mercury: A.Body.Mercury, Jupiter: A.Body.Jupiter, Venus: A.Body.Venus, Saturn: A.Body.Saturn, Uranus: A.Body.Uranus, Neptune: A.Body.Neptune, Pluto: A.Body.Pluto };

export interface Position {
  /** Apparent tropical ecliptic longitude, true equinox of date. */
  lon: number;
  lat: number;
  /** Distance in AU. */
  dist: number;
  /** Longitude speed, degrees per day. */
  speed: number;
}

/**
 * "true" is the geometric position at the instant (no light-time, aberration or deflection),
 * which is Swiss Ephemeris SEFLG_TRUEPOS and the reference program's default. "apparent" adds
 * light-time and annual aberration.
 */
export type PositionMode = "true" | "apparent";

const posCache = new Map<string, Position>();
const CACHE_MAX = 20000;

/** Geocentric vector of a body in the J2000 equatorial frame. */
function geoVector(body: Planet, jdUT: number, mode: PositionMode): A.Vector {
  const t = timeOf(jdUT);
  let v: A.Vector;
  if (mode === "apparent") v = A.GeoVector(BODY[body], t, true);
  else if (body === "Moon") v = A.GeoMoon(t);
  else {
    const e = A.HelioVector(A.Body.Earth, t);
    if (body === "Sun") v = new A.Vector(-e.x, -e.y, -e.z, t);
    else {
      const p = A.HelioVector(BODY[body], t);
      v = new A.Vector(p.x - e.x, p.y - e.y, p.z - e.z, t);
    }
  }
  return v;
}
function eclipticOfDate(body: Planet, jdUT: number, mode: PositionMode): { lon: number; lat: number; dist: number } {
  const v = geoVector(body, jdUT, mode);
  const e = A.Ecliptic(v);
  return { lon: e.elon, lat: e.elat, dist: v.Length() };
}

/** Geocentric tropical position of a planet, true equinox of date. */
export function planetPosition(body: Planet, jdUT: number, mode: PositionMode = "true"): Position {
  const key = body + mode + jdUT;
  const hit = posCache.get(key);
  if (hit) return hit;
  const p = eclipticOfDate(body, jdUT, mode);
  const h = body === "Moon" ? 1 / 96 : 1 / 24;
  const a = eclipticOfDate(body, jdUT - h, mode).lon;
  const b = eclipticOfDate(body, jdUT + h, mode).lon;
  const out: Position = { ...p, speed: diff180(b, a) / (2 * h) };
  if (posCache.size > CACHE_MAX) posCache.clear();
  posCache.set(key, out);
  return out;
}

/** Longitude only, without the speed evaluations (for root searches). */
export const planetLongitude = (body: Planet, jdUT: number, mode: PositionMode = "true"): number => eclipticOfDate(body, jdUT, mode).lon;

/** Mean ascending node of the Moon, apparent (nutation applied). */
export function meanNode(jdUT: number): number {
  const t = centuriesTT(jdUT);
  const om = 125.0445479 + t * (-1934.1362891 + t * (0.0020754 + t * (1 / 467441 - t / 60616000)));
  return norm360(om + nutation(jdUT).dpsi);
}

/** Osculating (true) ascending node of the Moon, from the Moon's geocentric state vector. */
export function trueNode(jdUT: number): number {
  const t = timeOf(jdUT);
  const s = A.GeoMoonState(t);
  const rot = A.Rotation_EQJ_ECT(t);
  const r = A.RotateVector(rot, new A.Vector(s.x, s.y, s.z, t));
  const v = A.RotateVector(rot, new A.Vector(s.vx, s.vy, s.vz, t));
  const hx = r.y * v.z - r.z * v.y;
  const hy = r.z * v.x - r.x * v.z;
  return norm360(atan2d(hx, -hy));
}

/** Equatorial coordinates of date (degrees) from apparent ecliptic coordinates. */
export function equatorial(lon: number, lat: number, eps: number): { ra: number; dec: number } {
  const ra = atan2d(sind(lon) * cosd(eps) - tand(lat) * sind(eps), cosd(lon));
  const dec = asind(sind(lat) * cosd(eps) + cosd(lat) * sind(eps) * sind(lon));
  return { ra: norm360(ra), dec };
}

// ---------------------------------------------------------------- fixed stars

export interface Star {
  /** ICRS right ascension and declination at J2000, degrees. */
  ra: number;
  dec: number;
  /** Proper motion in mas/yr; pmRa already includes cos(dec). */
  pmRa: number;
  pmDec: number;
}
export const STARS: Record<string, Star> = {
  Spica: { ra: 201.298247375, dec: -11.161319472, pmRa: -42.35, pmDec: -30.67 },
  Aldebaran: { ra: 68.980162792, dec: 16.509302361, pmRa: 63.45, pmDec: -188.94 },
  Pushya: { ra: 131.171247, dec: 18.154306, pmRa: -17.67, pmDec: -229.26 }, // delta Cancri
  Revati: { ra: 18.437301, dec: 7.575354, pmRa: 145.0, pmDec: -55.69 }, // zeta Piscium
  Shaula: { ra: 263.402167, dec: -37.103821, pmRa: -8.9, pmDec: -29.95 }, // lambda Scorpii
};

/** Direction of a fixed star in the J2000 equatorial frame, with proper motion; annual aberration is added in "apparent" mode. */
function starVector(star: Star, jdUT: number, mode: PositionMode): number[] {
  const t = timeOf(jdUT);
  const years = t.tt / 365.25;
  const dec = star.dec + (star.pmDec * years) / 3.6e6;
  const ra = star.ra + (star.pmRa * years) / 3.6e6 / cosd(star.dec);
  const v = [cosd(dec) * cosd(ra), cosd(dec) * sind(ra), sind(dec)];
  if (mode !== "apparent") return v;
  const earth = A.BaryState(A.Body.Earth, t);
  const c = 173.1446326846693; // AU per day
  return [v[0] + earth.vx / c, v[1] + earth.vy / c, v[2] + earth.vz / c];
}

/** Tropical ecliptic longitude of a fixed star with proper motion; annual aberration is added in "apparent" mode. */
export function starLongitude(star: Star, jdUT: number, mode: PositionMode = "true"): number {
  const t = timeOf(jdUT);
  const years = t.tt / 365.25;
  const dec = star.dec + (star.pmDec * years) / 3.6e6;
  const ra = star.ra + (star.pmRa * years) / 3.6e6 / cosd(star.dec);
  let x = cosd(dec) * cosd(ra);
  let y = cosd(dec) * sind(ra);
  let z = sind(dec);
  if (mode === "apparent") {
    const earth = A.BaryState(A.Body.Earth, t);
    const c = 173.1446326846693; // AU per day
    x += earth.vx / c;
    y += earth.vy / c;
    z += earth.vz / c;
  }
  return A.Ecliptic(new A.Vector(x, y, z, t)).elon;
}

// ---------------------------------------------------------------- ayanamsa

export type AyanamsaId = "trueChitra" | "lahiri" | "raman" | "kp" | "yukteshwar" | "bhasin" | "ushashashi" | "fagan" | "deluce" | "djwhalkhul" | "truePushya" | "trueRevati" | "aldebaran15Tau" | "devadatta" | "rohiniPaksha" | "chandraHari" | "hipparchos" | "sassanian" | "galacticCentre" | "suryaSiddhanta" | "customStar" | "jagannatha" | "tropical";

export const AYANAMSA_NAMES: Record<AyanamsaId, string> = {
  trueChitra: "True Chitrapaksha (Spica at 180°)",
  lahiri: "Lahiri (traditional)",
  raman: "Raman",
  kp: "Krishnamurti (KP)",
  yukteshwar: "Yukteshwar",
  bhasin: "J.N. Bhasin",
  ushashashi: "Usha-Shashi",
  fagan: "Fagan-Bradley",
  deluce: "De Luce",
  djwhalkhul: "Djwhal Khul",
  truePushya: "Pushya-paksha (δ Cancri at 106°)",
  rohiniPaksha: "Rohini-paksha (Aldebaran at 46°40′)",
  chandraHari: "Chandra Hari (Shaula at 240°)",
  devadatta: "Deva-datta (Lahiri less 22′37″)",
  trueRevati: "True Revati (ζ Piscium at 359°50′)",
  aldebaran15Tau: "Aldebaran at 15° Taurus",
  hipparchos: "Hipparchos",
  sassanian: "Sassanian",
  galacticCentre: "Galactic centre at 0° Sagittarius",
  suryaSiddhanta: "Sri Surya Siddhanta (oscillating ±27°)",
  customStar: "A chosen star at a chosen longitude",
  jagannatha: "Jagannatha (plane of the solar system, Spica at 180°)",
  tropical: "Tropical (sayana)",
};

/** Epoch (TT) and value at epoch of each precession-based ayanamsa, as Swiss Ephemeris defines them. */
const AYAN_T0: Partial<Record<AyanamsaId, [number, number]>> = {
  fagan: [2433282.5, 24.042044444],
  lahiri: [2435553.5, 23.250182778 - 0.004660222],
  deluce: [J1900, 360 - 333.58695],
  raman: [J1900, 360 - 338.98556],
  ushashashi: [J1900, 360 - 341.33904],
  kp: [J1900, 360 - 337.636111],
  djwhalkhul: [J1900, 360 - 333.0369024],
  yukteshwar: [J1900, 360 - 338.917778],
  bhasin: [J1900, 360 - 338.634444],
  aldebaran15Tau: [1684532.5, -4.44088389],
  hipparchos: [1674484.0, -9.33333],
  sassanian: [1927135.8747793, 0],
  galacticCentre: [1746447.518, 0],
};

/** A star of the user's choosing and the sidereal longitude it is to hold. */
export interface CustomStar extends Star {
  lon: number;
  /** Measure longitudes along the plane of the solar system instead of the ecliptic. */
  solarPlane?: boolean;
}
export const DEFAULT_CUSTOM_STAR: CustomStar = { ra: 201.298247375, dec: -11.161319472, pmRa: -42.35, pmDec: -30.67, lon: 180 };

/**
 * Ayanamsa of the Surya Siddhanta: the equinox swings 27° either side of the fixed zodiac at 54″ a
 * year, a full swing taking 7200 years of 365.2587565 days. It was zero in Kali 3600 (499 CE) and is
 * positive since.
 */
export function suryaSiddhantaAyanamsa(jdUT: number): number {
  const cycles = ((jdUT - 588465.5) * 0.002737785152) / 7200;
  const f = 108 * (cycles - Math.trunc(cycles));
  return f <= 27 ? -f : f <= 81 ? f - 54 : 108 - f;
}

// Jagannatha ayanamsa: longitudes are measured along the invariable plane of the solar system instead of
// the ecliptic, from the point that keeps Spica at 180°.
const SSY_NODE = 107.582569; // ascending node of that plane on the ecliptic of J2000
const SSY_INCL = 1.578701;
const EPS_J2000 = 84381.406 * ASEC;
/** Longitude along the plane of the solar system of a direction given in the J2000 equatorial frame. */
function ssyLongitude(v: number[]): number {
  const ye = v[1] * cosd(EPS_J2000) + v[2] * sind(EPS_J2000);
  const ze = -v[1] * sind(EPS_J2000) + v[2] * cosd(EPS_J2000);
  const lon = atan2d(ye, v[0]) - SSY_NODE;
  const r = Math.hypot(v[0], ye);
  return atan2d(r * sind(lon) * cosd(SSY_INCL) + ze * sind(SSY_INCL), r * cosd(lon)) + SSY_NODE;
}
/** Jagannatha longitude of a planet: its place along the plane of the solar system, counted so that Spica stands at 180°. */
export function jagannathaLongitude(body: Planet, jdUT: number, mode: PositionMode = "true", pin: CustomStar = DEFAULT_CUSTOM_STAR): number {
  const v = geoVector(body, jdUT, mode);
  return norm360(ssyLongitude([v.x, v.y, v.z]) - ssyLongitude(starVector(pin, jdUT, mode)) + pin.lon);
}
/** Jagannatha longitude of a point given by its mean ecliptic longitude and latitude of date (a node, for instance). */
export function jagannathaOfDate(lonMean: number, lat: number, jdUT: number, mode: PositionMode = "true", pin: CustomStar = DEFAULT_CUSTOM_STAR): number {
  const jdTT = jdUT + deltaT(jdUT);
  const tc = (jdTT - J2000) / 36525;
  const eps = (84381.406 + tc * (-46.836769 + tc * (-0.0001831 + tc * 0.0020034))) * ASEC;
  const x = cosd(lat) * cosd(lonMean);
  const y = cosd(lat) * sind(lonMean);
  const z = sind(lat);
  const equatorOfDate = [x, y * cosd(eps) - z * sind(eps), y * sind(eps) + z * cosd(eps)];
  return norm360(ssyLongitude(tmul(precessionMatrix(jdTT), equatorOfDate)) - ssyLongitude(starVector(pin, jdUT, mode)) + pin.lon);
}
/**
 * What the Jagannatha setting takes off the tropical ascendant and cusps (which are not projected on
 * the plane): the Fagan-Bradley ayanamsa, moved so that Spica, measured along the plane of the solar
 * system from the Fagan-Bradley zero point, comes to 180°.
 */
function jagannathaAyanamsa(jdUT: number, mode: PositionMode, pin: CustomStar = DEFAULT_CUSTOM_STAR): number {
  const [t0, a0] = AYAN_T0.fagan!;
  const star = ssyLongitude(starVector(pin, jdUT, mode)) - ssyLongitude(tmul(precessionMatrix(t0), [1, 0, 0])) - a0;
  return norm360(a0 - equinoxOnEclipticOf(t0, jdUT + deltaT(jdUT)) - pin.lon + star);
}
/** True when longitudes are to be measured along the plane of the solar system: the Jagannatha ayanamsa, or a chosen star with that setting. */
export const onSolarPlane = (id: AyanamsaId, custom: CustomStar = DEFAULT_CUSTOM_STAR): boolean => id === "jagannatha" || (id === "customStar" && custom.solarPlane === true);
/** The star and longitude that pin the zodiac of the solar-system plane for an ayanamsa. */
export const solarPlanePin = (id: AyanamsaId, custom: CustomStar = DEFAULT_CUSTOM_STAR): CustomStar => (id === "customStar" ? custom : DEFAULT_CUSTOM_STAR);

type Mat = number[][];
/** IAU 2006 precession matrix from the J2000 mean equator to the mean equator of `jdTT`. */
function precessionMatrix(jdTT: number): Mat {
  const t = (jdTT - J2000) / 36525;
  const zeta = (2.650545 + t * (2306.083227 + t * (0.2988499 + t * (0.01801828 + t * (-0.000005971 - t * 0.0000003173))))) * ASEC * RAD;
  const z = (-2.650545 + t * (2306.077181 + t * (1.0927348 + t * (0.01826837 + t * (-0.000028596 - t * 0.0000002904))))) * ASEC * RAD;
  const th = t * (2004.191903 + t * (-0.4294934 + t * (-0.04182264 + t * (-0.000007089 - t * 0.0000001274)))) * ASEC * RAD;
  const cz = Math.cos(zeta), sz = Math.sin(zeta), cZ = Math.cos(z), sZ = Math.sin(z), ct = Math.cos(th), st = Math.sin(th);
  return [
    [cZ * ct * cz - sZ * sz, -cZ * ct * sz - sZ * cz, -cZ * st],
    [sZ * ct * cz + cZ * sz, -sZ * ct * sz + cZ * cz, -sZ * st],
    [st * cz, -st * sz, ct],
  ];
}
const mul = (m: Mat, v: number[]) => m.map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
const tmul = (m: Mat, v: number[]) => [0, 1, 2].map((i) => m[0][i] * v[0] + m[1][i] * v[1] + m[2][i] * v[2]);

/** Longitude of the mean equinox of `jdTT`, measured on the ecliptic of `t0` (negative of the accumulated precession). */
function equinoxOnEclipticOf(t0: number, jdTT: number): number {
  const j = tmul(precessionMatrix(jdTT), [1, 0, 0]);
  const v = mul(precessionMatrix(t0), j);
  const tc = (t0 - J2000) / 36525;
  const eps = (84381.406 + tc * (-46.836769 + tc * (-0.0001831 + tc * 0.0020034))) * ASEC;
  return atan2d(v[1] * cosd(eps) + v[2] * sind(eps), v[0]);
}

/**
 * Ayanamsa in degrees. Precession-based ayanamsas are mean values (no nutation), as
 * swe_get_ayanamsa returns them. Star-based ones are the apparent tropical longitude of the
 * star minus its fixed sidereal longitude; subtract them from apparent tropical longitudes.
 */
export function ayanamsa(id: AyanamsaId, jdUT: number, mode: PositionMode = "true", custom: CustomStar = DEFAULT_CUSTOM_STAR): number {
  if (id === "tropical") return 0;
  if (id === "suryaSiddhanta") return suryaSiddhantaAyanamsa(jdUT);
  if (id === "customStar") return custom.solarPlane ? jagannathaAyanamsa(jdUT, mode, custom) : norm360(starLongitude(custom, jdUT, mode) - custom.lon);
  if (id === "jagannatha") return jagannathaAyanamsa(jdUT, mode);
  if (id === "trueChitra") return norm360(starLongitude(STARS.Spica, jdUT, mode) - 180);
  if (id === "truePushya") return norm360(starLongitude(STARS.Pushya, jdUT, mode) - 106);
  if (id === "trueRevati") return norm360(starLongitude(STARS.Revati, jdUT, mode) - (359 + 50 / 60));
  if (id === "rohiniPaksha") return norm360(starLongitude(STARS.Aldebaran, jdUT, mode) - (46 + 40 / 60));
  if (id === "chandraHari") return norm360(starLongitude(STARS.Shaula, jdUT, mode) - 240);
  if (id === "devadatta") return norm360(ayanamsa("lahiri", jdUT, mode) - 0.37694444444444447);
  const [t0, a0] = AYAN_T0[id]!;
  return norm360(a0 - equinoxOnEclipticOf(t0, jdUT + deltaT(jdUT)));
}

/** True when the ayanamsa is measured from the true equinox of date, as the star-pinned ones are (nutation cancels out) and the Surya Siddhanta one is taken. */
export const isStarAyanamsa = (id: AyanamsaId): boolean => id === "trueChitra" || id === "truePushya" || id === "trueRevati" || id === "rohiniPaksha" || id === "chandraHari" || id === "customStar" || id === "suryaSiddhanta";

/**
 * Amount to subtract from an apparent tropical longitude to get the sidereal longitude.
 * For precession-based ayanamsas the sidereal position excludes nutation, which is what
 * Swiss Ephemeris does under SEFLG_SIDEREAL.
 */
export function siderealOffset(id: AyanamsaId, jdUT: number, correction = 0, mode: PositionMode = "true", custom: CustomStar = DEFAULT_CUSTOM_STAR): number {
  if (id === "tropical") return correction;
  const a = ayanamsa(id, jdUT, mode, custom) + correction;
  return isStarAyanamsa(id) && !onSolarPlane(id, custom) ? a : a + nutation(jdUT).dpsi;
}

// ---------------------------------------------------------------- sidereal time, ascendant, houses

/** Local apparent sidereal time in degrees (ARMC). */
export const armc = (jdUT: number, lonEast: number): number => norm360(A.SiderealTime(timeOf(jdUT)) * 15 + lonEast);

function asc2(x: number, f: number, sine: number, cose: number): number {
  let ass = -tand(f) * sine + cose * cosd(x);
  if (Math.abs(ass) < 1e-12) ass = 0;
  let sinx = sind(x);
  if (Math.abs(sinx) < 1e-12) sinx = 0;
  if (sinx === 0) ass = ass < 0 ? -1e-12 : 1e-12;
  else if (ass === 0) ass = sinx < 0 ? -90 : 90;
  else ass = atand(sinx / ass);
  return ass < 0 ? 180 + ass : ass;
}

/** Ecliptic longitude rising at right ascension `x1` for pole height `f`. */
function asc1(x1: number, f: number, sine: number, cose: number): number {
  const x = norm360(x1);
  const n = Math.floor(x / 90) + 1;
  if (Math.abs(90 - f) < 1e-12) return 180;
  if (Math.abs(90 + f) < 1e-12) return 0;
  let ass: number;
  if (n === 1) ass = asc2(x, f, sine, cose);
  else if (n === 2) ass = 180 - asc2(180 - x, -f, sine, cose);
  else if (n === 3) ass = 180 + asc2(x - 180, -f, sine, cose);
  else ass = 360 - asc2(360 - x, f, sine, cose);
  return norm360(ass);
}

export interface Angles {
  asc: number;
  mc: number;
  armc: number;
  eps: number;
}

/** Tropical ascendant and midheaven. */
export function angles(jdUT: number, lat: number, lonEast: number): Angles {
  const eps = trueObliquity(jdUT);
  const th = armc(jdUT, lonEast);
  const sine = sind(eps);
  const cose = cosd(eps);
  let mc: number;
  if (Math.abs(th - 90) < 1e-10) mc = 90;
  else if (Math.abs(th - 270) < 1e-10) mc = 270;
  else {
    mc = atand(tand(th) / cose);
    if (th > 90 && th <= 270) mc += 180;
  }
  mc = norm360(mc);
  let asc = asc1(th + 90, lat, sine, cose);
  // Inside the polar circles the ascendant can fall on the wrong side of the meridian.
  if (diff180(asc, mc) < 0) asc = norm360(asc + 180);
  return { asc, mc, armc: th, eps };
}

export type HouseSystem = "placidus" | "koch" | "porphyry" | "regiomontanus" | "campanus" | "alcabitius" | "topocentric" | "axial" | "equal";
export const HOUSE_SYSTEM_NAMES: Record<HouseSystem, string> = {
  porphyry: "Sripathi / Porphyry",
  placidus: "Placidus (KP)",
  koch: "Koch",
  regiomontanus: "Regiomontanus",
  campanus: "Campanus",
  alcabitius: "Alcabitius",
  topocentric: "Polich-Page (topocentric)",
  axial: "Axial rotation",
  equal: "Equal from ascendant",
};

/** Twelve tropical house cusps, index 0 = first house. */
export function houseCusps(system: HouseSystem, jdUT: number, lat: number, lonEast: number): number[] {
  const { asc, mc, armc: th, eps } = angles(jdUT, lat, lonEast);
  const sine = sind(eps);
  const cose = cosd(eps);
  const tane = tand(eps);
  const fi = Math.abs(lat) > 89.999 ? Math.sign(lat) * 89.999 : lat;
  const tanfi = tand(fi);
  const c: number[] = new Array(13).fill(0);
  c[1] = asc;
  c[10] = mc;
  const rise = (ra: number, f: number) => asc1(ra, f, sine, cose);
  switch (system) {
    case "equal":
      for (let i = 1; i <= 12; i++) c[i] = norm360(asc + 30 * (i - 1));
      return c.slice(1);
    case "porphyry": {
      const acmc = diff180(asc, mc);
      c[2] = asc + (180 - acmc) / 3;
      c[3] = asc + ((180 - acmc) / 3) * 2;
      c[11] = mc + acmc / 3;
      c[12] = mc + (acmc / 3) * 2;
      break;
    }
    case "regiomontanus": {
      const f1 = atand(tanfi * 0.5);
      const f2 = atand(tanfi * cosd(30));
      c[11] = rise(30 + th, f1);
      c[12] = rise(60 + th, f2);
      c[2] = rise(120 + th, f2);
      c[3] = rise(150 + th, f1);
      break;
    }
    case "topocentric": {
      const f1 = atand(tanfi / 3);
      const f2 = atand((tanfi * 2) / 3);
      c[11] = rise(30 + th, f1);
      c[12] = rise(60 + th, f2);
      c[2] = rise(120 + th, f2);
      c[3] = rise(150 + th, f1);
      break;
    }
    case "campanus": {
      const f1 = asind(sind(fi) / 2);
      const f2 = asind((Math.sqrt(3) / 2) * sind(fi));
      const cosfi = cosd(fi);
      const x1 = atand(Math.sqrt(3) / cosfi);
      const x2 = atand(1 / Math.sqrt(3) / cosfi);
      c[11] = rise(th + 90 - x1, f1);
      c[12] = rise(th + 90 - x2, f2);
      c[2] = rise(th + 90 + x2, f2);
      c[3] = rise(th + 90 + x1, f1);
      break;
    }
    case "koch": {
      const sina = Math.max(-1, Math.min(1, (sind(mc) * sine) / cosd(fi)));
      const cosa = Math.sqrt(1 - sina * sina);
      const cc = atand(tanfi / cosa);
      const ad3 = asind(sind(cc) * sina) / 3;
      c[11] = rise(th + 30 - 2 * ad3, fi);
      c[12] = rise(th + 60 - ad3, fi);
      c[2] = rise(th + 120 + ad3, fi);
      c[3] = rise(th + 150 + 2 * ad3, fi);
      break;
    }
    case "alcabitius": {
      const dek = asind(sind(asc) * sine);
      const r = Math.max(-1, Math.min(1, -tanfi * tand(dek)));
      const sda = Math.acos(r) / RAD;
      const sd3 = sda / 3;
      const sn3 = (180 - sda) / 3;
      c[11] = rise(th + sd3, 0);
      c[12] = rise(th + 2 * sd3, 0);
      c[2] = rise(th + 180 - 2 * sn3, 0);
      c[3] = rise(th + 180 - sn3, 0);
      break;
    }
    case "axial": {
      let a = th;
      for (let i = 1; i <= 12; i++) {
        const j = i + 10 > 12 ? i - 2 : i + 10;
        a = norm360(a + 30);
        let v: number;
        if (Math.abs(a - 90) < 1e-10) v = 90;
        else if (Math.abs(a - 270) < 1e-10) v = 270;
        else {
          v = atand(tand(a) / cose);
          if (a > 90 && a <= 270) v += 180;
        }
        c[j] = norm360(v);
      }
      return c.slice(1);
    }
    case "placidus": {
      const cusp = (ra: number, div: number): number => {
        let tant = tand(asind(sine * sind(rise(ra, atand(sind(asind(tanfi * tane) / div) / tane)))));
        if (Math.abs(tant) < 1e-12) return norm360(ra);
        let f = atand(sind(asind(tanfi * tant) / div) / tant);
        let val = rise(ra, f);
        for (let i = 0; i < 100; i++) {
          tant = tand(asind(sine * sind(val)));
          if (Math.abs(tant) < 1e-12) return norm360(ra);
          f = atand(sind(asind(tanfi * tant) / div) / tant);
          const prev = val;
          val = rise(ra, f);
          if (i > 0 && Math.abs(diff180(val, prev)) < 1e-9) break;
        }
        return val;
      };
      c[11] = cusp(30 + th, 3);
      c[12] = cusp(60 + th, 1.5);
      c[2] = cusp(120 + th, 1.5);
      c[3] = cusp(150 + th, 3);
      break;
    }
  }
  c[4] = c[10] + 180;
  c[5] = c[11] + 180;
  c[6] = c[12] + 180;
  c[7] = c[1] + 180;
  c[8] = c[2] + 180;
  c[9] = c[3] + 180;
  return c.slice(1).map(norm360);
}

// ---------------------------------------------------------------- rise and set

export type RiseDefinition = "centerTrue" | "limbTrue" | "limbApparent" | "centerApparent";
export const RISE_DEFINITION_NAMES: Record<RiseDefinition, string> = {
  centerTrue: "Centre of the disc truly on the horizon",
  limbTrue: "Tip of the disc truly on the horizon",
  limbApparent: "Tip of the disc appears on the horizon",
  centerApparent: "Centre of the disc appears on the horizon",
};
const SUN_SEMIDIAMETER_1AU = 959.63 / 3600;
export const STANDARD_PRESSURE = 1013.25;
export const STANDARD_TEMPERATURE = 20;

export interface Place {
  lat: number;
  /** East positive. */
  lon: number;
  /** Metres above sea level. */
  alt?: number;
  /** Air pressure in millibars and temperature in degrees Celsius, for the refraction at the horizon (1013.25 and 20 when not given). */
  pressure?: number;
  temperature?: number;
}

/**
 * Refraction, in degrees, of a body seen on the horizon (Sinclair's formula, as Swiss Ephemeris applies
 * it): 34.46 arcminutes at 1010 millibars and 10 degrees Celsius, less in thinner or warmer air.
 */
export function refractionAtHorizon(pressure = STANDARD_PRESSURE, temperature = STANDARD_TEMPERATURE): number {
  const r = 34.46;
  return (((pressure - 80) / 930 / (1 + 0.00008 * (r + 39) * (temperature - 10))) * r) / 60;
}

function sunTargetAltitude(def: RiseDefinition, jdUT: number, place: Place): number {
  const sd = SUN_SEMIDIAMETER_1AU / planetPosition("Sun", jdUT, "apparent").dist;
  const refraction = refractionAtHorizon(place.pressure, place.temperature);
  switch (def) {
    case "centerTrue":
      return 0;
    case "limbTrue":
      return -sd;
    case "limbApparent":
      return -sd - refraction;
    case "centerApparent":
      return -refraction;
  }
}

/** Next sunrise (direction +1) or sunset (-1) at or after `jdStart`; null when the Sun does not cross in `limitDays`. */
export function sunEvent(direction: 1 | -1, jdStart: number, place: Place, def: RiseDefinition = "limbApparent", limitDays = 2, mode: PositionMode = "apparent"): number | null {
  const obs = new A.Observer(place.lat, place.lon, place.alt ?? 0);
  const target = sunTargetAltitude(def, jdStart, place);
  const t = A.SearchAltitude(A.Body.Sun, obs, direction, timeOf(jdStart), limitDays, target);
  if (!t) return null;
  if (mode === "apparent") return jdOf(t);
  // With true positions the event is that of the geometric Sun (no aberration), about a second and a half later.
  const altitude = (jd: number) => {
    const time = timeOf(jd);
    const eq = A.Equator(A.Body.Sun, time, obs, true, false);
    return A.Horizon(time, obs, eq.ra, eq.dec).altitude;
  };
  let jd = jdOf(t);
  for (let i = 0; i < 4; i++) jd -= (altitude(jd) - target) / ((altitude(jd + 1e-5) - altitude(jd - 1e-5)) / 2e-5);
  return jd;
}

/** Sunrise that begins the Vedic day containing `jdUT`, the sunset of that day and the next sunrise. */
export function vedicDay(jdUT: number, place: Place, def: RiseDefinition = "limbApparent", mode: PositionMode = "apparent"): { sunrise: number; sunset: number; nextSunrise: number } | null {
  let rise = sunEvent(1, jdUT - 1.2, place, def, 3, mode);
  if (rise === null) return null;
  for (let i = 0; i < 4; i++) {
    const next = sunEvent(1, rise + 0.2, place, def, 3, mode);
    if (next === null || next > jdUT) break;
    rise = next;
  }
  const sunset = sunEvent(-1, rise, place, def, 3, mode);
  const nextSunrise = sunEvent(1, rise + 0.2, place, def, 3, mode);
  if (sunset === null || nextSunrise === null) return null;
  return { sunrise: rise, sunset, nextSunrise };
}

/** Next moonrise (+1) or moonset (-1) at or after `jdStart`. */
export function moonEvent(direction: 1 | -1, jdStart: number, place: Place, limitDays = 2): number | null {
  const obs = new A.Observer(place.lat, place.lon, place.alt ?? 0);
  const t = A.SearchRiseSet(A.Body.Moon, obs, direction, timeOf(jdStart), limitDays);
  return t ? jdOf(t) : null;
}

// ---------------------------------------------------------------- root finding

/**
 * Find a time in [jdA, jdB] where `f` crosses zero, by bisection. `f` must be continuous on the
 * bracket apart from 360-degree wraps, which callers remove with diff180. Returns null when the
 * bracket has no sign change.
 */
export function findZero(f: (jd: number) => number, jdA: number, jdB: number, tolDays = 1e-6): number | null {
  let a = jdA;
  let b = jdB;
  let fa = f(a);
  let fb = f(b);
  if (fa === 0) return a;
  if (fb === 0) return b;
  if (fa * fb > 0) return null;
  for (let i = 0; i < 80 && b - a > tolDays; i++) {
    const m = (a + b) / 2;
    const fm = f(m);
    if (fa * fm <= 0) {
      b = m;
      fb = fm;
    } else {
      a = m;
      fa = fm;
    }
  }
  return (a + b) / 2;
}

/**
 * First time after `jdStart` (direction +1) or before it (-1) when `angle(jd)` reaches `target`
 * degrees. `stepDays` must be small enough that the angle moves by less than 180 degrees per step.
 */
export function searchAngle(angle: (jd: number) => number, target: number, jdStart: number, direction: 1 | -1, stepDays: number, maxDays: number): number | null {
  const f = (jd: number) => diff180(angle(jd), target);
  let a = jdStart;
  let fa = f(a);
  for (let d = stepDays; d <= maxDays + stepDays; d += stepDays) {
    const b = jdStart + direction * d;
    const fb = f(b);
    // A genuine crossing changes sign with a small jump; a wrap at +-180 changes sign with a jump near 360.
    if (fa * fb <= 0 && Math.abs(fa - fb) < 180 && !(fa === 0 && d === stepDays)) {
      const z = direction === 1 ? findZero(f, a, b) : findZero(f, b, a);
      if (z !== null && Math.abs(z - jdStart) > 1e-7) return z;
    }
    a = b;
    fa = fb;
  }
  return null;
}

export { A as Astronomy };
