import { getTarifTER, PTKP_STATUSES, type PtkpStatus } from "@/lib/tax-rates";
import { calcInsentifKinerja } from "@/lib/salary";

export const PROFILE_KEYS = [
  "nama",
  "nik",
  "site",
  "kru",
  "unit",
  "status",
  "gajiPokok",
  "tunjJabatan",
  "uangHadir",
] as const;

export const MONTHLY_KEYS = [
  "hadir",
  "cuti",
  "off",
  "sakitS1",
  "sakitS2",
  "mangkir",
  "izinBerupah",
  "izinTanpaUpah",
  "karantina",
  "skorsing",
  "jamOT",
  "upahHoliday",
  "insentifKehadiran",
  "insentifSafety",
  "insentifSafetyCaptain",
  "hmInsentifKinerja",
  "insentifKinerja",
  "insentifBestOperator",
  "insentifLoadingLumpur",
  "adjustment",
  "premiInhealth",
  "klaimInhealth",
  "tunjRawatInap",
  "tunjRawatJalan",
  "bantuanCutiNet",
  "bantuanPerusahaanNet",
  "bantuanPerumahan",
  "bonusHarmoni",
  "bonusProduksi",
  "bpjsKes",
  "bpjsTk",
  "bpjsJp",
  "dplk",
  "danaPensiun",
  "serikat",
  "pinjamanPerusahaan",
  "minimarket",
  "cateringMess",
  "infaq",
  "sumbangan",
  "pengobatanTakDitanggung",
  "potonganLain",
  "klaimJPK",
  "tiket",
] as const;

export const FORM_KEYS = [...PROFILE_KEYS, ...MONTHLY_KEYS] as const;
export type PayrollKey = (typeof FORM_KEYS)[number];
export type PayrollForm = Record<PayrollKey, string>;

export const EMPTY_FORM: PayrollForm = Object.fromEntries(
  FORM_KEYS.map((key) => [key, key === "status" ? "TK/0" : key === "kru" ? "24" : ""]),
) as PayrollForm;

const TAX_NATURA_RATE = 0.15;
const BPJS_EMPLOYEE = { kesehatan: 0.01, jht: 0.02, jp: 0.01 };
const BPJS_EMPLOYER = { jkk: 0.0174, jkm: 0.003, kesehatan: 0.04 };

type MoneyLine = { label: string; value: number };

export function parsePayrollNumber(value: string | number | null | undefined): number {
  const parsed = Number.parseFloat(String(value ?? "").replace(/,/g, "."));
  return Number.isFinite(parsed) ? parsed : 0;
}

function roundRupiah(value: number): number {
  return Math.round(value);
}

// The workbook uses ROUNDDOWN(ROUND(net * rate / (1 - rate), 2), 0).
function grossUpTax(netAmount: number): number {
  const roundedToTwoDecimals =
    Math.round(((netAmount * TAX_NATURA_RATE) / (1 - TAX_NATURA_RATE)) * 100) / 100;
  return Math.trunc(roundedToTwoDecimals);
}

function grossUpTaxRounded(netAmount: number): number {
  return roundRupiah((netAmount * TAX_NATURA_RATE) / (1 - TAX_NATURA_RATE));
}

function sumLines(lines: MoneyLine[]): number {
  return lines.reduce((total, line) => total + line.value, 0);
}

export function migratePayrollForm(saved: Record<string, unknown>): PayrollForm {
  const aliases: Partial<Record<PayrollKey, string>> = {
    uangHadir: "tunjanganUangHadir",
    hadir: "hariKerja",
    sakitS1: "sakit",
    izinTanpaUpah: "izin",
    insentifSafety: "bonusSafety",
    insentifBestOperator: "rewardBestOperator",
    adjustment: "pendapatanLain",
    premiInhealth: "tunjKesehatan",
    bantuanPerusahaanNet: "subsidiPajak",
  };
  const migrated = { ...EMPTY_FORM };

  for (const key of FORM_KEYS) {
    const value = saved[key] ?? (aliases[key] ? saved[aliases[key]!] : undefined);
    if (typeof value === "string" || typeof value === "number") migrated[key] = String(value);
  }

  if (!PTKP_STATUSES.includes(migrated.status as PtkpStatus)) migrated.status = "TK/0";
  return migrated;
}

