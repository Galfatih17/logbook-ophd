export type MaritalStatus = "TK/0" | "K/0" | "K/1" | "K/2" | "K/3";

export const PTKP: Record<MaritalStatus, number> = {
  "TK/0": 54_000_000,
  "K/0": 58_500_000,
  "K/1": 63_000_000,
  "K/2": 67_500_000,
  "K/3": 72_000_000,
};

export const TARGET_HM = 180;
export const INSENTIF_BASE = 2_000_000;

export function formatRupiah(n: number): string {
  if (!isFinite(n)) n = 0;
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Math.round(n));
}

export function calcOvertimeAmount(gajiPokok: number, jamOT: number): number {
  if (!gajiPokok || !jamOT) return 0;
  return (gajiPokok / 173) * jamOT;
}

export function calcInsentifKinerja(hmOperasi: number, totalAbsensi: number): {
  pencapaian: number;
  bagianHM: number;
  bagianAbsensi: number;
  total: number;
} {
  const pencapaian = hmOperasi / TARGET_HM;
  let factor = 0;
  if (pencapaian < 0.25) factor = 0;
  else if (pencapaian < 0.35) factor = 0.3;
  else if (pencapaian < 0.45) factor = 0.4;
  else if (pencapaian < 0.55) factor = 0.5;
  else if (pencapaian < 0.65) factor = 0.6;
  else if (pencapaian < 0.75) factor = 0.7;
  else if (pencapaian < 0.85) factor = 0.8;
  else if (pencapaian < 0.95) factor = 0.9;
  else if (pencapaian <= 1) factor = 1;
  else factor = pencapaian; // >1
  const bagianHM = factor * 0.7 * INSENTIF_BASE;

  let absFactor = 0;
  if (totalAbsensi <= 0) absFactor = 1;
  else if (totalAbsensi === 1) absFactor = 0.9;
  else if (totalAbsensi === 2) absFactor = 0.7;
  else if (totalAbsensi === 3) absFactor = 0.5;
  else absFactor = 0;
  const bagianAbsensi = absFactor * 0.3 * INSENTIF_BASE;

  return { pencapaian, bagianHM, bagianAbsensi, total: bagianHM + bagianAbsensi };
}

export function calcBonusKehadiran(totalAbsensi: number): number {
  return totalAbsensi <= 0 ? 500_000 : 0;
}

// Plafon (ceiling) sesuai peraturan BPJS Indonesia
export const BPJS_KESEHATAN_CEILING = 12_000_000; // PP 64/2020
export const BPJS_JP_CEILING = 10_547_400; // Kepdirjen 2024

export function calcBPJS(gajiPokok: number) {
  const kesDasar = Math.min(gajiPokok, BPJS_KESEHATAN_CEILING);
  const jpDasar = Math.min(gajiPokok, BPJS_JP_CEILING);
  return {
    kesehatan: kesDasar * 0.01, // 1% Kesehatan (karyawan)
    tenagaKerja: gajiPokok * 0.02, // 2% JHT (karyawan)
    pensiun: jpDasar * 0.01, // 1% JP (karyawan)
  };
}

export function calcPajak(grossTahunan: number, status: MaritalStatus, persenPajak: number) {
  const ptkp = PTKP[status];
  const pkp = Math.max(0, grossTahunan - ptkp);
  return (pkp * persenPajak) / 100;
}
