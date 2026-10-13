import { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { ClipboardList, Pencil, Trash2, Sun, Moon, Save, X } from "lucide-react";
import { getShift } from "@/components/RosterCalendar";
import { TARGET_HM } from "@/lib/salary";

export type LogEntry = {
  id: number;
  date: string; // YYYY-MM-DD
  unit: string;
  hmAwal: number;
  hmAkhir: number;
  ot: number;
  catatan?: string;
};

export function monthKey(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function summarize(logs: LogEntry[], key: string) {
  const list = logs.filter((l) => l.date.startsWith(key));
  return {
    list,
    hm: Math.round(list.reduce((s, l) => s + Math.max(0, l.hmAkhir - l.hmAwal), 0) * 10) / 10,
    ot: Math.round(list.reduce((s, l) => s + l.ot, 0) * 10) / 10,
  };
}

function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function OperationLog({
  logs, setLogs, kru, defaultUnit,
}: {
  logs: LogEntry[];
  setLogs: (l: LogEntry[]) => void;
  kru: number;
  defaultUnit: string;
}) {
  const [editId, setEditId] = useState<number | null>(null);
  const [date, setDate] = useState(todayStr());
  const [unit, setUnit] = useState(defaultUnit);
  const [hmAwal, setHmAwal] = useState("");
  const [hmAkhir, setHmAkhir] = useState("");
  const [ot, setOt] = useState("");
  const [catatan, setCatatan] = useState("");
  const [viewKey, setViewKey] = useState(monthKey());

  const n = (v: string) => { const x = parseFloat(v.replace(",", ".")); return isFinite(x) ? x : 0; };
  const hmHari = Math.max(0, n(hmAkhir) - n(hmAwal));
  const [y, m, d] = date.split("-").map(Number);
  const shift = y ? getShift(kru, y, m - 1, d) : "S";

  const key = viewKey || monthKey();
  const sum = useMemo(() => summarize(logs, key), [logs, key]);
  const pct = Math.min(100, (sum.hm / TARGET_HM) * 100);

  const clear = () => { setEditId(null); setHmAwal(""); setHmAkhir(""); setOt(""); setCatatan(""); setDate(todayStr()); };

  const save = () => {
    if (!date || !hmAkhir) return;
    const entry: LogEntry = { id: editId ?? Date.now(), date, unit, hmAwal: n(hmAwal), hmAkhir: n(hmAkhir), ot: n(ot), catatan: catatan.trim() || undefined };
    const next = editId ? logs.map((l) => (l.id === editId ? entry : l)) : [...logs, entry];
    setLogs(next.sort((a, b) => b.date.localeCompare(a.date)));
    clear();
  };

  const edit = (l: LogEntry) => {
    setEditId(l.id); setDate(l.date); setUnit(l.unit);
    setHmAwal(String(l.hmAwal)); setHmAkhir(String(l.hmAkhir)); setOt(l.ot ? String(l.ot) : ""); setCatatan(l.catatan || "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5 text-primary" /> {editId ? "Edit Catatan" : "Catatan Harian"}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Tanggal</Label>
            <div className="flex min-w-0 gap-1">
              <Input
                type="date"
                className="min-w-0 flex-1 pr-1"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                onClick={(e) => { try { (e.currentTarget as HTMLInputElement).showPicker?.(); } catch {} }}
              />
              <Button type="button" variant="outline" size="sm" className="shrink-0 whitespace-nowrap px-2 text-xs" onClick={() => setDate(new Date().toISOString().slice(0, 10))}>Hari Ini</Button>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Shift (Kru {kru})</Label>
            <div className="flex h-9 min-w-0 items-center gap-2 rounded-md border bg-muted/40 px-3 text-sm font-medium">
              {shift === "S" ? <><Sun className="h-4 w-4 shrink-0 text-primary" /> <span className="truncate">Siang</span></> : shift === "M" ? <><Moon className="h-4 w-4 shrink-0" /> <span className="truncate">Malam</span></> : "OFF"}
            </div>
          </div>
          <div className="col-span-2 space-y-1.5">
            <Label className="text-xs text-muted-foreground">No Unit</Label>
            <Input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="misal HD-105" />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">HM Awal</Label>
            <Input inputMode="decimal" value={hmAwal} onChange={(e) => setHmAwal(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">HM Akhir</Label>
            <Input inputMode="decimal" value={hmAkhir} onChange={(e) => setHmAkhir(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">HM Hari Ini</Label>
            <div className="flex h-9 items-center rounded-md border bg-primary/10 px-3 text-sm font-semibold text-primary tabular-nums">
              {hmHari.toFixed(1)} jam
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Overtime Hari Ini (jam)</Label>
            <Input inputMode="decimal" value={ot} onChange={(e) => setOt(e.target.value)} />
          </div>
          <div className="col-span-2 space-y-1.5">
            <Label className="text-xs text-muted-foreground">Catatan Shift</Label>
            <Textarea rows={2} value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="misal: standby hujan 2 jam, breakdown, ganti unit…" />
          </div>
          <div className="col-span-2 flex gap-2">
            <Button className="flex-1" onClick={save}><Save className="mr-2 h-4 w-4" /> Simpan</Button>
            {editId && <Button variant="outline" onClick={clear}><X className="h-4 w-4" /></Button>}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center justify-between gap-2">
            <CardTitle className="text-base">Akumulasi Bulan</CardTitle>
            <Input type="month" className="w-40" value={viewKey} onChange={(e) => setViewKey(e.target.value)} aria-label="Pilih bulan" />
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="rounded-md border p-3">
              <div className="text-2xl font-bold tabular-nums text-primary">{sum.hm}</div>
              <div className="text-xs text-muted-foreground">Total HM</div>
            </div>
            <div className="rounded-md border p-3">
              <div className="text-2xl font-bold tabular-nums">{sum.ot}</div>
              <div className="text-xs text-muted-foreground">Total Overtime (jam)</div>
            </div>
          </div>
          <Progress value={pct} />
          <p className="text-xs text-muted-foreground">
            {sum.hm >= TARGET_HM ? "Target 180 HM tercapai 🎉" : `Kurang ${(TARGET_HM - sum.hm).toFixed(1)} HM lagi menuju target 180`}
          </p>
          <div className="space-y-2">
            {sum.list.length === 0 && <p className="text-sm text-muted-foreground">Belum ada catatan di bulan ini.</p>}
            {sum.list.map((l) => (
              <div key={l.id} className="flex items-center justify-between rounded-md border p-2 text-sm">
                <div>
                  <div className="font-medium">{l.date.slice(8)}/{l.date.slice(5, 7)} • {l.unit || "-"}</div>
                  <div className="text-xs text-muted-foreground tabular-nums">
                    {l.hmAwal} → {l.hmAkhir} = {(l.hmAkhir - l.hmAwal).toFixed(1)} HM{l.ot ? ` • OT ${l.ot} jam` : ""}
                  </div>
                  {l.catatan && <div className="text-xs italic text-muted-foreground">📝 {l.catatan}</div>}
                </div>
                <div className="flex">
                  <Button size="icon" variant="ghost" aria-label="Edit" onClick={() => edit(l)}><Pencil className="h-4 w-4" /></Button>
                  <Button size="icon" variant="ghost" aria-label="Hapus" onClick={() => confirm("Hapus catatan ini?") && setLogs(logs.filter((x) => x.id !== l.id))}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
