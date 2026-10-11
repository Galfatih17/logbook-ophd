// Tarif Efektif Rata-rata (TER) PPh 21 Bulanan — PP 58/2023 & PMK 168/2023
export type PtkpStatus = "TK/0" | "TK/1" | "TK/2" | "TK/3" | "K/0" | "K/1" | "K/2" | "K/3";
export type TerKategori = "A" | "B" | "C";

export const PTKP_STATUSES: PtkpStatus[] = ["TK/0", "TK/1", "TK/2", "TK/3", "K/0", "K/1", "K/2", "K/3"];

export function kategoriTER(status: PtkpStatus): TerKategori {
  if (status === "TK/0" || status === "TK/1" || status === "K/0") return "A";
  if (status === "K/3") return "C";
  return "B";
}

// [batas atas bruto (juta rupiah), tarif %]; baris terakhir = di atasnya
type Row = [number, number];
const jt = 1_000_000;

const A: Row[] = [
  [5.4, 0], [5.65, 0.25], [5.95, 0.5], [6.3, 0.75], [6.75, 1], [7.5, 1.25], [8.55, 1.5],
  [9.65, 1.75], [10.05, 2], [10.35, 2.25], [10.7, 2.5], [11.05, 3], [11.6, 3.5], [12.5, 4],
  [13.75, 5], [15.1, 6], [16.95, 7], [19.75, 8], [24.15, 9], [26.45, 10], [28, 11],
  [30.05, 12], [32.4, 13], [35.4, 14], [39.1, 15], [43.85, 16], [47.8, 17], [51.4, 18],
  [56.3, 19], [62.2, 20], [68.6, 21], [77.5, 22], [89, 23], [103, 24], [125, 25], [157, 26],
  [206, 27], [337, 28], [454, 29], [550, 30], [695, 31], [910, 32], [1400, 33], [Infinity, 34],
];

const B: Row[] = [
  [6.2, 0], [6.5, 0.25], [6.85, 0.5], [7.3, 0.75], [9.2, 1], [10.75, 1.5], [11.25, 2],
  [11.6, 2.5], [12.6, 3], [13.6, 4], [14.95, 5], [16.4, 6], [18.45, 7], [21.85, 8], [26, 9],
  [27.7, 10], [29.35, 11], [31.45, 12], [33.95, 13], [37.1, 14], [41.1, 15], [45.8, 16],
  [49.5, 17], [53.8, 18], [58.5, 19], [64, 20], [71, 21], [80, 22], [93, 23], [109, 24],
  [129, 25], [163, 26], [211, 27], [374, 28], [459, 29], [555, 30], [704, 31], [957, 32],
  [1405, 33], [Infinity, 34],
];

const C: Row[] = [
  [6.6, 0], [6.95, 0.25], [7.35, 0.5], [7.8, 0.75], [8.85, 1], [9.8, 1.25], [10.95, 1.5],
  [11.2, 1.75], [12.05, 2], [12.95, 3], [14.15, 4], [15.55, 5], [17.05, 6], [19.5, 7],
  [22.7, 8], [26.6, 9], [28.1, 10], [30.1, 11], [32.6, 12], [35.4, 13], [38.9, 14], [43, 15],
  [47.4, 16], [51.2, 17], [55.8, 18], [60.4, 19], [66.7, 20], [74.5, 21], [83.2, 22],
  [95.6, 23], [110, 24], [134, 25], [169, 26], [221, 27], [390, 28], [463, 29], [561, 30],
  [709, 31], [965, 32], [1419, 33], [Infinity, 34],
];

export const TER_TABLE: Record<TerKategori, Row[]> = { A, B, C };

export function getTarifTER(status: PtkpStatus, bruto: number) {
  const kategori = kategoriTER(status);
  const row = TER_TABLE[kategori].find(([max]) => bruto <= max * jt)!;
  const tarif = row[1];
  return { kategori, tarif, pajak: Math.round((bruto * tarif) / 100) };
}

// PPh 21 Progresif Pasal 17 (UU HPP) — tanpa biaya jabatan; pengurang: iuran JHT & JP
export const PTKP_TAHUNAN: Record<PtkpStatus, number> = {
  "TK/0": 54_000_000, "TK/1": 58_500_000, "TK/2": 63_000_000, "TK/3": 67_500_000,
  "K/0": 58_500_000, "K/1": 63_000_000, "K/2": 67_500_000, "K/3": 72_000_000,
};
const LAYER: [number, number][] = [[60e6, 5], [250e6, 15], [500e6, 25], [5000e6, 30], [Infinity, 35]];

export function getPajakProgresif(status: PtkpStatus, bruto: number, jht: number, jp: number) {
  const netoTahun = Math.max(0, (bruto - jht - jp) * 12);
  const pkp = Math.max(0, Math.floor((netoTahun - PTKP_TAHUNAN[status]) / 1000) * 1000);
  let sisa = pkp, prev = 0, tahunan = 0;
  for (const [max, rate] of LAYER) {
    const lap = Math.min(sisa, max - prev);
    if (lap <= 0) break;
    tahunan += (lap * rate) / 100; sisa -= lap; prev = max;
  }
  return { netoTahun, pkp, ptkp: PTKP_TAHUNAN[status], tahunan, pajak: Math.round(tahunan / 12) };
}
