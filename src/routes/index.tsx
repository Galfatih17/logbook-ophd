import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { HardHat, Calculator, FileDown } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  calcBPJS,
  calcBonusKehadiran,
  calcInsentifKinerja,
  calcOvertimeAmount,
  calcPajak,
  formatRupiah,
  PTKP,
  type MaritalStatus,
} from "@/lib/salary";

export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({
    meta: [
      { title: "Kalkulator Estimasi Gaji Operator HD" },
      {
        name: "description",
        content:
          "Hitung estimasi gaji bulanan operator HD: gaji pokok, overtime, insentif kinerja, BPJS, dan pajak. Export slip gaji ke PDF.",
      },
    ],
  }),
});

type Result = ReturnType<typeof buildResult>;

function num(v: string): number {
  const n = parseFloat(v.replace(/,/g, "."));
  return isFinite(n) ? n : 0;
}

function buildResult(input: {
  nama: string;
  nik: string;
  status: MaritalStatus;
  gajiPokok: number;
  jamOT: number;
  hmOperasi: number;
  izin: number;
  sakit: number;
  mangkir: number;
  hariKerja: number;
  tunjanganUangHadir: number;
  bonusSafety: number;
  rewardBestOperator: number;
  pendapatanLain: number;
  bpjsKesehatan: number;
  bpjsTK: number;
  asuransiPensiun: number;
  potonganLain: number;
  persenPajak: number;
}) {
  const overtime = calcOvertimeAmount(input.gajiPokok, input.jamOT);
  const totalAbsensi = input.izin + input.sakit + input.mangkir;
  const insentif = calcInsentifKinerja(input.hmOperasi, totalAbsensi);
  const bonusKehadiran = calcBonusKehadiran(totalAbsensi);

  const tunjanganKehadiran = input.hariKerja * input.tunjanganUangHadir;

  const pendapatanGross =
    input.gajiPokok +
    overtime +
    insentif.total +
    bonusKehadiran +
    tunjanganKehadiran +
    input.bonusSafety +
    input.rewardBestOperator +
    input.pendapatanLain;

  const bpjs = {
    kesehatan: input.bpjsKesehatan,
    tenagaKerja: input.bpjsTK,
    pensiun: input.asuransiPensiun,
  };
  const pajak = calcPajak(pendapatanGross * 12, input.status, input.persenPajak) / 12;

  const totalPotongan =
    bpjs.kesehatan + bpjs.tenagaKerja + bpjs.pensiun + input.potonganLain + pajak;

  const takeHome = pendapatanGross - totalPotongan;

  return {
    input,
    overtime,
    totalAbsensi,
    insentif,
    bonusKehadiran,
    tunjanganKehadiran,
    pendapatanGross,
    bpjs,
    pajak,
    totalPotongan,
    takeHome,
  };
}