export function buildPayrollResult(form: PayrollForm) {
  const value = (key: PayrollKey) => parsePayrollNumber(form[key]);
  const gajiPokok = value("gajiPokok");
  const uangHadirPerHari = value("uangHadir");
  const hadir = value("hadir");
  const cuti = value("cuti");
  const jamOT = value("jamOT");
  const hmInsentifKinerja = value("hmInsentifKinerja");
  const totalAbsensi =
    value("sakitS1") +
    value("sakitS2") +
    value("mangkir") +
    value("izinBerupah") +
    value("izinTanpaUpah") +
    value("karantina") +
    value("skorsing");
  const insentifKinerja =
    hmInsentifKinerja > 0 ? calcInsentifKinerja(hmInsentifKinerja, totalAbsensi).total : 0;
  const dailyAllowance = (hadir + cuti) * uangHadirPerHari;
  const overtime = gajiPokok && jamOT ? (gajiPokok / 173) * jamOT : 0;

  const income1Lines: MoneyLine[] = [
    { label: "Upah Pokok Dibayar", value: gajiPokok },
    { label: "Tunjangan Jabatan", value: value("tunjJabatan") },
    { label: "Tunjangan Tidak Tetap", value: dailyAllowance },
    { label: "Upah Kerja Lembur", value: overtime },
    { label: "Upah Kerja Holiday", value: value("upahHoliday") },
    { label: "Insentif Kehadiran", value: value("insentifKehadiran") },
    { label: "Insentif Safety", value: value("insentifSafety") },
    { label: "Insentif Safety Captain", value: value("insentifSafetyCaptain") },
    { label: "Insentif Kinerja", value: insentifKinerja },
    { label: "Insentif Best Operator / Pengawas", value: value("insentifBestOperator") },
    { label: "Insentif Loading Lumpur", value: value("insentifLoadingLumpur") },
    { label: "Adjustment", value: value("adjustment") },
  ];
  const income1 = sumLines(income1Lines);

  const jkk = roundRupiah(gajiPokok * BPJS_EMPLOYER.jkk);
  const jkm = roundRupiah(gajiPokok * BPJS_EMPLOYER.jkm);
  const bpjsHealthEmployer = roundRupiah(gajiPokok * BPJS_EMPLOYER.kesehatan);
  const premiInhealth = value("premiInhealth");
  const premiTaxSupport = grossUpTax(premiInhealth);
  const klaimInhealth = value("klaimInhealth");
  const klaimTaxSupport = grossUpTax(klaimInhealth);
  const tunjRawatInap = value("tunjRawatInap");
  const taxRawatInap = roundRupiah(tunjRawatInap * TAX_NATURA_RATE);
  const taxSupportRawatInap = roundRupiah(taxRawatInap * 0.5);
  const tunjRawatJalan = value("tunjRawatJalan");
  const taxRawatJalan = grossUpTax(tunjRawatJalan);
  const taxSupportRawatJalan = roundRupiah(taxRawatJalan);

  const income2Lines: MoneyLine[] = [
    { label: "Iuran BPJS TK (JKK) dari Perusahaan", value: jkk },
    { label: "Iuran BPJS TK (JKM) dari Perusahaan", value: jkm },
    { label: "Iuran BPJS Kesehatan dari Perusahaan", value: bpjsHealthEmployer },
    { label: "Premi Inhealth dari Perusahaan (Natura)", value: premiInhealth },
    { label: "Bantuan PPh 21 Premi Inhealth", value: premiTaxSupport },
    { label: "Klaim Inhealth (Natura)", value: klaimInhealth },
    { label: "Bantuan PPh 21 Klaim Inhealth", value: klaimTaxSupport },
    { label: "Tunjangan Rawat Inap (Natura)", value: tunjRawatInap },
    { label: "Subsidi PPh 21 Rawat Inap (50%)", value: taxSupportRawatInap },
    { label: "Tunjangan Rawat Jalan (Natura)", value: tunjRawatJalan },
    { label: "Subsidi PPh 21 Rawat Jalan (100%)", value: taxSupportRawatJalan },
  ];
  const income2 = sumLines(income2Lines);

  const income2Offsets: MoneyLine[] = [
    { label: "Iuran BPJS TK (JKK) dari Perusahaan", value: jkk },
    { label: "Iuran BPJS TK (JKM) dari Perusahaan", value: jkm },
    { label: "Iuran BPJS Kesehatan dari Perusahaan", value: bpjsHealthEmployer },
    { label: "Premi Inhealth (Natura)", value: premiInhealth },
    { label: "PPh 21 Premi Inhealth", value: premiTaxSupport },
    { label: "Klaim Inhealth (Natura)", value: klaimInhealth },
    { label: "PPh 21 Klaim Inhealth", value: klaimTaxSupport },
    { label: "Tunjangan Rawat Inap (Natura)", value: tunjRawatInap },
    { label: "PPh 21 Rawat Inap (15%)", value: taxRawatInap },
    { label: "Tunjangan Rawat Jalan (Natura)", value: tunjRawatJalan },
    { label: "PPh 21 Rawat Jalan (gross-up)", value: taxRawatJalan },
  ];

  const bantuanCutiNet = value("bantuanCutiNet");
  const bantuanPerusahaanNet = value("bantuanPerusahaanNet");
  const taxBantuanCuti = grossUpTaxRounded(bantuanCutiNet);
  const taxBantuanPerusahaan = grossUpTaxRounded(bantuanPerusahaanNet);
  const bantuanPerumahan = value("bantuanPerumahan");
  const bonusHarmoni = value("bonusHarmoni");
  const bonusProduksi = value("bonusProduksi");
  const taxBantuanPerumahan = roundRupiah(bantuanPerumahan * TAX_NATURA_RATE);
  const taxBonusHarmoni = roundRupiah(bonusHarmoni * TAX_NATURA_RATE);
  const taxBonusProduksi = roundRupiah(bonusProduksi * TAX_NATURA_RATE);
  const income3Lines: MoneyLine[] = [
    { label: "Bantuan Uang Cuti (nilai bersih)", value: bantuanCutiNet + taxBantuanCuti },
    {
      label: "Bantuan Perusahaan (nilai bersih)",
      value: bantuanPerusahaanNet + taxBantuanPerusahaan,
    },
    { label: "Bantuan Perumahan (bruto)", value: bantuanPerumahan },
    { label: "Bonus Harmoni (bruto)", value: bonusHarmoni },
    { label: "Bonus Produksi (bruto)", value: bonusProduksi },
  ];
  const income3 = sumLines(income3Lines);
  const income3TaxLines: MoneyLine[] = [
    { label: "PPh 21 Bantuan Uang Cuti", value: taxBantuanCuti },
    { label: "PPh 21 Bantuan Perusahaan", value: taxBantuanPerusahaan },
    { label: "PPh 21 Bantuan Perumahan", value: taxBantuanPerumahan },
    { label: "PPh 21 Bonus Harmoni", value: taxBonusHarmoni },
    { label: "PPh 21 Bonus Produksi", value: taxBonusProduksi },
  ];
  const income3Tax = sumLines(income3TaxLines);

  const bruto = income1 + income2 + income3;
  const status = PTKP_STATUSES.includes(form.status as PtkpStatus)
    ? (form.status as PtkpStatus)
    : "TK/0";
  const ter = getTarifTER(status, bruto);
  const pph21TerTotal = ter.pajak;
  const pph21Terpisah =
    premiTaxSupport + klaimTaxSupport + taxRawatInap + taxRawatJalan + income3Tax;
  const pph21PotonganUtama = pph21TerTotal - pph21Terpisah;

  const bpjsEmployee = {
    kesehatan:
      form.bpjsKes !== "" ? value("bpjsKes") : roundRupiah(gajiPokok * BPJS_EMPLOYEE.kesehatan),
    jht: form.bpjsTk !== "" ? value("bpjsTk") : roundRupiah(gajiPokok * BPJS_EMPLOYEE.jht),
    jp: form.bpjsJp !== "" ? value("bpjsJp") : roundRupiah(gajiPokok * BPJS_EMPLOYEE.jp),
  };
  const otherDeductions: MoneyLine[] = [
    { label: "Iuran DPLK AIA", value: value("dplk") },
    { label: "Iuran Dana Pensiun", value: value("danaPensiun") },
    { label: "Iuran Anggota Serikat", value: value("serikat") },
    { label: "Angsuran Pinjaman di Perusahaan", value: value("pinjamanPerusahaan") },
    { label: "Tagihan Minimarket", value: value("minimarket") },
    { label: "Tagihan Catering Mess", value: value("cateringMess") },
    { label: "Infaq", value: value("infaq") },
    { label: "Sumbangan Sukarela", value: value("sumbangan") },
    { label: "Pengobatan tidak ditanggung Inhealth", value: value("pengobatanTakDitanggung") },
    { label: "Potongan lainnya", value: value("potonganLain") },
  ];
  const employeeBpjsTotal = bpjsEmployee.kesehatan + bpjsEmployee.jht + bpjsEmployee.jp;
  const otherDeductionsTotal = sumLines(otherDeductions);
  const income2OffsetTotal = sumLines(income2Offsets);
  const pph21OffsetLines: MoneyLine[] = [
    { label: "PPh 21 Premi Inhealth", value: premiTaxSupport },
    { label: "PPh 21 Klaim Inhealth", value: klaimTaxSupport },
    { label: "PPh 21 Rawat Inap", value: taxRawatInap },
    { label: "PPh 21 Rawat Jalan", value: taxRawatJalan },
    ...income3TaxLines,
  ];
  const reimbursements: MoneyLine[] = [
    { label: "Klaim biaya pengobatan (JPK)", value: value("klaimJPK") },
    { label: "Penggantian Biaya Tiket Pesawat", value: value("tiket") },
  ];
  const reimbursementsTotal = sumLines(reimbursements);
  const totalPotongan =
    pph21PotonganUtama + employeeBpjsTotal + otherDeductionsTotal + income2OffsetTotal + income3Tax;
  const pendapatanBersih = bruto - totalPotongan;
  const takeHome = pendapatanBersih + reimbursementsTotal;

  return {
    form,
    gajiPokok,
    uangHadirPerHari,
    hadir,
    cuti,
    jamOT,
    hmInsentifKinerja,
    totalAbsensi,
    insentifKinerja,
    dailyAllowance,
    overtime,
    income1Lines,
    income1,
    income2Lines,
    income2,
    income2Offsets,
    income2OffsetTotal,
    income3Lines,
    income3,
    income3TaxLines,
    income3Tax,
    bruto,
    ter,
    pph21TerTotal,
    pph21Terpisah,
    pph21PotonganUtama,
    pph21OffsetLines,
    bpjsEmployee,
    employeeBpjsTotal,
    otherDeductions,
    otherDeductionsTotal,
    reimbursements,
    reimbursementsTotal,
    totalPotongan,
    pendapatanBersih,
    takeHome,
  };
}
