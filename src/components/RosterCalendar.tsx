import { useEffect, useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { LogEntry } from "@/components/OperationLog";
import { Input } from "@/components/ui/input";
import { Plus, Trash2, Palmtree } from "lucide-react";
import { CalendarDays, ChevronLeft, ChevronRight, Sun, Moon } from "lucide-react";

// Patokan: Kru 24 OFF pada Sabtu 10 Oktober 2026, lalu 7 Siang, 6 Malam, OFF, 6 Siang, 7 Malam, OFF.
const REF = Date.UTC(2026, 9, 10);
const REF_KRU = 24;
const DAY = 86_400_000;

export type Shift = "S" | "M" | "OFF";

function shiftAt(pos: number): Shift {
  if (pos === 0 || pos === 14) return "OFF";
  if (pos <= 7) return "S";
  if (pos <= 13) return "M";
  if (pos <= 20) return "S";
  return "M";
}

export function getShift(kru: number, y: number, m: number, d: number): Shift {
  const diff = Math.round((Date.UTC(y, m, d) - REF) / DAY);
  const pos = (((diff - (kru - REF_KRU)) % 28) + 28) % 28;
  return shiftAt(pos);
}

const MONTHS = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];
const DAYS = ["Min", "Sen", "Sel", "Rab", "Kam", "Jum", "Sab"];

export function countKerja(kru: number, y: number, m: number) {
  const c = new Date(y, m + 1, 0).getDate();
  let k = 0;
  for (let d = 1; d <= c; d++) if (getShift(kru, y, m, d) !== "OFF") k++;
  return k;
}

export type Cuti = { id: number; start: string; end: string; alasan: string };

type NationalHoliday = {
  date: string;
  name: string;
  type: "Libur nasional" | "Cuti bersama";
  note: string;
};

function isNationalHoliday(value: unknown): value is NationalHoliday {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<NationalHoliday>;
  return typeof item.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(item.date)
    && typeof item.name === "string"
    && (item.type === "Libur nasional" || item.type === "Cuti bersama")
    && typeof item.note === "string";
}