function Index() {
  const [nama, setNama] = useState("");
  const [nik, setNik] = useState("");
  const [status, setStatus] = useState<MaritalStatus>("TK/0");
  const [gajiPokok, setGajiPokok] = useState("");
  const [jamOT, setJamOT] = useState("");
  const [hmOperasi, setHmOperasi] = useState("");
  const [izin, setIzin] = useState("");
  const [sakit, setSakit] = useState("");
  const [mangkir, setMangkir] = useState("");
  const [hariKerja, setHariKerja] = useState("");
  const [tunjanganUangHadir, setTunjanganUangHadir] = useState("");
  const [bonusSafety, setBonusSafety] = useState("");
  const [rewardBestOperator, setRewardBestOperator] = useState("");
  const [pendapatanLain, setPendapatanLain] = useState("");
  const [bpjsKesehatan, setBpjsKesehatan] = useState("");
  const [bpjsTK, setBpjsTK] = useState("");
  const [asuransiPensiun, setAsuransiPensiun] = useState("");
  const [potonganLain, setPotonganLain] = useState("");
  const [persenPajak, setPersenPajak] = useState("");
  const [result, setResult] = useState<Result | null>(null);

  const handleHitung = () => {
    setResult(
      buildResult({
        nama: nama || "-",
        nik: nik || "-",
        status,
        gajiPokok: num(gajiPokok),
        jamOT: num(jamOT),
        hmOperasi: num(hmOperasi),
        izin: num(izin),
        sakit: num(sakit),
        mangkir: num(mangkir),
        hariKerja: num(hariKerja),
        tunjanganUangHadir: num(tunjanganUangHadir),
        bonusSafety: num(bonusSafety),
        rewardBestOperator: num(rewardBestOperator),
        pendapatanLain: num(pendapatanLain),
        bpjsKesehatan: num(bpjsKesehatan),
        bpjsTK: num(bpjsTK),
        asuransiPensiun: num(asuransiPensiun),
        potonganLain: num(potonganLain),
        persenPajak: num(persenPajak),
      }),
    );
    setTimeout(() => {
      document.getElementById("slip")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  };

  const handleExportPDF = () => {
    if (!result) return;
    const doc = new jsPDF();
    const today = new Date().toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });

    doc.setFontSize(16);
    doc.text("SLIP GAJI - OPERATOR HD", 105, 18, { align: "center" });
    doc.setFontSize(10);
    doc.text(`Tanggal: ${today}`, 105, 25, { align: "center" });

    doc.setFontSize(11);
    doc.text(`Nama   : ${result.input.nama}`, 14, 36);
    doc.text(`NIK    : ${result.input.nik}`, 14, 42);
    doc.text(`Status : ${result.input.status}`, 14, 48);

    autoTable(doc, {
      startY: 54,
      head: [["PENDAPATAN", "Jumlah"]],
      body: [
        ["Gaji Pokok", formatRupiah(result.input.gajiPokok)],
        [`Overtime (${result.input.jamOT} jam)`, formatRupiah(result.overtime)],
        [`HM Operasi (${result.input.hmOperasi} jam)`, "-"],
        [
          `Insentif Kinerja (HM ${(result.insentif.pencapaian * 100).toFixed(1)}%)`,
          formatRupiah(result.insentif.total),
        ],
        ["Bonus Kehadiran", formatRupiah(result.bonusKehadiran)],
        [
          `Tunjangan Kehadiran (${result.input.hariKerja} hari × ${formatRupiah(result.input.tunjanganUangHadir)})`,
          formatRupiah(result.tunjanganKehadiran),
        ],
        ["Bonus Safety", formatRupiah(result.input.bonusSafety)],
        ["Reward Best Operator", formatRupiah(result.input.rewardBestOperator)],
        ["Pendapatan Lainnya", formatRupiah(result.input.pendapatanLain)],
        [
          { content: "Total Pendapatan (Gross)", styles: { fontStyle: "bold" } },
          { content: formatRupiah(result.pendapatanGross), styles: { fontStyle: "bold" } },
        ],
      ],
      theme: "striped",
      headStyles: { fillColor: [180, 90, 30] },
    });

    autoTable(doc, {
      head: [["POTONGAN", "Jumlah"]],
      body: [
        ["BPJS Kesehatan", formatRupiah(result.bpjs.kesehatan)],
        ["BPJS TK / JHT", formatRupiah(result.bpjs.tenagaKerja)],
        ["Asuransi Pensiun", formatRupiah(result.bpjs.pensiun)],
        ["Potongan Lainnya", formatRupiah(result.input.potonganLain)],
        [
          `Pajak PPh21 (${result.input.persenPajak}%) - PTKP ${result.input.status}`,
          formatRupiah(result.pajak),
        ],
        [
          { content: "Total Potongan", styles: { fontStyle: "bold" } },
          { content: formatRupiah(result.totalPotongan), styles: { fontStyle: "bold" } },
        ],
      ],
      theme: "striped",
      headStyles: { fillColor: [120, 30, 30] },
    });

    autoTable(doc, {
      body: [
        [
          { content: "TAKE HOME PAY", styles: { fontStyle: "bold", fontSize: 13 } },
          {
            content: formatRupiah(result.takeHome),
            styles: { fontStyle: "bold", fontSize: 13, halign: "right" },
          },
        ],
      ],
      theme: "grid",
    });

    doc.save(`Slip-Gaji-${result.input.nama.replace(/\s+/g, "_")}.pdf`);
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-5">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <HardHat className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold leading-tight text-foreground sm:text-2xl">
              Kalkulator Estimasi Gaji
            </h1>
            <p className="text-xs text-muted-foreground sm:text-sm">Operator HD (Heavy Duty)</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 space-y-6">
        {/* Identitas */}
        <Card>
          <CardHeader>
            <CardTitle>Data Karyawan</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <Field label="Nama">
              <Input value={nama} onChange={(e) => setNama(e.target.value)} placeholder="Nama operator" />
            </Field>
            <Field label="NIK">
              <Input value={nik} onChange={(e) => setNik(e.target.value)} placeholder="Nomor induk" />
            </Field>
            <Field label="Status PTKP">
              <Select value={status} onValueChange={(v) => setStatus(v as MaritalStatus)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(PTKP) as MaritalStatus[]).map((s) => (
                    <SelectItem key={s} value={s}>
                      {s} — {formatRupiah(PTKP[s])}/th
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </CardContent>
        </Card>

        {/* Pendapatan */}
        <Card>
          <CardHeader>
            <CardTitle className="text-primary">I. Komponen Pendapatan</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field label="A. Gaji Pokok">
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                  Rp
                </span>
                <Input
                  inputMode="numeric"
                  className="pl-9 tabular-nums"
                  value={gajiPokok ? Number(gajiPokok).toLocaleString("id-ID") : ""}
                  onChange={(e) => setGajiPokok(e.target.value.replace(/\D/g, ""))}
                  placeholder="0"
                />
              </div>
            </Field>

            <Field label="B. Total Overtime / bulan (jam)">
              <Input type="number" value={jamOT} onChange={(e) => setJamOT(e.target.value)} />
            </Field>

            <Field label="C. HM Operasi (jam, target 180/bulan)">
              <Input type="number" value={hmOperasi} onChange={(e) => setHmOperasi(e.target.value)} />
            </Field>

            <div className="sm:col-span-2">
              <Label className="mb-2 block">D. Absensi</Label>
              <div className="grid grid-cols-3 gap-3">
                <Field label="Izin">
                  <Input type="number" value={izin} onChange={(e) => setIzin(e.target.value)} />
                </Field>
                <Field label="Sakit">
                  <Input type="number" value={sakit} onChange={(e) => setSakit(e.target.value)} />
                </Field>
                <Field label="Mangkir">
                  <Input type="number" value={mangkir} onChange={(e) => setMangkir(e.target.value)} />
                </Field>
              </div>
            </div>

            <div className="sm:col-span-2 rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">
              <strong className="text-foreground">E. Insentif Kinerja</strong> dihitung otomatis dari
              pencapaian HM terhadap target 180 jam dan total absensi.
            </div>

            <Field label="F. Hari Kerja (hari)">
              <Input type="number" value={hariKerja} onChange={(e) => setHariKerja(e.target.value)} />
            </Field>
import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import { HardHat, Calculator, FileDown } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  calcBPJS,
  calcBonusKehadiran,
  calcInsentifKinerja,
  calcOvertimeAmount,
  calcPajak,
  formatRupiah,
  PTKP,
  type MaritalStatus,
} from "@/lib/salary";

export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({
    meta: [
      { title: "Kalkulator Estimasi Gaji Operator HD" },
      {
        name: "description",
        content:
          "Hitung estimasi gaji bulanan operator HD: gaji pokok, overtime, insentif kinerja, BPJS, dan pajak. Export slip gaji ke PDF.",
      },
    ],
  }),
});

type Result = ReturnType<typeof buildResult>;

function num(v: string): number {
  const n = parseFloat(v.replace(/,/g, "."));
  return isFinite(n) ? n : 0;
}

function buildResult(input: {
  nama: string;
  nik: string;
  status: MaritalStatus;
  gajiPokok: number;
  jamOT: number;
  hmOperasi: number;
  izin: number;
  sakit: number;
  mangkir: number;
  hariKerja: number;
  tunjanganUangHadir: number;
  bonusSafety: number;
  rewardBestOperator: number;
  pendapatanLain: number;
  bpjsKesehatan: number;
  bpjsTK: number;
  asuransiPensiun: number;
  potonganLain: number;
  persenPajak: number;
}) {
  const overtime = calcOvertimeAmount(input.gajiPokok, input.jamOT);
  const totalAbsensi = input.izin + input.sakit + input.mangkir;
  const insentif = calcInsentifKinerja(input.hmOperasi, totalAbsensi);
  const bonusKehadiran = calcBonusKehadiran(totalAbsensi);

  const tunjanganKehadiran = input.hariKerja * input.tunjanganUangHadir;

  const pendapatanGross =
    input.gajiPokok +
    overtime +
    insentif.total +
    bonusKehadiran +
    tunjanganKehadiran +
    input.bonusSafety +
    input.rewardBestOperator +
    input.pendapatanLain;

  const bpjs = {
    kesehatan: input.bpjsKesehatan,
    tenagaKerja: input.bpjsTK,
    pensiun: input.asuransiPensiun,
  };
  const pajak = calcPajak(pendapatanGross * 12, input.status, input.persenPajak) / 12;

  const totalPotongan =
    bpjs.kesehatan + bpjs.tenagaKerja + bpjs.pensiun + input.potonganLain + pajak;

  const takeHome = pendapatanGross - totalPotongan;

  return {
    input,
    overtime,
    totalAbsensi,
    insentif,
    bonusKehadiran,
    tunjanganKehadiran,
    pendapatanGross,
    bpjs,
    pajak,
    totalPotongan,
    takeHome,
  };
}

function Index() {
  const [nama, setNama] = useState("");
  const [nik, setNik] = useState("");
  const [status, setStatus] = useState<MaritalStatus>("TK/0");
  const [gajiPokok, setGajiPokok] = useState("");
  const [jamOT, setJamOT] = useState("");
  const [hmOperasi, setHmOperasi] = useState("");
  const [izin, setIzin] = useState("");
  const [sakit, setSakit] = useState("");
  const [mangkir, setMangkir] = useState("");
  const [hariKerja, setHariKerja] = useState("");
  const [tunjanganUangHadir, setTunjanganUangHadir] = useState("");
  const [bonusSafety, setBonusSafety] = useState("");
  const [rewardBestOperator, setRewardBestOperator] = useState("");
  const [pendapatanLain, setPendapatanLain] = useState("");
  const [bpjsKesehatan, setBpjsKesehatan] = useState("");
  const [bpjsTK, setBpjsTK] = useState("");
  const [asuransiPensiun, setAsuransiPensiun] = useState("");
  const [potonganLain, setPotonganLain] = useState("");
  const [persenPajak, setPersenPajak] = useState("");
  const [result, setResult] = useState<Result | null>(null);

  const handleHitung = () => {
    setResult(
      buildResult({
        nama: nama || "-",
        nik: nik || "-",
        status,
        gajiPokok: num(gajiPokok),
        jamOT: num(jamOT),
        hmOperasi: num(hmOperasi),
        izin: num(izin),
        sakit: num(sakit),
        mangkir: num(mangkir),
        hariKerja: num(hariKerja),
        tunjanganUangHadir: num(tunjanganUangHadir),
        bonusSafety: num(bonusSafety),
        rewardBestOperator: num(rewardBestOperator),
        pendapatanLain: num(pendapatanLain),
        bpjsKesehatan: num(bpjsKesehatan),
        bpjsTK: num(bpjsTK),
        asuransiPensiun: num(asuransiPensiun),
        potonganLain: num(potonganLain),
        persenPajak: num(persenPajak),
      }),
    );
    setTimeout(() => {
      document.getElementById("slip")?.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 50);
  };

  const handleExportPDF = () => {
    if (!result) return;
    const doc = new jsPDF();
    const today = new Date().toLocaleDateString("id-ID", {
      day: "2-digit",
      month: "long",
      year: "numeric",
    });

    doc.setFontSize(16);
    doc.text("SLIP GAJI - OPERATOR HD", 105, 18, { align: "center" });
    doc.setFontSize(10);
    doc.text(`Tanggal: ${today}`, 105, 25, { align: "center" });

    doc.setFontSize(11);
    doc.text(`Nama   : ${result.input.nama}`, 14, 36);
    doc.text(`NIK    : ${result.input.nik}`, 14, 42);
    doc.text(`Status : ${result.input.status}`, 14, 48);

    autoTable(doc, {
      startY: 54,
      head: [["PENDAPATAN", "Jumlah"]],
      body: [
        ["Gaji Pokok", formatRupiah(result.input.gajiPokok)],
        [`Overtime (${result.input.jamOT} jam)`, formatRupiah(result.overtime)],
        [`HM Operasi (${result.input.hmOperasi} jam)`, "-"],
        [
          `Insentif Kinerja (HM ${(result.insentif.pencapaian * 100).toFixed(1)}%)`,
          formatRupiah(result.insentif.total),
        ],
        ["Bonus Kehadiran", formatRupiah(result.bonusKehadiran)],
        [
          `Tunjangan Kehadiran (${result.input.hariKerja} hari × ${formatRupiah(result.input.tunjanganUangHadir)})`,
          formatRupiah(result.tunjanganKehadiran),
        ],
        ["Bonus Safety", formatRupiah(result.input.bonusSafety)],
        ["Reward Best Operator", formatRupiah(result.input.rewardBestOperator)],
        ["Pendapatan Lainnya", formatRupiah(result.input.pendapatanLain)],
        [
          { content: "Total Pendapatan (Gross)", styles: { fontStyle: "bold" } },
          { content: formatRupiah(result.pendapatanGross), styles: { fontStyle: "bold" } },
        ],
      ],
      theme: "striped",
      headStyles: { fillColor: [180, 90, 30] },
    });

    autoTable(doc, {
      head: [["POTONGAN", "Jumlah"]],
      body: [
        ["BPJS Kesehatan", formatRupiah(result.bpjs.kesehatan)],
        ["BPJS TK / JHT", formatRupiah(result.bpjs.tenagaKerja)],
        ["Asuransi Pensiun", formatRupiah(result.bpjs.pensiun)],
        ["Potongan Lainnya", formatRupiah(result.input.potonganLain)],
        [
          `Pajak PPh21 (${result.input.persenPajak}%) - PTKP ${result.input.status}`,
          formatRupiah(result.pajak),
        ],
        [
          { content: "Total Potongan", styles: { fontStyle: "bold" } },
          { content: formatRupiah(result.totalPotongan), styles: { fontStyle: "bold" } },
        ],
      ],
      theme: "striped",
      headStyles: { fillColor: [120, 30, 30] },
    });

    autoTable(doc, {
      body: [
        [
          { content: "TAKE HOME PAY", styles: { fontStyle: "bold", fontSize: 13 } },
          {
            content: formatRupiah(result.takeHome),
            styles: { fontStyle: "bold", fontSize: 13, halign: "right" },
          },
        ],
      ],
      theme: "grid",
    });

    doc.save(`Slip-Gaji-${result.input.nama.replace(/\s+/g, "_")}.pdf`);
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-5">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <HardHat className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold leading-tight text-foreground sm:text-2xl">
              Kalkulator Estimasi Gaji
            </h1>
            <p className="text-xs text-muted-foreground sm:text-sm">Operator HD (Heavy Duty)</p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 space-y-6">
        {/* Identitas */}
        <Card>
          <CardHeader>
            <CardTitle>Data Karyawan</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-3">
            <Field label="Nama">
              <Input value={nama} onChange={(e) => setNama(e.target.value)} placeholder="Nama operator" />
            </Field>
            <Field label="NIK">
              <Input value={nik} onChange={(e) => setNik(e.target.value)} placeholder="Nomor induk" />
            </Field>
            <Field label="Status PTKP">
              <Select value={status} onValueChange={(v) => setStatus(v as MaritalStatus)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(Object.keys(PTKP) as MaritalStatus[]).map((s) => (
                    <SelectItem key={s} value={s}>
                      {s} — {formatRupiah(PTKP[s])}/th
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
          </CardContent>
        </Card>

        {/* Pendapatan */}
        <Card>
          <CardHeader>
            <CardTitle className="text-primary">I. Komponen Pendapatan</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field label="A. Gaji Pokok">
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
                  Rp
                </span>
                <Input
                  inputMode="numeric"
                  className="pl-9 tabular-nums"
                  value={gajiPokok ? Number(gajiPokok).toLocaleString("id-ID") : ""}
                  onChange={(e) => setGajiPokok(e.target.value.replace(/\D/g, ""))}
                  placeholder="0"
                />
              </div>
            </Field>

            <Field label="B. Total Overtime / bulan (jam)">
              <Input type="number" value={jamOT} onChange={(e) => setJamOT(e.target.value)} />
            </Field>

            <Field label="C. HM Operasi (jam, target 180/bulan)">
              <Input type="number" value={hmOperasi} onChange={(e) => setHmOperasi(e.target.value)} />
            </Field>

            <div className="sm:col-span-2">
              <Label className="mb-2 block">D. Absensi</Label>
              <div className="grid grid-cols-3 gap-3">
                <Field label="Izin">
                  <Input type="number" value={izin} onChange={(e) => setIzin(e.target.value)} />
                </Field>
                <Field label="Sakit">
                  <Input type="number" value={sakit} onChange={(e) => setSakit(e.target.value)} />
                </Field>
                <Field label="Mangkir">
                  <Input type="number" value={mangkir} onChange={(e) => setMangkir(e.target.value)} />
                </Field>
              </div>
            </div>

            <div className="sm:col-span-2 rounded-md border bg-muted/40 p-3 text-sm text-muted-foreground">
              <strong className="text-foreground">E. Insentif Kinerja</strong> dihitung otomatis dari
              pencapaian HM terhadap target 180 jam dan total absensi.
            </div>

            <Field label="F. Hari Kerja (hari)">
              <Input type="number" value={hariKerja} onChange={(e) => setHariKerja(e.target.value)} />
            </Field>
            <Field label="G. Tunjangan Uang Hadir / hari">
              <RupiahInput value={tunjanganUangHadir} onChange={setTunjanganUangHadir} />
            </Field>

            <Field label="H. Bonus Safety">
              <RupiahInput value={bonusSafety} onChange={setBonusSafety} />
            </Field>
            <Field label="I. Reward Best Operator">
              <RupiahInput value={rewardBestOperator} onChange={setRewardBestOperator} />
            </Field>
            <Field label="J. Pendapatan Lainnya">
              <RupiahInput value={pendapatanLain} onChange={setPendapatanLain} />
            </Field>
          </CardContent>
        </Card>

        {/* Potongan */}
        <Card>
          <CardHeader>
            <CardTitle className="text-destructive">II. Komponen Potongan</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field label="A. BPJS Kesehatan">
              <RupiahInput value={bpjsKesehatan} onChange={setBpjsKesehatan} />
            </Field>
            <Field label="B. BPJS TK / JHT">
              <RupiahInput value={bpjsTK} onChange={setBpjsTK} />
            </Field>
            <Field label="C. Asuransi Pensiun">
              <RupiahInput value={asuransiPensiun} onChange={setAsuransiPensiun} />
            </Field>
            <Field label="D. Potongan Lainnya">
              <RupiahInput value={potonganLain} onChange={setPotonganLain} />
            </Field>
            <div className="sm:col-span-2 space-y-1.5">
              <Label className="text-xs font-medium text-muted-foreground">E. Pajak PPh21 (%)</Label>
              <Input type="number" value={persenPajak} onChange={(e) => setPersenPajak(e.target.value)} />
              <p className="text-xs text-muted-foreground">Input manual estimasi % pajak</p>
            </div>
          </CardContent>
        </Card>

        <div className="flex flex-wrap gap-3">
          <Button size="lg" onClick={handleHitung} className="flex-1 sm:flex-none">
            <Calculator className="mr-2 h-5 w-5" /> Hitung Gaji
          </Button>
          {result && (
            <Button size="lg" variant="outline" onClick={handleExportPDF}>
              <FileDown className="mr-2 h-5 w-5" /> Export PDF
            </Button>
          )}
        </div>

        {result && <SlipGaji result={result} />}
      </main>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

function RupiahInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
        Rp
      </span>
      <Input
        inputMode="numeric"
        className="pl-9 tabular-nums"
        value={value ? Number(value).toLocaleString("id-ID") : ""}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))}
        placeholder="0"
      />
    </div>
  );
}

function Row({ label, value, sub, bold }: { label: string; value: string; sub?: string; bold?: boolean }) {
  return (
    <div className={`flex items-start justify-between py-1.5 ${bold ? "font-bold text-foreground" : ""}`}>
      <div>
        <div className="text-sm">{label}</div>
        {sub && <div className="text-xs text-muted-foreground">{sub}</div>}
      </div>
      <div className="text-sm tabular-nums">{value}</div>
    </div>
  );
}

function SlipGaji({ result }: { result: Result }) {
  return (
    <Card id="slip" className="border-2 border-primary/30 shadow-lg">
      <CardHeader className="bg-primary/5">
        <CardTitle className="text-center">Slip Gaji — Estimasi</CardTitle>
        <div className="grid grid-cols-3 gap-2 text-sm pt-2">
          <div><span className="text-muted-foreground">Nama:</span> <strong>{result.input.nama}</strong></div>
          <div><span className="text-muted-foreground">NIK:</span> <strong>{result.input.nik}</strong></div>
          <div><span className="text-muted-foreground">Status:</span> <strong>{result.input.status}</strong></div>
        </div>
      </CardHeader>
      <CardContent className="pt-6 space-y-5">
        <section>
          <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-primary">Pendapatan</h3>
          <Separator className="mb-2" />
          <Row label="Gaji Pokok" value={formatRupiah(result.input.gajiPokok)} />
          <Row
            label="Overtime"
            sub={`${result.input.jamOT} jam × (${formatRupiah(result.input.gajiPokok)} / 173)`}
            value={formatRupiah(result.overtime)}
          />
          <Row label="HM Operasi" sub={`${result.input.hmOperasi} jam`} value="—" />
          <Row
            label="Insentif Kinerja"
            sub={`Pencapaian HM ${(result.insentif.pencapaian * 100).toFixed(1)}% • Absensi ${result.totalAbsensi}`}
            value={formatRupiah(result.insentif.total)}
          />
          <Row label="Bonus Kehadiran" value={formatRupiah(result.bonusKehadiran)} />
          <Row
            label="Tunjangan Kehadiran"
            sub={`${result.input.hariKerja} hari × ${formatRupiah(result.input.tunjanganUangHadir)}`}
            value={formatRupiah(result.tunjanganKehadiran)}
          />
          <Row label="Bonus Safety" value={formatRupiah(result.input.bonusSafety)} />
          <Row label="Reward Best Operator" value={formatRupiah(result.input.rewardBestOperator)} />
          <Row label="Pendapatan Lainnya" value={formatRupiah(result.input.pendapatanLain)} />
          <Separator className="my-2" />
          <Row label="Total Pendapatan (Gross)" value={formatRupiah(result.pendapatanGross)} bold />
        </section>

        <section>
          <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-destructive">Potongan</h3>
          <Separator className="mb-2" />
          <Row label="BPJS Kesehatan" value={formatRupiah(result.bpjs.kesehatan)} />
          <Row label="BPJS TK / JHT" value={formatRupiah(result.bpjs.tenagaKerja)} />
          <Row label="Asuransi Pensiun" value={formatRupiah(result.bpjs.pensiun)} />
          <Row label="Potongan Lainnya" value={formatRupiah(result.input.potonganLain)} />
          <Row
            label={`Pajak PPh21 (${result.input.persenPajak}%)`}
            sub={`(Gross tahunan − PTKP ${result.input.status}) × ${result.input.persenPajak}% / 12`}
            value={formatRupiah(result.pajak)}
          />
          <Separator className="my-2" />
          <Row label="Total Potongan" value={formatRupiah(result.totalPotongan)} bold />
        </section>

        <div className="rounded-lg bg-primary p-4 text-primary-foreground">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium uppercase tracking-wide">Take Home Pay</span>
            <span className="text-2xl font-bold tabular-nums">{formatRupiah(result.takeHome)}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

            <Field label="H. Bonus Safety">
              <RupiahInput value={bonusSafety} onChange={setBonusSafety} />
            </Field>
            <Field label="I. Reward Best Operator">
              <RupiahInput value={rewardBestOperator} onChange={setRewardBestOperator} />
            </Field>
            <Field label="J. Pendapatan Lainnya">
              <RupiahInput value={pendapatanLain} onChange={setPendapatanLain} />
            </Field>
          </CardContent>
        </Card>

        {/* Potongan */}
        <Card>
          <CardHeader>
            <CardTitle className="text-destructive">II. Komponen Potongan</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field label="A. BPJS Kesehatan">
              <RupiahInput value={bpjsKesehatan} onChange={setBpjsKesehatan} />
            </Field>
            <Field label="B. BPJS TK / JHT">
              <RupiahInput value={bpjsTK} onChange={setBpjsTK} />
            </Field>
            <Field label="C. Asuransi Pensiun">
              <RupiahInput value={asuransiPensiun} onChange={setAsuransiPensiun} />
            </Field>
            <Field label="D. Potongan Lainnya">
              <RupiahInput value={potonganLain} onChange={setPotonganLain} />
            </Field>
            <Field label="E. Pajak PPh21 (%)">
              <Input type="number" value={persenPajak} onChange={(e) => setPersenPajak(e.target.value)} />
            </Field>
          </CardContent>
        </Card>

        <div className="flex flex-wrap gap-3">
          <Button size="lg" onClick={handleHitung} className="flex-1 sm:flex-none">
            <Calculator className="mr-2 h-5 w-5" /> Hitung Gaji
          </Button>
          {result && (
            <Button size="lg" variant="outline" onClick={handleExportPDF}>
              <FileDown className="mr-2 h-5 w-5" /> Export PDF
            </Button>
          )}
        </div>

        {result && <SlipGaji result={result} />}
      </main>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs font-medium text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

function RupiahInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
        Rp
      </span>
      <Input
        inputMode="numeric"
        className="pl-9 tabular-nums"
        value={value ? Number(value).toLocaleString("id-ID") : ""}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))}
        placeholder="0"
      />
    </div>
  );
}

