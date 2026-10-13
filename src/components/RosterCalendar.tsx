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

export function RosterCalendar({ kru, setKru, cuti, setCuti }: { kru: number; setKru: (k: number) => void; cuti: Cuti[]; setCuti: (c: Cuti[]) => void }) {
  const [cStart, setCStart] = useState("");
  const [cEnd, setCEnd] = useState("");
  const [cAlasan, setCAlasan] = useState("");
  const addCuti = () => {
    if (!cStart) return;
    const end = cEnd && cEnd >= cStart ? cEnd : cStart;
    setCuti([...cuti, { id: Date.now(), start: cStart, end, alasan: cAlasan.trim() || "Cuti" }].sort((a, b) => a.start.localeCompare(b.start)));
    setCStart(""); setCEnd(""); setCAlasan("");
  };
  const [today, setToday] = useState<Date | null>(null);
  const [ym, setYm] = useState({ y: 2026, m: 9 });

  useEffect(() => {
    const t = new Date();
    setToday(t);
    setYm({ y: t.getFullYear(), m: t.getMonth() });
  }, []);

  const days = useMemo(() => {
    const count = new Date(ym.y, ym.m + 1, 0).getDate();
    return Array.from({ length: count }, (_, i) => ({ d: i + 1, s: getShift(kru, ym.y, ym.m, i + 1) }));
  }, [kru, ym]);
  const firstDow = new Date(ym.y, ym.m, 1).getDay();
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

        <div className="grid grid-cols-7 gap-1 text-center text-xs">
          {DAYS.map((d) => <div key={d} className="font-medium text-muted-foreground">{d}</div>)}
          {Array.from({ length: firstDow }).map((_, i) => <div key={`e${i}`} />)}
          {days.map(({ d, s }) => {
            const isToday = today && today.getFullYear() === ym.y && today.getMonth() === ym.m && today.getDate() === d;
            const c = isCuti(cuti, ym.y, ym.m, d);
            const cls = c ? "bg-emerald-600 text-white" : s === "OFF" ? "bg-primary text-primary-foreground" : s === "M" ? "bg-secondary text-secondary-foreground" : "bg-card";
            return (
              <div key={d} className={`flex flex-col items-center rounded-md border py-1 ${cls} ${isToday ? "ring-2 ring-primary" : ""}`}>
                <span className="font-semibold">{d}</span>
                {c ? <span className="text-[9px] font-bold">CUTI</span> : s === "S" ? <Sun className="h-3 w-3" /> : s === "M" ? <Moon className="h-3 w-3" /> : <span className="text-[9px] font-bold">OFF</span>}
              </div>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>Siang {siang} • Malam {malam} • Kerja {kerja} hari{cutiBulan ? ` (termasuk ${cutiBulan} hari cuti)` : ""}</span>
        </div>

        <div className="space-y-3 rounded-md border p-3">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Palmtree className="h-4 w-4 text-emerald-600" /> Tanggal Cuti
          </div>
          <div className="space-y-3">
            <div className="space-y-1">
              <span className="text-xs text-muted-foreground">Mulai</span>
              <div className="flex items-center gap-2">
                <Input
                  type="date"
                  className="min-w-0 flex-1"
                  value={cStart}
                  onChange={(e) => setCStart(e.target.value)}
                  onClick={(e) => { try { (e.currentTarget as HTMLInputElement).showPicker?.(); } catch {} }}
                  placeholder="YYYY-MM-DD"
                />
                <Button type="button" variant="outline" size="sm" className="shrink-0 whitespace-nowrap px-2 text-xs" onClick={() => setCStart(new Date().toISOString().slice(0, 10))}>Hari Ini</Button>
              </div>
            </div>
            <div className="space-y-1">
              <span className="text-xs text-muted-foreground">Selesai</span>
              <div className="flex items-center gap-2">
                <Input
                  type="date"
                  className="min-w-0 flex-1"
                  value={cEnd}
                  onChange={(e) => setCEnd(e.target.value)}
                  onClick={(e) => { try { (e.currentTarget as HTMLInputElement).showPicker?.(); } catch {} }}
                  placeholder="YYYY-MM-DD"
                />
                <Button type="button" variant="outline" size="sm" className="shrink-0 whitespace-nowrap px-2 text-xs" onClick={() => setCEnd(cStart || new Date().toISOString().slice(0, 10))}>= Mulai</Button>
              </div>
            </div>
            <Input value={cAlasan} onChange={(e) => setCAlasan(e.target.value)} placeholder="Keterangan (cuti tahunan, cuti roster…)" />
            <Button className="w-full" variant="outline" onClick={addCuti}><Plus className="mr-2 h-4 w-4" /> Tambah Cuti</Button>
          </div>
          <p className="text-[11px] text-muted-foreground">Hari cuti tetap dibayar uang hadir dan tidak dihitung absen.</p>
          {cuti.map((c) => (
            <div key={c.id} className="flex items-center justify-between rounded-md border border-emerald-600/40 bg-emerald-600/10 p-2 text-sm">
              <div>
                <div className="font-medium">{c.alasan}</div>
                <div className="text-xs text-muted-foreground">{c.start}{c.end !== c.start ? ` s/d ${c.end}` : ""}</div>
              </div>
              <Button size="icon" variant="ghost" aria-label="Hapus cuti" onClick={() => setCuti(cuti.filter((x) => x.id !== c.id))}><Trash2 className="h-4 w-4" /></Button>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
