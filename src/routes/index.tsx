import { createFileRoute } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  HardHat,
  Calculator,
  FileDown,
  RotateCcw,
  History,
  Trash2,
  ClipboardList,
  CalendarDays,
  Wallet,
  UserRound,
  RefreshCw,
} from "lucide-react";
import { RosterCalendar, type Cuti } from "@/components/RosterCalendar";
import {
  OperationLog,
  type LogEntry,
  type OperationLogEditRequest,
} from "@/components/OperationLog";
import { formatRupiah } from "@/lib/salary";
import { kategoriTER, PTKP_STATUSES } from "@/lib/tax-rates";
import { downloadPayrollEstimatePdf } from "@/lib/payroll-pdf";
import { updateServiceWorker } from "@/lib/register-sw";
import {
  buildPayrollResult,
  EMPTY_FORM as EMPTY,
  MONTHLY_KEYS,
  migratePayrollForm,
  parsePayrollNumber,
  type PayrollForm,
  type PayrollKey,
} from "@/lib/payroll-estimate";

export const Route = createFileRoute("/")({
  component: Index,
  head: () => ({
    meta: [
      { title: "Logbook op hd" },
      {
        name: "description",
        content:
          "Logbook op hd untuk mencatat HM dan overtime harian, melihat roster kru, serta menghitung estimasi gaji operator HD.",
      },
      { property: "og:title", content: "Logbook op hd" },
      {
        property: "og:description",
        content:
          "Logbook op hd untuk mencatat HM dan overtime harian, melihat roster kru, serta menghitung estimasi gaji operator HD.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: "Logbook op hd" },
    ],
  }),
});

type Tab = "op" | "kal" | "gaji" | "profil";
type NavTab = { id: Tab; label: string; icon: typeof HardHat };
type Result = ReturnType<typeof buildPayrollResult>;
type HistoryItem = { at: number; bulan: string; gross: number; takeHome: number };
type Form = PayrollForm;
type Key = PayrollKey;

function num(v: string): number {
  return parsePayrollNumber(v);
}

function readStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function Index() {
  const [tab, setTab] = useState<Tab>("op");
  const [form, setForm] = useState<Form>(EMPTY);
  const [logs, setLogsState] = useState<LogEntry[]>([]);
  const [operationEditRequest, setOperationEditRequest] = useState<OperationLogEditRequest | null>(
    null,
  );
  const [cuti, setCutiState] = useState<Cuti[]>([]);
  const [result, setResult] = useState<Result | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [pullDistance, setPullDistance] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const pullStartY = useRef<number | null>(null);

  const set = (k: Key) => (v: string) => setForm((p) => ({ ...p, [k]: v }));
  const openOperationEditor = useCallback((date: string, logId: number | null) => {
    setOperationEditRequest({ token: Date.now(), date, logId });
    setTab("op");
  }, []);
  const clearOperationEditRequest = useCallback(() => setOperationEditRequest(null), []);

  const loadStoredData = useCallback(() => {
    const saved = readStoredJson<unknown>("gaji-profil", {});
    const p =
      saved && typeof saved === "object" && !Array.isArray(saved)
        ? { ...(saved as Record<string, unknown>) }
        : {};
    const legacyKru = localStorage.getItem("roster-kru");
    if (p.tunjanganUangHadir && !p.uangHadir) p.uangHadir = p.tunjanganUangHadir;
    if (legacyKru && !p.kru) p.kru = legacyKru;
    setForm(migratePayrollForm(p));

    const logs = readStoredJson<unknown>("op-log", []);
    const cuti = readStoredJson<unknown>("cuti-list", []);
    const historyItems = readStoredJson<unknown>("gaji-riwayat", []);
    setLogsState(Array.isArray(logs) ? (logs as LogEntry[]) : []);
    setCutiState(Array.isArray(cuti) ? (cuti as Cuti[]) : []);
    setHistory(Array.isArray(historyItems) ? (historyItems as HistoryItem[]) : []);
  }, []);

  const handlePullStart = (event: React.TouchEvent<HTMLElement>) => {
    if (event.currentTarget.scrollTop > 0) return;
    pullStartY.current = event.touches[0]?.clientY ?? null;
  };
  const handlePullMove = (event: React.TouchEvent<HTMLElement>) => {
    if (pullStartY.current === null || event.currentTarget.scrollTop > 0) return;
    const distance = (event.touches[0]?.clientY ?? pullStartY.current) - pullStartY.current;
    if (distance > 0) setPullDistance(Math.min(distance * 0.45, 84));
  };
  const handlePullEnd = async () => {
    if (pullDistance >= 56 && !refreshing) {
      setRefreshing(true);
      loadStoredData();
      await updateServiceWorker();
      window.setTimeout(() => setRefreshing(false), 500);
    }
    pullStartY.current = null;
    setPullDistance(0);
  };
  useEffect(() => {
    loadStoredData();
    setLoaded(true);
  }, [loadStoredData]);

  useEffect(() => {
    const refreshWhenVisible = () => {
      if (document.visibilityState === "visible") loadStoredData();
    };
    document.addEventListener("visibilitychange", refreshWhenVisible);
    window.addEventListener("pageshow", refreshWhenVisible);
    return () => {
      document.removeEventListener("visibilitychange", refreshWhenVisible);
      window.removeEventListener("pageshow", refreshWhenVisible);
    };
  }, [loadStoredData]);

  useEffect(() => {
    if (loaded) localStorage.setItem("gaji-profil", JSON.stringify(form));
  }, [form, loaded]);

  const setLogs = (l: LogEntry[]) => {
    setLogsState(l);
    localStorage.setItem("op-log", JSON.stringify(l));
  };
  const setCuti = (c: Cuti[]) => {
    setCutiState(c);
    localStorage.setItem("cuti-list", JSON.stringify(c));
  };
  const saveHistory = (h: HistoryItem[]) => {
    setHistory(h);
    localStorage.setItem("gaji-riwayat", JSON.stringify(h));
  };

  const kru = Number(form.kru) || 24;
  const preview = useMemo(() => buildPayrollResult(form), [form]);
  const autoBpjs = {
    kesehatan: Math.round(num(form.gajiPokok) * 0.01),
    tenagaKerja: Math.round(num(form.gajiPokok) * 0.02),
    pensiun: Math.round(num(form.gajiPokok) * 0.01),
  };

  const resetBulanan = () => {
    if (!confirm("Kosongkan data bulanan? Profil tetap aman.")) return;
    setForm((p) => ({ ...p, ...Object.fromEntries(MONTHLY_KEYS.map((k) => [k, ""])) }));
    setResult(null);
  };

  const handleHitung = () => {
    const r = buildPayrollResult(form);
    setResult(r);
    const bulan = new Date().toLocaleDateString("id-ID", { month: "long", year: "numeric" });
    saveHistory(
      [
        { at: Date.now(), bulan, gross: r.bruto, takeHome: r.takeHome },
        ...history.filter((h) => h.bulan !== bulan),
      ].slice(0, 24),
    );
    setTimeout(
      () => document.getElementById("slip")?.scrollIntoView({ behavior: "smooth", block: "start" }),
      50,
    );
  };

  const handleExportPDF = () => {
    if (!result) return;
    downloadPayrollEstimatePdf(result);
  };

  const tabs: NavTab[] = [
    { id: "op", label: "Operation", icon: ClipboardList },
    { id: "kal", label: "Kalender", icon: CalendarDays },
    { id: "gaji", label: "Estimasi", icon: Wallet },
    { id: "profil", label: "Profil", icon: UserRound },
  ];

  if (!loaded) {
    return (
      <div className="app-shell bg-background text-foreground">
        <div className="mx-auto flex min-h-full max-w-3xl items-center justify-center px-4 py-12">
          <span className="text-sm text-muted-foreground">Memuat data…</span>
        </div>
      </div>
    );
  }

  return (
    <div className="app-shell bg-background">
      <header className="fixed inset-x-0 top-0 z-40 border-b bg-card/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <HardHat className="h-5 w-5" />
          </div>
          <div className="flex-1">
            <h1 className="text-lg font-bold leading-tight text-foreground">Logbook Operator HD</h1>
            <p className="text-xs text-muted-foreground">
              {form.nama ? `${form.nama} • ` : ""}Kru {kru}
            </p>
          </div>
        </div>
      </header>

      <main
        className="app-scroll h-full space-y-6 px-4 pb-28 pt-24"
        onTouchStart={handlePullStart}
        onTouchMove={handlePullMove}
        onTouchEnd={handlePullEnd}
        onTouchCancel={handlePullEnd}
      >
        <div
          className="flex items-center justify-center overflow-hidden text-xs text-muted-foreground transition-[height] duration-150"
          style={{ height: pullDistance }}
          aria-live="polite"
        >
          <RefreshCw className={`mr-2 h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
          {refreshing
            ? "Menyegarkan data…"
            : pullDistance >= 56
              ? "Lepaskan untuk refresh"
              : "Tarik untuk refresh"}
        </div>
        <div className="mx-auto max-w-3xl space-y-6">
          {tab === "op" && (
            <OperationLog
              logs={logs}
              setLogs={setLogs}
              kru={kru}
              defaultUnit={form.unit}
              operator={{ nama: form.nama, nik: form.nik, site: form.site, kru }}
              editRequest={operationEditRequest}
              onEditRequestHandled={clearOperationEditRequest}
            />
          )}

          {tab === "kal" && (
            <RosterCalendar
              kru={kru}
              setKru={(k) => set("kru")(String(k))}
              cuti={cuti}
              setCuti={setCuti}
              logs={logs}
              onEditOperation={openOperationEditor}
            />
          )}

          {tab === "profil" && (
            <Card>
              <CardHeader>
                <CardTitle>Profil Operator</CardTitle>
                <p className="text-xs text-muted-foreground">Tersimpan otomatis di HP ini.</p>
              </CardHeader>
              <CardContent className="grid gap-4 sm:grid-cols-2">
                <Field label="Nama">
                  <Input
                    value={form.nama}
                    onChange={(e) => set("nama")(e.target.value)}
                    placeholder="Nama operator"
                  />
                </Field>
                <Field label="NIK / NIP">
                  <Input value={form.nik} onChange={(e) => set("nik")(e.target.value)} />
                </Field>
                <Field label="Site / Perusahaan">
                  <Input value={form.site} onChange={(e) => set("site")(e.target.value)} />
                </Field>
                <Field label="Unit Utama">
                  <Input
                    value={form.unit}
                    onChange={(e) => set("unit")(e.target.value)}
                    placeholder="misal HD-105"
                  />
                </Field>
                <Field label="Kru Roster">
                  <Select value={String(kru)} onValueChange={set("kru")}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {Array.from({ length: 28 }, (_, i) => i + 1).map((k) => (
                        <SelectItem key={k} value={String(k)}>
                          Kru {k}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Status PTKP">
                  <Select value={form.status} onValueChange={set("status")}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {PTKP_STATUSES.map((s) => (
                        <SelectItem key={s} value={s}>
                          {s} — TER Kategori {kategoriTER(s)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </Field>
                <Field label="Gaji Pokok / bulan">
                  <RupiahInput value={form.gajiPokok} onChange={set("gajiPokok")} />
                </Field>
                <Field label="Tunjangan Jabatan / bulan">
                  <RupiahInput value={form.tunjJabatan} onChange={set("tunjJabatan")} />
                </Field>
                <Field label="Tunjangan Tidak Tetap / hari">
                  <RupiahInput value={form.uangHadir} onChange={set("uangHadir")} />
                </Field>
              </CardContent>
            </Card>
          )}

          {tab === "gaji" && (
            <>
              <Card>
                <CardHeader>
                  <CardTitle className="text-primary">I. Pendapatan 1: Upah dan Insentif</CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Gaji pokok dan tunjangan jabatan dari Profil. Tunjangan tidak tetap = (Hadir +
                    Cuti) × tarif per hari.
                  </p>
                </CardHeader>
                <CardContent className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2 space-y-2">
                    <Label className="text-xs font-medium text-muted-foreground">
                      ABSENSI (hari)
                    </Label>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                      <Field label="Hadir (H)">
                        <Input
                          type="number"
                          min="0"
                          value={form.hadir}
                          onChange={(e) => set("hadir")(e.target.value)}
                        />
                      </Field>
                      <Field label="Cuti (CT)">
                        <Input
                          type="number"
                          min="0"
                          value={form.cuti}
                          onChange={(e) => set("cuti")(e.target.value)}
                        />
                      </Field>
                      <Field label="Off (OFF)">
                        <Input
                          type="number"
                          min="0"
                          value={form.off}
                          onChange={(e) => set("off")(e.target.value)}
                        />
                      </Field>
                      <Field label="Sakit (S1)">
                        <Input
                          type="number"
                          min="0"
                          value={form.sakitS1}
                          onChange={(e) => set("sakitS1")(e.target.value)}
                        />
                      </Field>
                      <Field label="Sakit lama (S2)">
                        <Input
                          type="number"
                          min="0"
                          value={form.sakitS2}
                          onChange={(e) => set("sakitS2")(e.target.value)}
                        />
                      </Field>
                      <Field label="Mangkir (M)">
                        <Input
                          type="number"
                          min="0"
                          value={form.mangkir}
                          onChange={(e) => set("mangkir")(e.target.value)}
                        />
                      </Field>
                      <Field label="Izin berupah (I1)">
                        <Input
                          type="number"
                          min="0"
                          value={form.izinBerupah}
                          onChange={(e) => set("izinBerupah")(e.target.value)}
                        />
                      </Field>
                      <Field label="Izin tanpa upah (I)">
                        <Input
                          type="number"
                          min="0"
                          value={form.izinTanpaUpah}
                          onChange={(e) => set("izinTanpaUpah")(e.target.value)}
                        />
                      </Field>
                      <Field label="Karantina (KR)">
                        <Input
                          type="number"
                          min="0"
                          value={form.karantina}
                          onChange={(e) => set("karantina")(e.target.value)}
                        />
                      </Field>
                      <Field label="Skorsing (SK)">
                        <Input
                          type="number"
                          min="0"
                          value={form.skorsing}
                          onChange={(e) => set("skorsing")(e.target.value)}
                        />
                      </Field>
                    </div>
                  </div>
                  <Field label="Upah Kerja Lembur">
                    <div className="grid grid-cols-[1fr_2fr] gap-3">
                      <Field label="Jam lembur">
                        <Input
                          type="number"
                          min="0"
                          step="0.1"
                          value={form.jamOT}
                          onChange={(e) => set("jamOT")(e.target.value)}
                        />
                      </Field>
                      <Field label="Nilai otomatis">
                        <RupiahInput
                          value={String(Math.round(preview.overtime))}
                          onChange={() => undefined}
                          disabled
                        />
                      </Field>
                    </div>
                  </Field>
                  <Field label="Insentif Kinerja">
                    <div className="grid grid-cols-[1fr_2fr] gap-3">
                      <Field label="Jumlah HM">
                        <Input
                          type="number"
                          min="0"
                          step="0.1"
                          value={form.hmInsentifKinerja}
                          onChange={(e) => set("hmInsentifKinerja")(e.target.value)}
                        />
                      </Field>
                      <Field label="Nilai otomatis">
                        <RupiahInput
                          value={String(Math.round(preview.insentifKinerja))}
                          onChange={() => undefined}
                          disabled
                        />
                      </Field>
                    </div>
                  </Field>
                  <Field label="Upah Kerja Holiday">
                    <RupiahInput value={form.upahHoliday} onChange={set("upahHoliday")} />
                  </Field>
                  <Field label="Insentif Kehadiran">
                    <RupiahInput
                      value={form.insentifKehadiran}
                      onChange={set("insentifKehadiran")}
                    />
                  </Field>
                  <Field label="Insentif Safety">
                    <RupiahInput value={form.insentifSafety} onChange={set("insentifSafety")} />
                  </Field>
                  <Field label="Insentif Safety Captain">
                    <RupiahInput
                      value={form.insentifSafetyCaptain}
                      onChange={set("insentifSafetyCaptain")}
                    />
                  </Field>
                  <Field label="Insentif Best Operator / Pengawas">
                    <RupiahInput
                      value={form.insentifBestOperator}
                      onChange={set("insentifBestOperator")}
                    />
                  </Field>
                  <Field label="Insentif Loading Lumpur">
                    <RupiahInput
                      value={form.insentifLoadingLumpur}
                      onChange={set("insentifLoadingLumpur")}
                    />
                  </Field>
                  <Field label="Adjustment">
                    <RupiahInput value={form.adjustment} onChange={set("adjustment")} />
                  </Field>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>II. Pendapatan 2: Natura dan Iuran Perusahaan</CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Iuran JKK 1,74%, JKM 0,3%, dan BPJS Kesehatan 4% dihitung otomatis dari gaji
                    pokok.
                  </p>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="rounded-md border bg-muted/40 p-3 text-sm">
                    <Row
                      label="BPJS TK (JKK) dari Perusahaan"
                      value={formatRupiah(preview.income2Lines[0].value)}
                    />
                    <Row
                      label="BPJS TK (JKM) dari Perusahaan"
                      value={formatRupiah(preview.income2Lines[1].value)}
                    />
                    <Row
                      label="BPJS Kesehatan dari Perusahaan"
                      value={formatRupiah(preview.income2Lines[2].value)}
                    />
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field label="Premi Inhealth dari Perusahaan (Natura)">
                      <RupiahInput value={form.premiInhealth} onChange={set("premiInhealth")} />
                    </Field>
                    <Field label="Klaim Inhealth (Natura)">
                      <RupiahInput value={form.klaimInhealth} onChange={set("klaimInhealth")} />
                    </Field>
                    <Field label="Tunjangan Rawat Inap (Natura)">
                      <RupiahInput value={form.tunjRawatInap} onChange={set("tunjRawatInap")} />
                    </Field>
                    <Field label="Tunjangan Rawat Jalan (Natura)">
                      <RupiahInput value={form.tunjRawatJalan} onChange={set("tunjRawatJalan")} />
                    </Field>
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    Pajak natura dan gross-up mengikuti tarif 15% pada spreadsheet. Komponen
                    non-tunai ikut masuk bruto, lalu di-offset pada potongan.
                  </p>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>III. Pendapatan 3: Bantuan dan Bonus</CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Bantuan cuti dan bantuan perusahaan diisi sebagai nilai bersih; komponen lain
                    diisi bruto.
                  </p>
                </CardHeader>
                <CardContent className="grid gap-4 sm:grid-cols-2">
                  <Field label="Bantuan Uang Cuti (nilai bersih)">
                    <RupiahInput value={form.bantuanCutiNet} onChange={set("bantuanCutiNet")} />
                  </Field>
                  <Field label="Bantuan Perusahaan (nilai bersih)">
                    <RupiahInput
                      value={form.bantuanPerusahaanNet}
                      onChange={set("bantuanPerusahaanNet")}
                    />
                  </Field>
                  <Field label="Bantuan Perumahan (bruto)">
                    <RupiahInput value={form.bantuanPerumahan} onChange={set("bantuanPerumahan")} />
                  </Field>
                  <Field label="Bonus Harmoni (bruto)">
                    <RupiahInput value={form.bonusHarmoni} onChange={set("bonusHarmoni")} />
                  </Field>
                  <Field label="Bonus Produksi (bruto)">
                    <RupiahInput value={form.bonusProduksi} onChange={set("bonusProduksi")} />
                  </Field>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle className="text-destructive">IV. Potongan</CardTitle>
                </CardHeader>
                <CardContent className="grid gap-4 sm:grid-cols-2">
                  <p className="sm:col-span-2 text-xs text-muted-foreground">
                    Iuran karyawan otomatis mengikuti rumus spreadsheet dari gaji pokok; isi nilai
                    jika ingin mengganti nilai otomatis.
                  </p>
                  <Field label="BPJS Kesehatan (1%)">
                    <RupiahInput
                      value={form.bpjsKes}
                      onChange={set("bpjsKes")}
                      placeholder={autoBpjs.kesehatan.toLocaleString("id-ID")}
                    />
                  </Field>
                  <Field label="BPJS TK / JHT (2%)">
                    <RupiahInput
                      value={form.bpjsTk}
                      onChange={set("bpjsTk")}
                      placeholder={autoBpjs.tenagaKerja.toLocaleString("id-ID")}
                    />
                  </Field>
                  <Field label="BPJS JP (1%)">
                    <RupiahInput
                      value={form.bpjsJp}
                      onChange={set("bpjsJp")}
                      placeholder={autoBpjs.pensiun.toLocaleString("id-ID")}
                    />
                  </Field>
                  <Field label="Iuran DPLK AIA">
                    <RupiahInput value={form.dplk} onChange={set("dplk")} />
                  </Field>
                  <Field label="Iuran Dana Pensiun">
                    <RupiahInput value={form.danaPensiun} onChange={set("danaPensiun")} />
                  </Field>
                  <Field label="Iuran Anggota Serikat">
                    <RupiahInput value={form.serikat} onChange={set("serikat")} />
                  </Field>
                  <Field label="Angsuran Pinjaman Perusahaan">
                    <RupiahInput
                      value={form.pinjamanPerusahaan}
                      onChange={set("pinjamanPerusahaan")}
                    />
                  </Field>
                  <Field label="Tagihan Minimarket">
                    <RupiahInput value={form.minimarket} onChange={set("minimarket")} />
                  </Field>
                  <Field label="Tagihan Catering Mess">
                    <RupiahInput value={form.cateringMess} onChange={set("cateringMess")} />
                  </Field>
                  <Field label="Infaq">
                    <RupiahInput value={form.infaq} onChange={set("infaq")} />
                  </Field>
                  <Field label="Sumbangan Sukarela">
                    <RupiahInput value={form.sumbangan} onChange={set("sumbangan")} />
                  </Field>
                  <Field label="Pengobatan tidak ditanggung Inhealth">
                    <RupiahInput
                      value={form.pengobatanTakDitanggung}
                      onChange={set("pengobatanTakDitanggung")}
                    />
                  </Field>
                  <Field label="Potongan lainnya">
                    <RupiahInput value={form.potonganLain} onChange={set("potonganLain")} />
                  </Field>
                  <div className="sm:col-span-2 space-y-1.5">
                    <Label className="text-xs font-medium text-muted-foreground">
                      PPh 21 TER Bulanan
                    </Label>
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-muted/40 p-3 text-sm">
                      <Badge variant="secondary">
                        {form.status} • Kategori {preview.ter.kategori} • Tarif {preview.ter.tarif}%
                      </Badge>
                      <span className="font-semibold tabular-nums">
                        Total TER: {formatRupiah(preview.pph21TerTotal)}
                      </span>
                    </div>
                    <p className="text-[11px] italic text-muted-foreground">
                      Potongan PPh dari upah setelah dikurangi pajak yang dicatat terpisah:{" "}
                      {formatRupiah(preview.pph21PotonganUtama)}.
                    </p>
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardHeader>
                  <CardTitle>V. Penggantian Biaya</CardTitle>
                  <p className="text-xs text-muted-foreground">
                    Ditambahkan setelah pendapatan bersih, sesuai spreadsheet.
                  </p>
                </CardHeader>
                <CardContent className="grid gap-4 sm:grid-cols-2">
                  <Field label="Klaim biaya pengobatan (JPK)">
                    <RupiahInput value={form.klaimJPK} onChange={set("klaimJPK")} />
                  </Field>
                  <Field label="Penggantian biaya tiket pesawat">
                    <RupiahInput value={form.tiket} onChange={set("tiket")} />
                  </Field>
                </CardContent>
              </Card>

              <div className="flex gap-3">
                <Button size="lg" onClick={handleHitung} className="flex-1">
                  <Calculator className="mr-2 h-5 w-5" /> Hitung Gaji
                </Button>
                <Button size="lg" variant="outline" onClick={resetBulanan}>
                  <RotateCcw className="mr-2 h-5 w-5" /> Reset Bulanan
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
                      <div
                        key={h.at}
                        className="flex items-center justify-between rounded-md border p-2 text-sm"
                      >
                        <div>
                          <div className="font-medium">{h.bulan}</div>
                          <div className="text-xs text-muted-foreground">
                            Bruto {formatRupiah(h.gross)}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-semibold tabular-nums text-primary">
                            {formatRupiah(h.takeHome)}
                          </span>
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
            </>
          )}
        </div>
      </main>

      <nav className="fixed inset-x-0 bottom-0 z-50 border-t bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur">
        <div className="mx-auto grid max-w-3xl grid-cols-4">
          {tabs.map((t) => {
            return (
              <button
                key={t.id}
                onClick={() => {
                  setTab(t.id);
                  window.scrollTo({ top: 0 });
                }}
                className={`flex flex-col items-center gap-1 py-2.5 text-xs font-medium ${tab === t.id ? "text-primary" : "text-muted-foreground"}`}
              >
                <t.icon className="h-5 w-5" />
                {t.label}
              </button>
            );
          })}
        </div>
      </nav>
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

function RupiahInput({
  value,
  onChange,
  placeholder = "0",
  disabled = false,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  disabled?: boolean;
}) {
  return (
    <div className="relative">
      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted-foreground">
        Rp
      </span>
      <Input
        type="tel"
        inputMode="numeric"
        pattern="[0-9]*"
        className="pl-9 tabular-nums"
        disabled={disabled}
        value={value ? Number(value).toLocaleString("id-ID") : ""}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, ""))}
        placeholder={placeholder}
      />
    </div>
  );
}

function Row({
  label,
  value,
  sub,
  bold,
}: {
  label: string;
  value: string;
  sub?: string;
  bold?: boolean;
}) {
  return (
    <div
      className={`flex items-start justify-between py-1.5 ${bold ? "font-bold text-foreground" : ""}`}
    >
      <div>
        <div className="text-sm">{label}</div>
        {sub && <div className="text-xs text-muted-foreground">{sub}</div>}
      </div>
      <div className="text-sm tabular-nums">{value}</div>
    </div>
  );
}

function SlipGaji({ result: r, onExportPDF }: { result: Result; onExportPDF?: () => void }) {
  const f = formatRupiah;
  return (
    <Card id="slip" className="border-2 border-primary/30 shadow-lg">
      <CardHeader className="bg-primary/5">
        <CardTitle className="text-center">Estimasi Gaji Operator HD</CardTitle>
        <div className="grid grid-cols-2 gap-1 pt-2 text-sm">
          <div>
            <span className="text-muted-foreground">Nama:</span>{" "}
            <strong>{r.form.nama || "-"}</strong>
          </div>
          <div>
            <span className="text-muted-foreground">NIK:</span> <strong>{r.form.nik || "-"}</strong>
          </div>
          <div>
            <span className="text-muted-foreground">Status / TER:</span>{" "}
            <strong>
              {r.form.status} / {r.ter.kategori}
            </strong>
          </div>
          <div>
            <span className="text-muted-foreground">Kru:</span> <strong>{r.form.kru}</strong>
          </div>
          <div className="col-span-2">
            <span className="text-muted-foreground">Site:</span>{" "}
            <strong>{r.form.site || "-"}</strong>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-5 pt-6">
        <section>
          <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-primary">
            I. Pendapatan 1 — Upah dan Insentif
          </h3>
          <Separator className="mb-2" />
          {r.income1Lines.map((line) => (
            <Row key={line.label} label={line.label} value={f(line.value)} />
          ))}
          <Separator className="my-2" />
          <Row label="Subtotal Pendapatan 1" value={f(r.income1)} bold />
        </section>
        <section>
          <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-primary">
            II. Pendapatan 2 — Natura dan Iuran Perusahaan
          </h3>
          <Separator className="mb-2" />
          {r.income2Lines.map((line) => (
            <Row key={line.label} label={line.label} value={f(line.value)} />
          ))}
          <Separator className="my-2" />
          <Row label="Subtotal Pendapatan 2" value={f(r.income2)} bold />
        </section>
        <section>
          <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-primary">
            III. Pendapatan 3 — Bantuan dan Bonus
          </h3>
          <Separator className="mb-2" />
          {r.income3Lines.map((line) => (
            <Row key={line.label} label={line.label} value={f(line.value)} />
          ))}
          <Separator className="my-2" />
          <Row label="Subtotal Pendapatan 3" value={f(r.income3)} bold />
          <Separator className="my-2" />
          <Row label="Penghasilan Bruto (objek PPh 21)" value={f(r.bruto)} bold />
        </section>
        <section>
          <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-destructive">
            IV. PPh 21 dan Potongan
          </h3>
          <Separator className="mb-2" />
          <Row
            label={`PPh 21 TER ${r.ter.kategori} (${r.ter.tarif}%) — acuan bruto total`}
            value={f(r.pph21TerTotal)}
            sub="Nilai acuan TER; bukan tambahan di luar rincian potongan berikut."
          />
          <Row label="PPh 21 dipotong dari upah" value={f(r.pph21PotonganUtama)} />
          <Separator className="my-2" />
          <p className="py-1 text-xs font-semibold text-muted-foreground">
            Offset Pendapatan 2 (H52)
          </p>
          {r.income2Offsets.map((line) => (
            <Row key={line.label} label={line.label} value={f(line.value)} />
          ))}
          <Row label="Total Offset Pendapatan 2 (H52)" value={f(r.income2OffsetTotal)} bold />
          <p className="py-1 text-xs font-semibold text-muted-foreground">PPh Pendapatan 3 (H59)</p>
          {r.income3TaxLines.map((line) => (
            <Row key={line.label} label={line.label} value={f(line.value)} />
          ))}
          <Row label="Total PPh Pendapatan 3 (H59)" value={f(r.income3Tax)} bold />
          <Separator className="my-2" />
          <Row label="Iuran BPJS Kesehatan karyawan" value={f(r.bpjsEmployee.kesehatan)} />
          <Row label="Iuran BPJS TK / JHT karyawan" value={f(r.bpjsEmployee.jht)} />
          <Row label="Iuran BPJS JP karyawan" value={f(r.bpjsEmployee.jp)} />
          {r.otherDeductions.map((line) => (
            <Row key={line.label} label={line.label} value={f(line.value)} />
          ))}
          <Separator className="my-2" />
          <Row label="Total Potongan" value={f(r.totalPotongan)} bold />
        </section>
        <section>
          <h3 className="mb-2 text-sm font-bold uppercase tracking-wide text-primary">
            V. Penggantian Biaya
          </h3>
          <Separator className="mb-2" />
          {r.reimbursements.map((line) => (
            <Row key={line.label} label={line.label} value={f(line.value)} />
          ))}
          <Separator className="my-2" />
          <Row label="Total Penggantian Biaya" value={f(r.reimbursementsTotal)} bold />
        </section>
        <p className="text-center text-xs text-muted-foreground">
          Perhitungan mengikuti komponen dan pemisahan pajak pada spreadsheet; hasil tetap bersifat
          estimasi.
        </p>
        <div className="rounded-lg bg-primary p-4 text-primary-foreground">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium uppercase tracking-wide">Take Home Pay</span>
            <span className="text-2xl font-bold tabular-nums">{f(r.takeHome)}</span>
          </div>
        </div>
        <Button size="lg" variant="outline" onClick={onExportPDF} className="w-full">
          <FileDown className="mr-2 h-5 w-5" /> Export PDF
        </Button>
      </CardContent>
    </Card>
  );
}