function Row({ label, value, sub, bold }: { label: string; value: string; sub?: string; bold?: boolean }) {
  return (
    <div className={`flex items-start justify-between py-1.5 ${bold ? "font-bold text-foreground" : ""}`}>
      <div>
        <div className="text-sm">{label}</div>
        {sub && <div className="text-xs text-muted-foreground">{sub}</div>}
      </div>
      <div className="text-sm tabular-nums">{value}</div>
    </div>
  );
}

function SlipGaji({ result }: { result: Result }) {
  return (
    <Card id="slip" className="border-2 border-primary/30 shadow-lg">
      <CardHeader className="bg-primary/5">
        <CardTitle className="text-center">Slip Gaji — Estimasi</CardTitle>
        <div className="grid grid-cols-3 gap-2 text-sm pt-2">
          <div><span className="text-muted-foreground">Nama:</span> <strong>{result.input.nama}</strong></div>
          <div><span className="text-muted-foreground">NIK:</span> <strong>{result.input.nik}</strong></div>
          <div><span className="text-muted-foreground">Status:</span> <strong>{result.input.status}</strong></div>
        </div>
      </CardHeader>
      <CardContent className="pt-6 space-y-5">
        <section>
          <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-primary">Pendapatan</h3>
          <Separator className="mb-2" />
          <Row label="Gaji Pokok" value={formatRupiah(result.input.gajiPokok)} />
          <Row
            label="Overtime"
            sub={`${result.input.jamOT} jam × (${formatRupiah(result.input.gajiPokok)} / 173)`}
            value={formatRupiah(result.overtime)}
          />
          <Row label="HM Operasi" sub={`${result.input.hmOperasi} jam`} value="—" />
          <Row
            label="Insentif Kinerja"
            sub={`Pencapaian HM ${(result.insentif.pencapaian * 100).toFixed(1)}% • Absensi ${result.totalAbsensi}`}
            value={formatRupiah(result.insentif.total)}
          />
          <Row label="Bonus Kehadiran" value={formatRupiah(result.bonusKehadiran)} />
          <Row
            label="Tunjangan Kehadiran"
            sub={`${result.input.hariKerja} hari × ${formatRupiah(result.input.tunjanganUangHadir)}`}
            value={formatRupiah(result.tunjanganKehadiran)}
          />
          <Row label="Bonus Safety" value={formatRupiah(result.input.bonusSafety)} />
          <Row label="Reward Best Operator" value={formatRupiah(result.input.rewardBestOperator)} />
          <Row label="Pendapatan Lainnya" value={formatRupiah(result.input.pendapatanLain)} />
          <Separator className="my-2" />
          <Row label="Total Pendapatan (Gross)" value={formatRupiah(result.pendapatanGross)} bold />
        </section>

        <section>
          <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-destructive">Potongan</h3>
          <Separator className="mb-2" />
          <Row label="BPJS Kesehatan" value={formatRupiah(result.bpjs.kesehatan)} />
          <Row label="BPJS TK / JHT" value={formatRupiah(result.bpjs.tenagaKerja)} />
          <Row label="Asuransi Pensiun" value={formatRupiah(result.bpjs.pensiun)} />
          <Row label="Potongan Lainnya" value={formatRupiah(result.input.potonganLain)} />
          <Row
            label={`Pajak PPh21 (${result.input.persenPajak}%)`}
            sub={`(Gross tahunan − PTKP ${result.input.status}) × ${result.input.persenPajak}% / 12`}
            value={formatRupiah(result.pajak)}
          />
          <Separator className="my-2" />
          <Row label="Total Potongan" value={formatRupiah(result.totalPotongan)} bold />
        </section>

        <div className="rounded-lg bg-primary p-4 text-primary-foreground">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium uppercase tracking-wide">Take Home Pay</span>
            <span className="text-2xl font-bold tabular-nums">{formatRupiah(result.takeHome)}</span>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
