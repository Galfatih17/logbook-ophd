import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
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
import {
  HardHat, Calculator, FileDown, Download, Share, Plus, MessageCircle, RotateCcw, History,
  Trash2, SunMedium, MoonStar,
} from "lucide-react";
import { RosterCalendar } from "@/components/RosterCalendar";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
type HistoryItem = { at: number; bulan: string; gross: number; takeHome: number };

function num(v: string): number {
  const n = parseFloat(v.replace(/,/g, "."));
  return isFinite(n) ? n : 0;
}

function buildResult(input: {
  nama: string;
  nik: string;
  site: string;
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

  const bpjs = calcBPJS(input.gajiPokok);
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
  const [potonganLain, setPotonganLain] = useState("");
  const [persenPajak, setPersenPajak] = useState("");
  const [site, setSite] = useState("");
  const [result, setResult] = useState<Result | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [dark, setDark] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const fields = {
    nama, nik, status, gajiPokok, jamOT, hmOperasi, izin, sakit, mangkir, hariKerja,
    tunjanganUangHadir, bonusSafety, rewardBestOperator, pendapatanLain, potonganLain,
    persenPajak, site,
  };
  const setters: Record<string, (v: string) => void> = {
    nama: setNama, nik: setNik, status: (v) => setStatus(v as MaritalStatus), gajiPokok: setGajiPokok,
    jamOT: setJamOT, hmOperasi: setHmOperasi, izin: setIzin, sakit: setSakit, mangkir: setMangkir,
    hariKerja: setHariKerja, tunjanganUangHadir: setTunjanganUangHadir, bonusSafety: setBonusSafety,
    rewardBestOperator: setRewardBestOperator, pendapatanLain: setPendapatanLain,
    potonganLain: setPotonganLain, persenPajak: setPersenPajak, site: setSite,
  };

  useEffect(() => {
    try {
      const p = JSON.parse(localStorage.getItem("gaji-profil") || "{}");
      Object.entries(p).forEach(([k, v]) => setters[k]?.(String(v)));
      setHistory(JSON.parse(localStorage.getItem("gaji-riwayat") || "[]"));
      setDark(localStorage.getItem("gaji-dark") === "1");
    } catch { /* ignore */ }
    setLoaded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (loaded) localStorage.setItem("gaji-profil", JSON.stringify(fields));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, ...Object.values(fields)]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    if (loaded) localStorage.setItem("gaji-dark", dark ? "1" : "0");
  }, [dark, loaded]);

  const saveHistory = (h: HistoryItem[]) => {
    setHistory(h);
    localStorage.setItem("gaji-riwayat", JSON.stringify(h));
  };

  const handleReset = () => {
    if (!confirm("Kosongkan semua kolom?")) return;
    Object.entries(setters).forEach(([k, s]) => s(k === "status" ? "TK/0" : ""));
    setResult(null);
  };

  const bpjsPreview = useMemo(() => calcBPJS(num(gajiPokok)), [gajiPokok]);

  const insentifPreview = useMemo(() => {
    const totalAbsensi = num(izin) + num(sakit) + num(mangkir);
    return calcInsentifKinerja(num(hmOperasi), totalAbsensi);
  }, [hmOperasi, izin, sakit, mangkir]);


  const handleHitung = () => {
    const r = buildResult({
        nama: nama || "-",
        nik: nik || "-",
        site,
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
        potonganLain: num(potonganLain),
        persenPajak: num(persenPajak),
      });
    setResult(r);
    const bulan = new Date().toLocaleDateString("id-ID", { month: "long", year: "numeric" });
    saveHistory(
      [
        { at: Date.now(), bulan, gross: r.pendapatanGross, takeHome: r.takeHome },
        ...history.filter((h) => h.bulan !== bulan),
      ].slice(0, 24),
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
    doc.text("ESTIMASI GAJI OPERATOR HD", 105, 18, { align: "center" });
    doc.setFontSize(10);
    doc.text(
      `${result.input.site ? result.input.site + " • " : ""}Tanggal: ${today}`,
      105,
      25,
      { align: "center" },
    );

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
        ["BPJS JP / Pensiun", formatRupiah(result.bpjs.pensiun)],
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

    doc.save(`Estimasi-Gaji-Operator-HD-${result.input.nama.replace(/\s+/g, "_")}.pdf`);
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-5">
          <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <HardHat className="h-6 w-6" />
          </div>
          <div className="flex-1">
            <h1 className="text-xl font-bold leading-tight text-foreground sm:text-2xl">
              Kalkulator Estimasi Gaji
            </h1>
            <p className="text-xs text-muted-foreground sm:text-sm">Operator HD (Heavy Duty)</p>
          </div>
          <Button variant="ghost" size="icon" aria-label="Mode gelap" onClick={() => setDark(!dark)}>
            {dark ? <SunMedium className="h-5 w-5" /> : <MoonStar className="h-5 w-5" />}
          </Button>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6 space-y-6">
        <RosterCalendar onUseHariKerja={(n) => setHariKerja(String(n))} />

        {/* Identitas */}
        <Card>
          <CardHeader>
            <CardTitle>Data Karyawan</CardTitle>
            <p className="text-xs text-muted-foreground">Data tersimpan otomatis di HP ini.</p>
          </CardHeader>
          <CardContent className="grid gap-4 sm:grid-cols-2">
            <Field label="Nama">
              <Input value={nama} onChange={(e) => setNama(e.target.value)} placeholder="Nama operator" />
            </Field>
            <Field label="NIK">
              <Input value={nik} onChange={(e) => setNik(e.target.value)} placeholder="Nomor induk" />
            </Field>
            <Field label="Site / Perusahaan (opsional)">
              <Input value={site} onChange={(e) => setSite(e.target.value)} placeholder="Nama site" />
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

            <div className="sm:col-span-2">
              <Label className="mb-2 block">E. Insentif Kinerja</Label>
              <div className="rounded-md border bg-primary/5 p-3 text-sm space-y-2">
                {(() => {
                  const totalAbs = num(izin) + num(sakit) + num(mangkir);
                  const hmFactor = insentifPreview.bagianHM / (0.7 * 2_000_000) || 0;
                  const absFactor = insentifPreview.bagianAbsensi / (0.3 * 2_000_000) || 0;
                  return (
                    <>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">
                          Pencapaian HM{" "}
                          <span className="text-foreground">
                            ({num(hmOperasi)} jam • {(insentifPreview.pencapaian * 100).toFixed(1)}%)
                          </span>
                        </span>
                        <span className="tabular-nums font-medium text-foreground">
                          {formatRupiah(insentifPreview.bagianHM)}
                        </span>
                      </div>
                      <div className="text-[11px] text-muted-foreground italic">
                        {hmFactor} × 70% × {formatRupiah(2_000_000)}
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-muted-foreground">
                          Absensi{" "}
                          <span className="text-foreground">({totalAbs} hari)</span>
                        </span>
                        <span className="tabular-nums font-medium text-foreground">
                          {formatRupiah(insentifPreview.bagianAbsensi)}
                        </span>
                      </div>
                      <div className="text-[11px] text-muted-foreground italic">
                        {absFactor} × 30% × {formatRupiah(2_000_000)}
                      </div>
                      <div className="flex items-center justify-between border-t pt-2">
                        <span className="font-medium text-foreground">Total</span>
                        <span className="tabular-nums font-semibold text-primary">
                          {formatRupiah(insentifPreview.total)}
                        </span>
                      </div>
                    </>
                  );
                })()}
              </div>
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
            <div className="sm:col-span-2 rounded-md border bg-muted/40 p-3 text-xs text-muted-foreground">
              BPJS Kesehatan (1%), BPJS TK / JHT (2%), dan BPJS JP (1%) dihitung otomatis dari Gaji
              Pokok sesuai peraturan ketenagakerjaan Indonesia (plafon Kesehatan Rp12.000.000 dan JP
              Rp10.547.400).
            </div>
            <Field label="A. BPJS Kesehatan (1% — otomatis)">
              <ReadOnlyRupiah value={bpjsPreview.kesehatan} />
            </Field>
            <Field label="B. BPJS TK / JHT (2% — otomatis)">
              <ReadOnlyRupiah value={bpjsPreview.tenagaKerja} />
            </Field>
            <Field label="C. BPJS JP / Pensiun (1% — otomatis)">
              <ReadOnlyRupiah value={bpjsPreview.pensiun} />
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
          <Button size="lg" variant="outline" onClick={handleReset}>
            <RotateCcw className="mr-2 h-5 w-5" /> Reset
          </Button>
        </div>

        {result && <SlipGaji result={result} onExportPDF={handleExportPDF} />}

        {history.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History className="h-5 w-5 text-primary" /> Riwayat Estimasi
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {history.map((h, i) => (
                <div key={h.at} className="flex items-center justify-between rounded-md border p-2 text-sm">
                  <div>
                    <div className="font-medium">{h.bulan}</div>
                    <div className="text-xs text-muted-foreground">Gross {formatRupiah(h.gross)}</div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-semibold tabular-nums text-primary">{formatRupiah(h.takeHome)}</span>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Hapus"
                      onClick={() => saveHistory(history.filter((_, j) => j !== i))}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        )}
      </main>
      <InstallPrompt />
    </div>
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
    r.input.site ? `Site: ${r.input.site}` : "",
    `Nama: ${r.input.nama} (${r.input.status})`,
    "",
    "*Pendapatan*",
    `Gaji Pokok: ${f(r.input.gajiPokok)}`,
    `Overtime (${r.input.jamOT} jam): ${f(r.overtime)}`,
    `Insentif Kinerja: ${f(r.insentif.total)}`,
    `Bonus Kehadiran: ${f(r.bonusKehadiran)}`,
    `Tunjangan Kehadiran: ${f(r.tunjanganKehadiran)}`,
    `Bonus Safety: ${f(r.input.bonusSafety)}`,
    `Reward Best Operator: ${f(r.input.rewardBestOperator)}`,
    `Pendapatan Lainnya: ${f(r.input.pendapatanLain)}`,
    `Gross: ${f(r.pendapatanGross)}`,
    "",
    "*Potongan*",
    `Total Potongan: ${f(r.totalPotongan)}`,
    "",
    `*Take Home Pay: ${f(r.takeHome)}*`,
    "_Hanya estimasi_",
  ].filter((l, i, a) => l !== "" || a[i - 1] !== "");
  window.open(`https://wa.me/?text=${encodeURIComponent(lines.join("\n"))}`, "_blank");
}

function SlipGaji({ result, onExportPDF }: { result: Result; onExportPDF?: () => void }) {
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
          <Row label="BPJS JP / Pensiun" value={formatRupiah(result.bpjs.pensiun)} />
          <Row label="Potongan Lainnya" value={formatRupiah(result.input.potonganLain)} />
          <Row
            label={`Pajak PPh21 (${result.input.persenPajak}%)`}
            sub={`(Gross tahunan − PTKP ${result.input.status}) × ${result.input.persenPajak}% / 12`}
            value={formatRupiah(result.pajak)}
          />
          <Separator className="my-2" />
          <Row label="Total Potongan" value={formatRupiah(result.totalPotongan)} bold />
        </section>

        <p className="text-center text-xs text-muted-foreground">
          Perhitungan ini hanya bersifat estimasi, perbedaan biasanya terletak di perhitungan pajak
        </p>

        <div className="rounded-lg bg-primary p-4 text-primary-foreground">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium uppercase tracking-wide">Take Home Pay</span>
            <span className="text-2xl font-bold tabular-nums">{formatRupiah(result.takeHome)}</span>
          </div>
        </div>

        <Button size="lg" variant="outline" onClick={onExportPDF} className="w-full">
          <FileDown className="mr-2 h-5 w-5" /> Export PDF
        </Button>
        <Button size="lg" variant="outline" onClick={() => shareWA(result)} className="w-full">
          <MessageCircle className="mr-2 h-5 w-5" /> Kirim ke WhatsApp
        </Button>

        <Button
          size="lg"
          variant="outline"
          onClick={() => window.dispatchEvent(new CustomEvent("show-install-prompt"))}
          className="w-full"
        >
          <Download className="mr-2 h-5 w-5" /> Download Aplikasi
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          download aplikasi untuk akses lebih cepat
        </p>
      </CardContent>
    </Card>
  );
}