function ds(y: number, m: number, d: number) {
  return `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}
export function isCuti(cuti: Cuti[], y: number, m: number, d: number) {
  const k = ds(y, m, d);
  return cuti.find((c) => k >= c.start && k <= c.end);
}
/** Hari cuti di bulan tsb yang jatuh pada hari kerja roster (bukan OFF). */
export function countCuti(kru: number, cuti: Cuti[], y: number, m: number) {
  const c = new Date(y, m + 1, 0).getDate();
  let k = 0;
  for (let d = 1; d <= c; d++) if (getShift(kru, y, m, d) !== "OFF" && isCuti(cuti, y, m, d)) k++;
  return k;
}

export function RosterCalendar({ kru, setKru, cuti, setCuti, logs }: { kru: number; setKru: (k: number) => void; cuti: Cuti[]; setCuti: (c: Cuti[]) => void; logs: LogEntry[] }) {
  const [sel, setSel] = useState("");
  const [cDays, setCDays] = useState("");
  const [cAlasan, setCAlasan] = useState("");
  const addCuti = () => {
    if (!sel) return;
    const n = Math.max(1, parseInt(cDays) || 1);
    const [y, m, d] = sel.split("-").map(Number);
    const e = new Date(y, m - 1, d + n - 1);
    const end = ds(e.getFullYear(), e.getMonth(), e.getDate());
    setCuti([...cuti, { id: Date.now(), start: sel, end, alasan: cAlasan.trim() || "Cuti" }].sort((a, b) => a.start.localeCompare(b.start)));
    setCDays(""); setCAlasan("");
  };
  const [today, setToday] = useState<Date | null>(null);
  const [ym, setYm] = useState({ y: 2026, m: 9 });
  const [nationalHolidays, setNationalHolidays] = useState<NationalHoliday[]>([]);
  const [holidaySync, setHolidaySync] = useState<"syncing" | "cached" | "synced" | "offline" | "error">("syncing");

  useEffect(() => {
    const t = new Date();
    setToday(t);
    setSel(ds(t.getFullYear(), t.getMonth(), t.getDate()));
    setYm({ y: t.getFullYear(), m: t.getMonth() });
  }, []);

  useEffect(() => {
    let active = true;
    const cacheKey = `national-holidays-${ym.y}`;
    let hasCache = false;
    let cached: NationalHoliday[] = [];
    try {
      const stored = localStorage.getItem(cacheKey);
      hasCache = stored !== null;
      cached = stored ? (JSON.parse(stored) as unknown[]).filter(isNationalHoliday) : [];
    } catch {
      hasCache = false;
    }
    setNationalHolidays(cached);
    setHolidaySync(hasCache ? "cached" : "syncing");

    const controller = new AbortController();
    fetch(`/api/national-holidays?year=${ym.y}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Kalender nasional gagal dimuat");
        return response.json() as Promise<unknown>;
      })
      .then((result) => {
        if (!Array.isArray(result) || !result.every(isNationalHoliday)) {
          throw new Error("Format kalender nasional tidak valid");
        }
        if (!active) return;
        setNationalHolidays(result);
        setHolidaySync("synced");
        try {
          localStorage.setItem(cacheKey, JSON.stringify(result));
        } catch {
          // Tetap tampilkan data terbaru meski penyimpanan lokal tidak tersedia.
        }
      })
      .catch(() => {
        if (active) setHolidaySync(hasCache ? "offline" : "error");
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [ym.y]);

  const days = useMemo(() => {
    const count = new Date(ym.y, ym.m + 1, 0).getDate();
    return Array.from({ length: count }, (_, i) => ({ d: i + 1, s: getShift(kru, ym.y, ym.m, i + 1) }));
  }, [kru, ym]);
  const firstDow = new Date(ym.y, ym.m, 1).getDay();
  const holidaysByDate = useMemo(() => {
    const grouped = new Map<string, NationalHoliday[]>();
    for (const holiday of nationalHolidays) {
      const onDate = grouped.get(holiday.date) ?? [];
      onDate.push(holiday);
      grouped.set(holiday.date, onDate);
    }
    return grouped;
  }, [nationalHolidays]);
  const kerja = days.filter((x) => x.s !== "OFF").length;
  const cutiBulan = countCuti(kru, cuti, ym.y, ym.m);
  const todayCuti = today ? isCuti(cuti, today.getFullYear(), today.getMonth(), today.getDate()) : undefined;
  const siang = days.filter((x) => x.s === "S").length;
  const malam = days.filter((x) => x.s === "M").length;

  // Info hari ini & blok berikutnya
  const info = useMemo(() => {
    if (!today) return null;
    const y = today.getFullYear(), m = today.getMonth(), d = today.getDate();
    const cur = getShift(kru, y, m, d);
    let i = 1;
    while (getShift(kru, y, m, d + i) === cur) i++;
    const next = getShift(kru, y, m, d + i);
    let len = 1;
    while (getShift(kru, y, m, d + i + len) === next) len++;
    const nextDate = new Date(y, m, d + i);
    return { cur, next, len, nextDate };
  }, [kru, today]);

  const label = (s: Shift) => (s === "S" ? "Siang" : s === "M" ? "Malam" : "OFF");
  const shiftMonth = (delta: number) =>
    setYm(({ y, m }) => {
      const dt = new Date(y, m + delta, 1);
      return { y: dt.getFullYear(), m: dt.getMonth() };
    });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CalendarDays className="h-5 w-5 text-primary" /> Kalender Roster Kru
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center gap-3">
          <span className="text-sm text-muted-foreground">Kru</span>
          <Select value={String(kru)} onValueChange={(v) => setKru(Number(v))}>
            <SelectTrigger className="w-28"><SelectValue /></SelectTrigger>
            <SelectContent>
              {Array.from({ length: 28 }, (_, i) => i + 1).map((k) => (
                <SelectItem key={k} value={String(k)}>Kru {k}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {info && (
          <div className="rounded-md border bg-primary/5 p-3 text-sm">
            <div>Hari ini: <b className="text-primary">{todayCuti ? `CUTI (${todayCuti.alasan})` : label(info.cur)}</b></div>
            <div className="text-muted-foreground">
              Berikutnya: <b className="text-foreground">{info.next === "OFF" ? "OFF" : `${info.len} ${label(info.next)}`}</b>{" "}
              mulai {info.nextDate.toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long" })}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between">
          <Button variant="ghost" size="icon" onClick={() => shiftMonth(-1)}><ChevronLeft /></Button>
          <span className="font-semibold">{MONTHS[ym.m]} {ym.y}</span>
          <Button variant="ghost" size="icon" onClick={() => shiftMonth(1)}><ChevronRight /></Button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground" aria-live="polite">
          <span className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-amber-500" /> Libur nasional / cuti bersama</span>
          <span>{holidaySync === "syncing" ? "Menyinkronkan kalender…" : holidaySync === "cached" ? "Memuat ulang data tersimpan…" : holidaySync === "synced" ? "Kalender nasional diperbarui" : holidaySync === "offline" ? "Menggunakan data tersimpan (offline)" : "Kalender nasional belum dapat dimuat"}</span>
        </div>

        <div className="grid grid-cols-7 gap-1 text-center text-xs">
          {DAYS.map((d) => <div key={d} className="font-medium text-muted-foreground">{d}</div>)}
          {Array.from({ length: firstDow }).map((_, i) => <div key={`e${i}`} />)}
          {days.map(({ d, s }) => {
            const isToday = today && today.getFullYear() === ym.y && today.getMonth() === ym.m && today.getDate() === d;
            const c = isCuti(cuti, ym.y, ym.m, d);
            const key = ds(ym.y, ym.m, d);
            const hasLog = logs.some((l) => l.date === key);
            const hasHoliday = holidaysByDate.has(key);
            const cls = c ? "bg-emerald-600 text-white" : s === "OFF" ? "bg-primary text-primary-foreground" : s === "M" ? "bg-secondary text-secondary-foreground" : "bg-card";
            return (
              <button type="button" key={d} onClick={() => setSel(key)} className={`relative flex flex-col items-center rounded-md border py-1 ${cls} ${sel === key ? "ring-2 ring-foreground" : isToday ? "ring-2 ring-primary" : ""}`}>
                <span className="font-semibold">{d}</span>
                {c ? <span className="text-[9px] font-bold">CUTI</span> : s === "S" ? <Sun className="h-3 w-3" /> : s === "M" ? <Moon className="h-3 w-3" /> : <span className="text-[9px] font-bold">OFF</span>}
                {hasHoliday && <span className="absolute left-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-amber-500 ring-1 ring-background" />}
                {hasLog && <span className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-primary" />}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>Siang {siang} • Malam {malam} • Kerja {kerja} hari{cutiBulan ? ` (termasuk ${cutiBulan} hari cuti)` : ""}</span>
        </div>

        {sel && (() => {
          const [sy, sm, sd] = sel.split("-").map(Number);
          const s = getShift(kru, sy, sm - 1, sd);
          const c = isCuti(cuti, sy, sm - 1, sd);
          const dayLogs = logs.filter((l) => l.date === sel);
          const dayHolidays = holidaysByDate.get(sel) ?? [];
          return (
            <div className="space-y-2 rounded-md border p-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <b>{new Date(sy, sm - 1, sd).toLocaleDateString("id-ID", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</b>
                <span className="flex items-center gap-1 rounded bg-primary/15 px-2 py-0.5 text-xs font-semibold text-primary">
                  {s === "S" ? <Sun className="h-3 w-3" /> : s === "M" ? <Moon className="h-3 w-3" /> : null}{label(s)}
                </span>
              </div>
              {dayHolidays.length > 0 && (
                <div className="space-y-1 rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-xs text-amber-900 dark:text-amber-200" role="note">
                  {dayHolidays.map((holiday) => (
                    <div key={`${holiday.date}-${holiday.name}`}>
                      <div className="font-semibold">{holiday.type}: {holiday.name}</div>
                      {holiday.note && <div className="mt-0.5 text-[11px] opacity-80">{holiday.note}</div>}
                    </div>
                  ))}
                </div>
              )}
              {dayLogs.length > 0 ? (
                <div className="space-y-2">
                  {dayLogs.map((log) => {
                    const hm = Math.max(0, log.hmAkhir - log.hmAwal);
                    return (
                      <div key={log.id} className="space-y-1 rounded-md bg-muted/40 p-2 text-xs">
                        {log.unit && <div className="font-medium">Unit {log.unit}</div>}
                        <div>
                          Catatan HM: <b className="text-primary tabular-nums">{log.hmAwal}–{log.hmAkhir} ({hm.toFixed(1)} jam)</b>
                        </div>
                        <div>
                          Catatan overtime: <b className="tabular-nums">{log.ot.toFixed(1)} jam</b>
                        </div>
                        <div className="break-words text-muted-foreground">
                          Catatan keterangan: {log.catatan || "Tidak ada keterangan"}
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : <div className="text-xs text-muted-foreground">Belum ada catatan HM di tanggal ini.</div>}
              {c ? (
                <div className="flex items-center justify-between rounded-md border border-emerald-600/40 bg-emerald-600/10 p-2">
                  <div><div className="font-medium">CUTI: {c.alasan}</div><div className="text-xs text-muted-foreground">{c.start}{c.end !== c.start ? ` s/d ${c.end}` : ""}</div></div>
                  <Button size="icon" variant="ghost" aria-label="Hapus cuti" onClick={() => setCuti(cuti.filter((x) => x.id !== c.id))}><Trash2 className="h-4 w-4" /></Button>
                </div>
              ) : (
                <div className="space-y-2 rounded-md border border-dashed p-2">
                  <div className="flex items-center gap-1 text-xs font-semibold"><Palmtree className="h-3.5 w-3.5 text-emerald-600" /> Tandai Cuti</div>
                  <div className="grid grid-cols-2 gap-2">
                    <Input inputMode="numeric" value={cDays} onChange={(e) => setCDays(e.target.value)} placeholder="Jumlah hari (1)" />
                    <Input value={cAlasan} onChange={(e) => setCAlasan(e.target.value)} placeholder="Keterangan" />
                  </div>
                  <Button className="w-full" variant="outline" size="sm" onClick={addCuti}><Plus className="mr-1 h-4 w-4" /> Simpan Cuti</Button>
                </div>
              )}
              <p className="text-[11px] text-muted-foreground">Hari cuti tetap dibayar uang hadir dan tidak dihitung absen.</p>
            </div>
          );
        })()}
      </CardContent>
    </Card>
  );
}
