/**
 * Nadyamsa (D-150): each sign in 150 parts, each with a name. The parts are equal (12 minutes of arc), or
 * unequal: the boundaries of the sixteen vargas of Parasara laid over one another cut a sign into exactly
 * 150 pieces. The two sequences of names are those of Deva Keralam (Chandra Kala Nadi) and of C. G. Rajan,
 * as printed in Table 1 of A. V. Raveendran, "A ready reckoner for names and Rasis of Nadi Amsas",
 * International Journal of Jyotish Research 10(2), 2025, pages 62 to 76, which takes them from
 * R. Santhanam's edition of Deva Keralam (1992). Spellings and the alternatives in brackets are the table's.
 */
import { norm360 } from "./astro.js";

/** The sixteen vargas whose boundaries make the unequal division. */
const MERGED_VARGAS = [1, 2, 3, 4, 7, 9, 10, 12, 16, 20, 24, 27, 30, 40, 45, 60];
/** Start of each of the 150 unequal nadyamsas inside a sign, in units of 1/504 of a degree: 15120 to the sign, which every one of the sixteen divisors divides. */
const BOUNDS = [...new Set(MERGED_VARGAS.flatMap((n) => Array.from({ length: n }, (_, k) => (k * 15120) / n)))].sort((x, y) => x - y);
export const NADYAMSA_NAMES_CKN = ["Vasudha", "Vaishnavi", "Braahi (Brahmi)", "Kalakoota", "Sankari", "Sudhakarasama", "Saumya", "Suraa", "Maaya", "Manoharaa", "Maadhavi", "Manjuswana", "Ghoraa", "Kumbhini", "Kutilaa", "Prabhaa", "Paraa", "Payaswini", "Maala", "Jagathi", "Jarjhari", "Dhruvaa", "Musalaa", "Mudgala (Mudgara)", "Pasaa", "Chambaka", "Daamini", "Mahi", "Kalushaa", "Kamalaa", "Kanthaa", "Kaalaa", "Karikaraa", "Kshamaa", "Durdharaa", "Dhurbhagaa", "Viswa", "Visirnaa", "Vihwala", "Anilaa", "Bhima", "Sukhaprada", "Snigdha", "Sodaraa", "Surasundari", "Amrutaprasini", "Kaala (Karalaa)", "KamadrukkaraVeerini", "Gahwaraa", "Kundini", "Kanthaa", "Vishakhya (Vishaa)", "Vishanaasini", "Nirmada", "Seethala", "Nimnaa", "Preeta", "Priyavivardhani", "Manaadha (Maanaghna)", "Durbhaga", "Chitraa", "Vichitra", "Chiranjivini", "Bhoopa", "Gadaaharaa", "Naalaa", "Gaalavee", "Nirmalaa", "Nadi (River)", "Sudha", "Mritamsuga", "Kaali", "Kaalika", "Kalushankura", "Trailokyamohanakari", "Mahaamaayaa", "Suseethala", "Sukhadaa", "Suprabhaa", "Sobhaa", "Sobhana", "Sivadaa", "Siva", "Balaa", "Jwalaa", "Gadaa", "Gaadaa", "Sootana (Nootana)", "Sumanoharaa", "Somavalli", "Somalatha", "Mangala", "Mudrika", "Sudha", "Melaa", "Apavargaa", "Pasyathaa", "Navaneetha", "Nisachari", "Nirvrithi", "Nirgathaa", "Saaraa", "Samagaa", "Samadaa", "Samaa", "Viswambharaa", "Kumari", "Kokila", "Kunjarakrithi", "Indra", "Swaahaa", "Swadha", "Vahni", "Peethaa", "Yakshi", "Achalaprabha", "Saarini", "Madhuraa", "Maitri", "Harini", "Haarini", "Maruthaa", "Dhananjaya", "Dhanakari", "Dhanada", "Kachchapa", "Ambuja", "Isaani", "Soolini", "Raudri", "Sivaasivakai", "Kalaa", "Kundaa", "Mukundaa", "Paratha (Bharata)", "Kadali", "Smaraa", "Basitha", "Kodala", "Kokilamsa", "Kaamini", "Kalasodhbhava", "Viraprasoo", "Sangaraa", "Sathayagna", "Sataavari", "Sragvi", "Paatalini", "Naagapankaja", "Parameswari"];
export const NADYAMSA_NAMES_RAJAN = ["Vasudha", "Vaishnavi", "Brahmi", "Kalakoota", "Sankari", "Sadaakari", "Samaa", "Saumya", "Suraa", "Maaya", "Manoharaa", "Maadhavi", "Manjuswana", "Ghoraa", "Kumbhini", "Kutilaa", "Prabhaa", "Paraa", "Payaswini", "Maala", "Jagathi", "Jarjharaa", "Dhruva", "Musalaa", "Mudgara", "Pasaa", "Champaka", "Daamini", "Mahi", "Kalushaa", "Kamalaa", "Kantha", "Kaalaa", "Karikaraa", "Kshamaa", "Durdhuraa", "Dhurbhagaa", "Viswa", "Visirnaa", "Vikata Viswala", "Aavilaa", "Vidrumaa", "Sukhada", "Snigdha", "Sodaraa", "Surasundari", "Amrithaplavini", "Karalaa", "Kaamadhuk", "Karaveerani", "Gahvaraa", "Kundini", "Raudra (Kaantha)", "Vishaa", "Vishavinaasini", "Nirmadaa", "Seethalaa", "Nimnaa", "Pirida (Preeta)", "Priyavaasini", "Maanaghna", "Durbhagaa", "Chitraa (Chittaa)", "Chitrini", "Chiranjeevani", "Virupa (Bhoopa)", "Gadaharaa", "Naala", "Nalini", "Nirmala", "Nadi (River)", "Sadamritamsukaa", "Chapalaa", "Saankuraa", "Trailokyamohanakari", "Mahaamaari", "Suseethala", "Sumatha (Subhaga)", "Suprabhaa", "Sobhaa", "Sobhana", "Sivadaa", "Siva", "Balaa", "Jwalaa", "Gadaa", "Gaadaa", "Nootanaa", "Sumanoharaa", "Somavalli", "Somalatha", "Mangala", "Mudrika", "Sootha", "Mokshapavarga", "Valayaa", "Navaneetha", "Nisakari", "Nirvrithi", "Nigadaa", "Saara (Sauraa)", "Sangeetha", "Sumathaa", "Viswambhara", "Kumari", "Kokila", "Kunjarakriti", "Aindira", "Swaahaa", "Swaraa", "Vahni", "Preethi", "Rakshajala", "Plava", "Vaaruni", "Madiraa", "Maitri", "Haarini", "Harini", "Maruth", "Dhananjaya", "Dhanakari", "Dhanadaa", "Mricchaya", "Ambuja", "Isaani", "Thoolini", "Raudri", "Sivaa", "Sivakari", "Kalaa", "Kunda", "Mukunda", "Bharatha", "Pasithaa", "Kandini", "Smaraa", "Kunthala", "Kokila", "Paapa (Sin)", "Kaamini", "Kalasodhbhava", "Viraprasoo", "Sankara", "Sathayaghna", "Sadaavari", "Brahvi (Virahapa)", "Paatalini", "Pankajaa", "Parameswari"];

