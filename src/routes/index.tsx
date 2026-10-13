import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  HardHat, Calculator, FileDown, Download, Share, Plus, MessageCircle, RotateCcw, History,
  Trash2, SunMedium, MoonStar, ClipboardList, CalendarDays, Wallet, UserRound, RefreshCw,
} from "lucide-react";
import { RosterCalendar, countKerja, countCuti, type Cuti } from "@/components/RosterCalendar";
import { OperationLog, monthKey, summarize, type LogEntry } from "@/components/OperationLog";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import {
  calcBPJS, calcBonusKehadiran, calcInsentifKinerja, calcOvertimeAmount, formatRupiah,
} from "@/lib/salary";
import { getTarifTER, getPajakProgresif, kategoriTER, PTKP_STATUSES, type PtkpStatus } from "@/lib/tax-rates";

export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({
    meta: [
      { title: "Kalkulator Estimasi Gaji Operator HD" },
      { name: "description", content: "Logbook HM harian, kalender roster kru, dan estimasi gaji operator HD dengan PPh 21 TER otomatis." },
      { property: "og:title", content: "Kalkulator Estimasi Gaji Operator HD" },
      { property: "og:description", content: "Logbook HM, roster kru, dan estimasi gaji dengan PPh 21 TER otomatis." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

type Tab = "op" | "kal" | "gaji" | "profil";
type Result = ReturnType<typeof buildResult>;
type HistoryItem = { at: number; bulan: string; gross: number; takeHome: number };

function num(v: string): number {
  const n = parseFloat(String(v).replace(/,/g, "."));
  return isFinite(n) ? n : 0;
}

const PROFILE_KEYS = ["nama", "nik", "site", "kru", "unit", "gajiPokok", "uangHadir", "status", "skemaPajak"] as const;
const MONTHLY_KEYS = [
  "jamOT", "hmOperasi", "izin", "sakit", "mangkir", "hariKerja", "bonusSafety", "rewardBestOperator",
  "pendapatanLain", "tunjKesehatan", "subsidiPajak", "bpjsKes", "bpjsTk", "bpjsJp", "potonganLain",
] as const;
type Key = (typeof PROFILE_KEYS)[number] | (typeof MONTHLY_KEYS)[number];
type Form = Record<Key, string>;

const EMPTY: Form = Object.fromEntries(
  [...PROFILE_KEYS, ...MONTHLY_KEYS].map((k) => [k, k === "status" ? "TK/0" : k === "skemaPajak" ? "TER" : k === "kru" ? "24" : ""]),
) as Form;

function buildResult(f: Form) {
  const gajiPokok = num(f.gajiPokok);
  const jamOT = num(f.jamOT);
  const hm = num(f.hmOperasi);
  const totalAbsensi = num(f.izin) + num(f.sakit) + num(f.mangkir);
  const overtime = calcOvertimeAmount(gajiPokok, jamOT);
  const insentif = calcInsentifKinerja(hm, totalAbsensi);
  const bonusKehadiran = calcBonusKehadiran(totalAbsensi);
  const tunjanganKehadiran = num(f.hariKerja) * num(f.uangHadir);
  const subsidiPajak = num(f.subsidiPajak);
  const tunjKesehatan = num(f.tunjKesehatan);

  const pendapatanTunai =
    gajiPokok + overtime + insentif.total + bonusKehadiran + tunjanganKehadiran +
    num(f.bonusSafety) + num(f.rewardBestOperator) + num(f.pendapatanLain) + subsidiPajak;
  const bruto = pendapatanTunai + tunjKesehatan;

  const auto = calcBPJS(gajiPokok);
  const bpjs = {
    kesehatan: f.bpjsKes ? num(f.bpjsKes) : auto.kesehatan,
    tenagaKerja: f.bpjsTk ? num(f.bpjsTk) : auto.tenagaKerja,
    pensiun: f.bpjsJp ? num(f.bpjsJp) : auto.pensiun,
  };
  const status = f.status as PtkpStatus;
  const terRaw = getTarifTER(status, bruto);
  const prog = getPajakProgresif(status, bruto, bpjs.tenagaKerja, bpjs.pensiun);
  const isProg = f.skemaPajak === "PROG";
  const ter = isProg
    ? { ...terRaw, pajak: prog.pajak, label: "PPh 21 Progresif Ps. 17", sub: `PKP ${formatRupiah(prog.pkp)} = (bruto − JHT − JP) × 12 − PTKP ${formatRupiah(prog.ptkp)}; pajak tahunan ${formatRupiah(prog.tahunan)} / 12` }
    : { ...terRaw, label: `PPh 21 TER Kategori ${terRaw.kategori}`, sub: `${terRaw.tarif}% × bruto ${formatRupiah(bruto)}` };
  const potonganLain = num(f.potonganLain);
  const totalPotongan = bpjs.kesehatan + bpjs.tenagaKerja + bpjs.pensiun + potonganLain + ter.pajak;
  const takeHome = pendapatanTunai - totalPotongan;

  return {
    f, gajiPokok, jamOT, hm, totalAbsensi, overtime, insentif, bonusKehadiran, tunjanganKehadiran,
    subsidiPajak, tunjKesehatan, pendapatanTunai, bruto, bpjs, ter, potonganLain, totalPotongan, takeHome,
  };
}

function Index() {
  const [tab, setTab] = useState<Tab>("op");
  const [form, setForm] = useState<Form>(EMPTY);
  const [logs, setLogsState] = useState<LogEntry[]>([]);
  const [cuti, setCutiState] = useState<Cuti[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [dark, setDark] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [now, setNow] = useState<Date | null>(null);

  const set = (k: Key) => (v: string) => setForm((p) => ({ ...p, [k]: v }));

  useEffect(() => {
    try {
      const p = JSON.parse(localStorage.getItem("gaji-profil") || "{}");
      const legacyKru = localStorage.getItem("roster-kru");
      if (p.tunjanganUangHadir && !p.uangHadir) p.uangHadir = p.tunjanganUangHadir;
      if (legacyKru && !p.kru) p.kru = legacyKru;
      setForm((f) => {
        const n = { ...f };
        (Object.keys(EMPTY) as Key[]).forEach((k) => { if (p[k] != null) n[k] = String(p[k]); });
        if (!PTKP_STATUSES.includes(n.status as PtkpStatus)) n.status = "TK/0";
        return n;
      });
      setLogsState(JSON.parse(localStorage.getItem("op-log") || "[]"));
      setCutiState(JSON.parse(localStorage.getItem("cuti-list") || "[]"));
      setHistory(JSON.parse(localStorage.getItem("gaji-riwayat") || "[]"));
      setDark(localStorage.getItem("gaji-dark") === "1");
    } catch { /* ignore */ }
    setNow(new Date());
    setLoaded(true);
  }, []);

  useEffect(() => {
    if (loaded) localStorage.setItem("gaji-profil", JSON.stringify(form));
  }, [form, loaded]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    if (loaded) localStorage.setItem("gaji-dark", dark ? "1" : "0");
  }, [dark, loaded]);

  const setLogs = (l: LogEntry[]) => { setLogsState(l); localStorage.setItem("op-log", JSON.stringify(l)); };
  const setCuti = (c: Cuti[]) => { setCutiState(c); localStorage.setItem("cuti-list", JSON.stringify(c)); };
  const saveHistory = (h: HistoryItem[]) => { setHistory(h); localStorage.setItem("gaji-riwayat", JSON.stringify(h)); };

  const kru = Number(form.kru) || 24;
  const logSum = useMemo(() => summarize(logs, now ? monthKey(now) : ""), [logs, now]);
  const rosterKerja = now ? countKerja(kru, now.getFullYear(), now.getMonth()) : 0;
  const rosterCuti = now ? countCuti(kru, cuti, now.getFullYear(), now.getMonth()) : 0;

  const preview = useMemo(() => buildResult(form), [form]);
  const autoBpjs = calcBPJS(num(form.gajiPokok));

  const resetBulanan = () => {
    if (!confirm("Kosongkan data bulanan? Profil tetap aman.")) return;
    setForm((p) => ({ ...p, ...Object.fromEntries(MONTHLY_KEYS.map((k) => [k, ""])) }));
    setResult(null);
  };

  const handleHitung = () => {
    const r = buildResult(form);
    setResult(r);
    const bulan = new Date().toLocaleDateString("id-ID", { month: "long", year: "numeric" });
    saveHistory([{ at: Date.now(), bulan, gross: r.bruto, takeHome: r.takeHome }, ...history.filter((h) => h.bulan !== bulan)].slice(0, 24));
    setTimeout(() => document.getElementById("slip")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  const handleExportPDF = () => {
    if (!result) return;
    const r = result;
    const doc = new jsPDF();
    const today = new Date().toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" });
    doc.setFontSize(16);
    doc.text("ESTIMASI GAJI OPERATOR HD", 105, 18, { align: "center" });
    doc.setFontSize(10);
    doc.text(`${r.f.site ? r.f.site + " • " : ""}Tanggal: ${today}`, 105, 25, { align: "center" });
    doc.setFontSize(11);
    doc.text(`Nama   : ${r.f.nama || "-"}`, 14, 36);
    doc.text(`NIK    : ${r.f.nik || "-"}`, 14, 42);
    doc.text(`Status : ${r.f.status} • Kru ${r.f.kru}${r.f.unit ? " • " + r.f.unit : ""}`, 14, 48);

    const f = formatRupiah;
    autoTable(doc, {
      startY: 54,
      head: [["PENDAPATAN", "Jumlah"]],
      body: [
        ["Gaji Pokok", f(r.gajiPokok)],
        [`Overtime (${r.jamOT} jam)`, f(r.overtime)],
        [`Insentif Kinerja (HM ${r.hm} • ${(r.insentif.pencapaian * 100).toFixed(1)}%)`, f(r.insentif.total)],
        ["Bonus Kehadiran", f(r.bonusKehadiran)],
        [`Tunjangan Kehadiran (${r.f.hariKerja || 0} hari × ${f(num(r.f.uangHadir))})`, f(r.tunjanganKehadiran)],
        ["Bonus Safety", f(num(r.f.bonusSafety))],
        ["Reward Best Operator", f(num(r.f.rewardBestOperator))],
        ["Pendapatan Lainnya", f(num(r.f.pendapatanLain))],
        ["Subsidi Pajak Natura (Tunai)", f(r.subsidiPajak)],
        [{ content: "Total Pendapatan Tunai", styles: { fontStyle: "bold" } }, { content: f(r.pendapatanTunai), styles: { fontStyle: "bold" } }],
        ["Tunjangan Kesehatan (Non-Tunai)", f(r.tunjKesehatan)],
        [{ content: "Penghasilan Bruto (Objek Pajak)", styles: { fontStyle: "bold" } }, { content: f(r.bruto), styles: { fontStyle: "bold" } }],
      ],
      theme: "striped",
      headStyles: { fillColor: [180, 90, 30] },
    });
    autoTable(doc, {
      head: [["POTONGAN", "Jumlah"]],
      body: [
        ["BPJS Kesehatan", f(r.bpjs.kesehatan)],
        ["BPJS TK / JHT", f(r.bpjs.tenagaKerja)],
        ["BPJS JP / Pensiun", f(r.bpjs.pensiun)],
        ["Potongan Lainnya", f(r.potonganLain)],
        [`${r.ter.label}`, f(r.ter.pajak)],
        [{ content: "Total Potongan", styles: { fontStyle: "bold" } }, { content: f(r.totalPotongan), styles: { fontStyle: "bold" } }],
      ],
      theme: "striped",
      headStyles: { fillColor: [120, 30, 30] },
    });
    autoTable(doc, {
      body: [[
        { content: "TAKE HOME PAY", styles: { fontStyle: "bold", fontSize: 13 } },
        { content: f(r.takeHome), styles: { fontStyle: "bold", fontSize: 13, halign: "right" } },
      ]],
      theme: "grid",
    });
    doc.save(`Estimasi-Gaji-Operator-HD-${(r.f.nama || "operator").replace(/\s+/g, "_")}.pdf`);
  };

  const tabs: { id: Tab; label: string; icon: typeof HardHat }[] = [
    { id: "op", label: "Operation", icon: ClipboardList },
    { id: "kal", label: "Kalender", icon: CalendarDays },
    { id: "gaji", label: "Estimasi", icon: Wallet },
    { id: "profil", label: "Profil", icon: UserRound },
  ];

  const ins = preview.insentif;

  return (
    <div className="min-h-screen bg-background pb-24">
      <header className="sticky top-0 z-20 border-b bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <HardHat className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <h1 className="text-lg font-bold leading-tight text-foreground">Estimasi Gaji Operator HD</h1>
            <p className="text-xs text-muted-foreground">
              {form.nama ? `${form.nama} • ` : ""}Kru {kru}
            </p>
          </div>
          <Button variant="ghost" size="icon" aria-label="Mode gelap" onClick={() => setDark(!dark)}>
            {dark ? <SunMedium className="h-5 w-5" /> : <MoonStar className="h-5 w-5" />}
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 py-6">
        {tab === "op" && <OperationLog logs={logs} setLogs={setLogs} kru={kru} defaultUnit={form.unit} />}

        {tab === "kal" && <RosterCalendar kru={kru} setKru={(k) => set("kru")(String(k))} cuti={cuti} setCuti={setCuti} />}

        {tab === "profil" && (
          <Card>
            <CardHeader>
              <CardTitle>Profil Operator</CardTitle>
              <p className="text-xs text-muted-foreground">Tersimpan otomatis di HP ini.</p>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Field label="Nama"><Input value={form.nama} onChange={(e) => set("nama")(e.target.value)} placeholder="Nama operator" /></Field>
              <Field label="NIK / NIP"><Input value={form.nik} onChange={(e) => set("nik")(e.target.value)} /></Field>
              <Field label="Site / Perusahaan"><Input value={form.site} onChange={(e) => set("site")(e.target.value)} /></Field>
              <Field label="Unit Utama"><Input value={form.unit} onChange={(e) => set("unit")(e.target.value)} placeholder="misal HD-105" /></Field>
              <Field label="Kru Roster">
                <Select value={String(kru)} onValueChange={set("kru")}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {Array.from({ length: 28 }, (_, i) => i + 1).map((k) => <SelectItem key={k} value={String(k)}>Kru {k}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Status PTKP">
                <Select value={form.status} onValueChange={set("status")}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PTKP_STATUSES.map((s) => <SelectItem key={s} value={s}>{s} — TER Kategori {kategoriTER(s)}</SelectItem>)}
                  </SelectContent>
                </Select>
              </Field>
              <Field label="Gaji Pokok"><RupiahInput value={form.gajiPokok} onChange={set("gajiPokok")} /></Field>
              <Field label="Tunjangan Uang Hadir / hari"><RupiahInput value={form.uangHadir} onChange={set("uangHadir")} /></Field>
            </CardContent>
          </Card>
        )}

        {tab === "gaji" && (
          <>
            <Card>
              <CardHeader>
                <CardTitle className="text-primary">I. Pendapatan</CardTitle>
                <p className="text-xs text-muted-foreground">
                  Gaji pokok {formatRupiah(num(form.gajiPokok))} • Uang hadir {formatRupiah(num(form.uangHadir))}/hari (dari Profil)
                </p>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <Field label="A. Hari Kerja (hari)">
                  <Input type="number" value={form.hariKerja} onChange={(e) => set("hariKerja")(e.target.value)} />
                  <Capsule label={`Roster bulan ini: ${rosterKerja} hari${rosterCuti ? ` (incl. ${rosterCuti} cuti)` : ""}`} active={form.hariKerja === String(rosterKerja)} onClick={() => set("hariKerja")(String(rosterKerja))} />
                </Field>
                <Field label="B. Overtime sebulan (jam)">
                  <Input type="number" value={form.jamOT} onChange={(e) => set("jamOT")(e.target.value)} />
                  <Capsule label={`Akumulasi logbook: ${logSum.ot} jam`} active={form.jamOT !== "" && num(form.jamOT) === logSum.ot} onClick={() => set("jamOT")(String(logSum.ot))} />
                </Field>
                <Field label="C. HM Operasi sebulan (target 180)">
                  <Input type="number" value={form.hmOperasi} onChange={(e) => set("hmOperasi")(e.target.value)} />
                  <Capsule label={`Akumulasi logbook: ${logSum.hm} HM`} active={form.hmOperasi !== "" && num(form.hmOperasi) === logSum.hm} onClick={() => set("hmOperasi")(String(logSum.hm))} />
                </Field>
                <div className="sm:col-span-2">
                  <Label className="mb-2 block">D. Absensi (hari)</Label>
                  <div className="grid grid-cols-3 gap-3">
                    <Field label="Izin"><Input type="number" value={form.izin} onChange={(e) => set("izin")(e.target.value)} /></Field>
                    <Field label="Sakit"><Input type="number" value={form.sakit} onChange={(e) => set("sakit")(e.target.value)} /></Field>
                    <Field label="Mangkir"><Input type="number" value={form.mangkir} onChange={(e) => set("mangkir")(e.target.value)} /></Field>
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <Label className="mb-2 block">E. Insentif Kinerja</Label>
                  <div className="space-y-2 rounded-md border bg-primary/5 p-3 text-sm">
                    <div className="flex justify-between"><span className="text-muted-foreground">Pencapaian HM ({preview.hm} jam • {(ins.pencapaian * 100).toFixed(1)}%)</span><span className="font-medium tabular-nums">{formatRupiah(ins.bagianHM)}</span></div>
                    <div className="text-[11px] italic text-muted-foreground">{Math.round(ins.factor * 1000) / 1000} × 70% × {formatRupiah(2_000_000)}</div>
                    <div className="flex justify-between"><span className="text-muted-foreground">Absensi ({preview.totalAbsensi} hari)</span><span className="font-medium tabular-nums">{formatRupiah(ins.bagianAbsensi)}</span></div>
                    <div className="text-[11px] italic text-muted-foreground">{ins.absFactor} × 30% × {formatRupiah(2_000_000)}</div>
                    <div className="flex justify-between border-t pt-2"><span className="font-medium">Total</span><span className="font-semibold tabular-nums text-primary">{formatRupiah(ins.total)}</span></div>
                  </div>
                </div>
                <Field label="F. Bonus Safety"><RupiahInput value={form.bonusSafety} onChange={set("bonusSafety")} /></Field>
                <Field label="G. Reward Best Operator"><RupiahInput value={form.rewardBestOperator} onChange={set("rewardBestOperator")} /></Field>
                <Field label="H. Pendapatan Lainnya"><RupiahInput value={form.pendapatanLain} onChange={set("pendapatanLain")} /></Field>
                <Field label="I. Subsidi Pajak Natura (tunai)"><RupiahInput value={form.subsidiPajak} onChange={set("subsidiPajak")} /></Field>
                <Field label="J. Tunjangan Kesehatan (non-tunai, objek pajak)"><RupiahInput value={form.tunjKesehatan} onChange={set("tunjKesehatan")} /></Field>
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-destructive">II. Potongan</CardTitle></CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <p className="sm:col-span-2 text-xs text-muted-foreground">BPJS terisi otomatis dari gaji pokok. Ketik angka jika berbeda dengan slip resmi.</p>
                <Field label="A. BPJS Kesehatan (1%)"><RupiahInput value={form.bpjsKes} onChange={set("bpjsKes")} placeholder={Math.round(autoBpjs.kesehatan).toLocaleString("id-ID")} /></Field>
                <Field label="B. BPJS TK / JHT (2%)"><RupiahInput value={form.bpjsTk} onChange={set("bpjsTk")} placeholder={Math.round(autoBpjs.tenagaKerja).toLocaleString("id-ID")} /></Field>
                <Field label="C. BPJS JP / Pensiun (1%)"><RupiahInput value={form.bpjsJp} onChange={set("bpjsJp")} placeholder={Math.round(autoBpjs.pensiun).toLocaleString("id-ID")} /></Field>
                <Field label="D. Potongan Lainnya"><RupiahInput value={form.potonganLain} onChange={set("potonganLain")} /></Field>
                <div className="sm:col-span-2 space-y-1.5">
                  <Label className="text-xs font-medium text-muted-foreground">E. PPh 21 (otomatis)</Label>
                  <div className="flex gap-2">
                    {([["TER", "TER 2024"], ["PROG", "Progresif Ps. 17"]] as const).map(([v, l]) => (
                      <Capsule key={v} label={l} active={(form.skemaPajak || "TER") === v} onClick={() => set("skemaPajak")(v)} />
                    ))}
                  </div>
                  <div className="flex items-center justify-between rounded-md border bg-muted/40 p-3 text-sm">
                    <Badge variant="secondary">{form.status} • {form.skemaPajak === "PROG" ? "Progresif" : `Kategori ${preview.ter.kategori} • ${preview.ter.tarif}%`}</Badge>
                    <span className="font-semibold tabular-nums">{formatRupiah(preview.ter.pajak)}</span>
                  </div>
                  <p className="text-[11px] italic text-muted-foreground">{preview.ter.sub}</p>
                </div>
              </CardContent>
            </Card>

            <div className="flex gap-3">
              <Button size="lg" onClick={handleHitung} className="flex-1"><Calculator className="mr-2 h-5 w-5" /> Hitung Gaji</Button>
              <Button size="lg" variant="outline" onClick={resetBulanan}><RotateCcw className="mr-2 h-5 w-5" /> Reset Bulanan</Button>
            </div>

            {result && <SlipGaji result={result} onExportPDF={handleExportPDF} />}

            {history.length > 0 && (
              <Card>
                <CardHeader><CardTitle className="flex items-center gap-2"><History className="h-5 w-5 text-primary" /> Riwayat Estimasi</CardTitle></CardHeader>
                <CardContent className="space-y-2">
                  {history.map((h, i) => (
                    <div key={h.at} className="flex items-center justify-between rounded-md border p-2 text-sm">
                      <div><div className="font-medium">{h.bulan}</div><div className="text-xs text-muted-foreground">Bruto {formatRupiah(h.gross)}</div></div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold tabular-nums text-primary">{formatRupiah(h.takeHome)}</span>
                        <Button size="icon" variant="ghost" aria-label="Hapus" onClick={() => saveHistory(history.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>
            )}
          </>
        )}
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-30 border-t bg-card/95 backdrop-blur">
        <div className="mx-auto grid max-w-3xl grid-cols-4">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => { setTab(t.id); window.scrollTo({ top: 0 }); }}
              className={`flex flex-col items-center gap-1 py-2.5 text-xs font-medium ${tab === t.id ? "text-primary" : "text-muted-foreground"}`}
            >
              <t.icon className="h-5 w-5" />
              {t.label}
            </button>
          ))}
        </div>
      </nav>
      <InstallPrompt />
    </div>
  );
}

function Capsule({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium ${active ? "border-primary bg-primary text-primary-foreground" : "border-primary/40 bg-primary/10 text-primary"}`}
    >
      <RefreshCw className="h-3 w-3" /> {active ? "✓ " : ""}{label}
    </button>
  );
}

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function InstallPrompt() {
  const [open, setOpen] = useState(false);
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIOS, setIsIOS] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    const ua = window.navigator.userAgent;
    const ios = /iPad|iPhone|iPod/.test(ua);
    setIsIOS(ios);

    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onPrompt);

    // Tombol "Download Aplikasi" — selalu tampilkan dialog saat ditekan
    const onShow = () => {
      const standaloneNow =
        window.matchMedia("(display-mode: standalone)").matches ||
        (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
      if (standaloneNow) return;
      setOpen(true);
    };
    window.addEventListener("show-install-prompt", onShow);

    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("show-install-prompt", onShow);
    };
  }, []);

  const handleInstall = async () => {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice;
    setDeferred(null);
    setOpen(false);
  };

  const handleDismiss = () => {
    localStorage.setItem("pwa-install-dismissed", "1");
    setOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={(o) => (!o ? handleDismiss() : setOpen(o))}>
      <DialogContent>
        <DialogHeader>
          <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
            <Download className="h-6 w-6" />
          </div>
          <DialogTitle className="text-center">Instal Aplikasi</DialogTitle>
          <DialogDescription className="text-center">
            Pasang Kalkulator Estimasi Gaji Operator HD ke layar utama untuk akses cepat seperti
            aplikasi biasa.
          </DialogDescription>
        </DialogHeader>

        {!deferred && (
          <div className="space-y-2 rounded-md border bg-muted/40 p-3 text-sm">
            {isIOS ? (
              <>
                <p className="font-medium">Cara instal di iPhone / iPad:</p>
                <ol className="ml-4 list-decimal space-y-1 text-muted-foreground">
                  <li className="flex items-center gap-1">
                    Ketuk tombol Bagikan <Share className="inline h-4 w-4" /> di Safari
                  </li>
                  <li className="flex items-center gap-1">
                    Pilih "Add to Home Screen" <Plus className="inline h-4 w-4" />
                  </li>
                  <li>Ketuk "Add" untuk memasang aplikasi</li>
                </ol>
              </>
            ) : (
              <>
                <p className="font-medium">Cara instal aplikasi:</p>
                <ol className="ml-4 list-decimal space-y-1 text-muted-foreground">
                  <li>Buka menu browser (⋮) di kanan atas</li>
                  <li>Pilih "Install app" atau "Add to Home screen"</li>
                  <li>Ketuk "Install" untuk memasang aplikasi</li>
                </ol>
                <p className="text-xs text-muted-foreground">
                  Tip: buka link ini langsung di Chrome (bukan dalam aplikasi lain) agar tombol
                  instal otomatis muncul.
                </p>
              </>
            )}
          </div>
        )}

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={handleDismiss}>
            Nanti saja
          </Button>
          {deferred && (
            <Button onClick={handleInstall}>
              <Download className="mr-2 h-4 w-4" /> Instal Sekarang
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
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

function RupiahInput({ value, onChange, placeholder = "0" }: { value: string; onChange: (v: string) => void; placeholder?: string }) {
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
        placeholder={placeholder}
      />
    </div>
  );
}

function ReadOnlyRupiah({ value }: { value: number }) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
        Rp
      </span>
      <Input
        readOnly
        tabIndex={-1}
        className="pl-9 tabular-nums bg-muted/40 cursor-default"
        value={Math.round(value).toLocaleString("id-ID")}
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

function shareWA(r: Result) {
  const f = formatRupiah;
  const lines = [
    "*ESTIMASI GAJI OPERATOR HD*",
    r.f.site ? `Site: ${r.f.site}` : "",
    `Nama: ${r.f.nama || "-"} (${r.f.status}) • Kru ${r.f.kru}`,
    "",
    `Pendapatan Tunai: ${f(r.pendapatanTunai)}`,
    `Bruto (objek pajak): ${f(r.bruto)}`,
    `${r.ter.label}: ${f(r.ter.pajak)}`,
    `Total Potongan: ${f(r.totalPotongan)}`,
    "",
    `*Take Home Pay: ${f(r.takeHome)}*`,
    "_Hanya estimasi_",
  ];
  window.open(`https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`, "_blank");
}

function SlipGaji({ result: r, onExportPDF }: { result: Result; onExportPDF?: () => void }) {
  const f = formatRupiah;
  return (
    <Card id="slip" className="border-2 border-primary/30 shadow-lg">
      <CardHeader className="bg-primary/5">
        <CardTitle className="text-center">Estimasi Gaji Operator HD</CardTitle>
        <div className="grid grid-cols-2 gap-1 pt-2 text-sm">
          <div><span className="text-muted-foreground">Nama:</span> <strong>{r.f.nama || "-"}</strong></div>
          <div><span className="text-muted-foreground">NIK:</span> <strong>{r.f.nik || "-"}</strong></div>
          <div><span className="text-muted-foreground">Status:</span> <strong>{r.f.status}</strong></div>
          <div><span className="text-muted-foreground">Kru:</span> <strong>{r.f.kru}</strong></div>
        </div>
      </CardHeader>
      <CardContent className="space-y-5 pt-6">
        <section>
          <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-primary">Pendapatan</h3>
          <Separator className="mb-2" />
          <Row label="Gaji Pokok" value={f(r.gajiPokok)} />
          <Row label="Overtime" sub={`${r.jamOT} jam × (${f(r.gajiPokok)} / 173)`} value={f(r.overtime)} />
          <Row label="Insentif Kinerja" sub={`HM ${r.hm} (${(r.insentif.pencapaian * 100).toFixed(1)}%) • Absensi ${r.totalAbsensi}`} value={f(r.insentif.total)} />
          <Row label="Bonus Kehadiran" value={f(r.bonusKehadiran)} />
          <Row label="Tunjangan Kehadiran" sub={`${r.f.hariKerja || 0} hari × ${f(num(r.f.uangHadir))}`} value={f(r.tunjanganKehadiran)} />
          <Row label="Bonus Safety" value={f(num(r.f.bonusSafety))} />
          <Row label="Reward Best Operator" value={f(num(r.f.rewardBestOperator))} />
          <Row label="Pendapatan Lainnya" value={f(num(r.f.pendapatanLain))} />
          <Row label="Subsidi Pajak Natura (tunai)" value={f(r.subsidiPajak)} />
          <Separator className="my-2" />
          <Row label="Total Pendapatan Tunai" value={f(r.pendapatanTunai)} bold />
          <Row label="Tunjangan Kesehatan (non-tunai)" value={f(r.tunjKesehatan)} />
          <Row label="Penghasilan Bruto (objek pajak)" value={f(r.bruto)} bold />
        </section>
        <section>
          <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-destructive">Potongan</h3>
          <Separator className="mb-2" />
          <Row label="BPJS Kesehatan" value={f(r.bpjs.kesehatan)} />
          <Row label="BPJS TK / JHT" value={f(r.bpjs.tenagaKerja)} />
          <Row label="BPJS JP / Pensiun" value={f(r.bpjs.pensiun)} />
          <Row label="Potongan Lainnya" value={f(r.potonganLain)} />
          <Row label={r.ter.label} sub={r.ter.sub} value={f(r.ter.pajak)} />
          <Separator className="my-2" />
          <Row label="Total Potongan" value={f(r.totalPotongan)} bold />
        </section>
        <p className="text-center text-xs text-muted-foreground">
          Perhitungan ini hanya bersifat estimasi, perbedaan biasanya terletak di perhitungan pajak
        </p>
        <div className="rounded-lg bg-primary p-4 text-primary-foreground">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium uppercase tracking-wide">Take Home Pay</span>
            <span className="text-2xl font-bold tabular-nums">{f(r.takeHome)}</span>
          </div>
        </div>
        <Button size="lg" variant="outline" onClick={onExportPDF} className="w-full"><FileDown className="mr-2 h-5 w-5" /> Export PDF</Button>
        <Button size="lg" variant="outline" onClick={() => shareWA(r)} className="w-full"><MessageCircle className="mr-2 h-5 w-5" /> Kirim ke WhatsApp</Button>
        <Button size="lg" variant="outline" onClick={() => window.dispatchEvent(new CustomEvent("show-install-prompt"))} className="w-full"><Download className="mr-2 h-5 w-5" /> Download Aplikasi</Button>
        <p className="text-center text-xs text-muted-foreground">download aplikasi untuk akses lebih cepat</p>
      </CardContent>
    </Card>
  );
}