export interface Nadyamsa {
  /** Zero-based division inside the sign, counted from its start. */
  index: number;
  /** Number 1..150 after the sign's counting rule: forward in movable signs, backward in fixed, from the 76th in dual. */
  number: number;
  name: string;
  /** True in the second half of the division. */
  secondHalf: boolean;
}

/** Nadyamsa of a longitude, with the uniform (0.2 degree) or the non-uniform division. */
export function nadyamsaOf(lon: number, uniform = false, rajanNames = false): Nadyamsa {
  const x = norm360(lon);
  const sign = Math.floor(x / 30);
  const d = x - sign * 30;
  let index: number;
  let secondHalf: boolean;
  if (uniform) {
    index = Math.min(149, Math.floor(d / 0.2 + 1e-12));
    secondHalf = d - index * 0.2 >= 0.1;
  } else {
    const u = d * 504;
    index = 149;
    for (let i = 1; i < 150; i++) if (BOUNDS[i] > u + 1e-9) { index = i - 1; break; }
    const start = BOUNDS[index];
    const end = index === 149 ? 15120 : BOUNDS[index + 1];
    secondHalf = u - start >= (end - start) / 2;
  }
  const kind = sign % 3;
  const zero = kind === 0 ? index : kind === 1 ? 149 - index : index < 75 ? index + 75 : index - 75;
  return { index, number: zero + 1, name: (rajanNames ? NADYAMSA_NAMES_RAJAN : NADYAMSA_NAMES_CKN)[zero], secondHalf };
}
