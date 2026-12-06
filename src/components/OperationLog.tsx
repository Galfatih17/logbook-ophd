import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { ClipboardList, Pencil, Trash2, Sun, Moon, Save, X, FileDown } from "lucide-react";
import { getShift } from "@/components/RosterCalendar";
import { DateInput } from "@/components/DateInput";
import { exportOperationReport, type OperatorIdentity } from "@/lib/operation-report";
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

export type OperationLogEditRequest = {
  token: number;
  date: string;
  logId: number | null;
};

type KeyboardTarget = "unit" | "hmAwal" | "hmAkhir" | "ot" | "catatan";
type KeyboardMode = "numeric" | "qwerty";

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
  logs,
  setLogs,
  kru,
  defaultUnit,
  operator,
  editRequest,
  onEditRequestHandled,
}: {
  logs: LogEntry[];
  setLogs: (l: LogEntry[]) => void;
  kru: number;
  defaultUnit: string;
  operator: OperatorIdentity;
  editRequest: OperationLogEditRequest | null;
  onEditRequestHandled: () => void;
}) {
  const [editId, setEditId] = useState<number | null>(null);
  const [date, setDate] = useState(todayStr());
  const [unit, setUnit] = useState(defaultUnit);
  const [hmAwal, setHmAwal] = useState("");
  const [hmAkhir, setHmAkhir] = useState("");
  const [ot, setOt] = useState("");
  const [keyboardTarget, setKeyboardTarget] = useState<KeyboardTarget | null>(null);
  const [keyboardMode, setKeyboardMode] = useState<KeyboardMode>("numeric");
  const [keyboardOffset, setKeyboardOffset] = useState({ x: 0, y: 0 });
  const dragStart = useRef<{ x: number; y: number } | null>(null);
  const [catatan, setCatatan] = useState("");
  const [viewKey, setViewKey] = useState(monthKey());

  const n = (v: string) => {
    const x = parseFloat(v.replace(",", "."));
    return isFinite(x) ? x : 0;
  };
  const hmHari = Math.max(0, n(hmAkhir) - n(hmAwal));

  const keyboardValue =
    keyboardTarget === "unit"
      ? unit
      : keyboardTarget === "hmAwal"
        ? hmAwal
        : keyboardTarget === "hmAkhir"
          ? hmAkhir
          : keyboardTarget === "ot"
            ? ot
            : keyboardTarget === "catatan"
              ? catatan
              : "";

  const setKeyboardValue = (value: string) => {
    if (keyboardTarget === "unit") setUnit(value);
    if (keyboardTarget === "hmAwal") setHmAwal(value);
    if (keyboardTarget === "hmAkhir") setHmAkhir(value);
    if (keyboardTarget === "ot") setOt(value);
    if (keyboardTarget === "catatan") setCatatan(value);
  };

  const pressKeyboardKey = (key: string) => {
    if (!keyboardTarget) return;
    if (key === "⌫") {
      setKeyboardValue(keyboardValue.slice(0, -1));
      return;
    }
    if (key === "␠") {
      setKeyboardValue(`${keyboardValue} `);
      return;
    }
    if (keyboardMode === "numeric" && (key === "." || key === ",") && /[.,]/.test(keyboardValue)) {
      return;
    }
    setKeyboardValue(keyboardValue + key);
  };

  const openKeyboard = (target: KeyboardTarget) => {
    setKeyboardTarget(target);
    setKeyboardMode(target === "unit" || target === "catatan" ? "qwerty" : "numeric");
    setKeyboardOffset({ x: 0, y: 0 });
  };

  const qwertyRows = [
    ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"],
    ["a", "s", "d", "f", "g", "h", "j", "k", "l"],
    ["z", "x", "c", "v", "b", "n", "m"],
  ];
  const numericKeys = ["1", "2", "3", "4", "5", "6", "7", "8", "9", ".", "0", ","];
  const [y, m, d] = date.split("-").map(Number);
  const shift = y ? getShift(kru, y, m - 1, d) : "S";

  const key = viewKey || monthKey();
  const sum = useMemo(() => summarize(logs, key), [logs, key]);
  const pct = Math.min(100, (sum.hm / TARGET_HM) * 100);

  const clear = useCallback(() => {
    setEditId(null);
    setHmAwal("");
    setHmAkhir("");
    setOt("");
    setCatatan("");
    setDate(todayStr());
  }, []);

  const save = () => {
    if (!date || !hmAkhir) return;
    const entry: LogEntry = {
      id: editId ?? Date.now(),
      date,
      unit,
      hmAwal: n(hmAwal),
      hmAkhir: n(hmAkhir),
      ot: n(ot),
      catatan: catatan.trim() || undefined,
    };
    const next = editId ? logs.map((l) => (l.id === editId ? entry : l)) : [...logs, entry];
    setLogs(next.sort((a, b) => b.date.localeCompare(a.date)));
    clear();
  };

  const edit = useCallback((l: LogEntry) => {
    setEditId(l.id);
    setDate(l.date);
    setUnit(l.unit);
    setHmAwal(String(l.hmAwal));
    setHmAkhir(String(l.hmAkhir));
    setOt(l.ot ? String(l.ot) : "");
    setCatatan(l.catatan || "");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  useEffect(() => {
    if (!editRequest) return;
    const existing =
      editRequest.logId === null ? undefined : logs.find((log) => log.id === editRequest.logId);
    if (existing) {
      edit(existing);
    } else {
      clear();
      setDate(editRequest.date);
      setUnit(defaultUnit);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
    onEditRequestHandled();
  }, [editRequest, logs, defaultUnit, clear, edit, onEditRequestHandled]);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5 text-primary" />{" "}
            {editId ? "Edit Catatan" : "Catatan Harian"}
          </CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 gap-4">
          <div className="col-span-2 min-w-0 space-y-1.5">
            <Label htmlFor="shift-date" className="text-xs text-muted-foreground">
              Tanggal Shift
            </Label>
            <div className="relative">
              <DateInput
                id="shift-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="pr-36"
              />
              <span className="pointer-events-none absolute right-9 top-1/2 flex -translate-y-1/2 items-center gap-1 rounded bg-primary/15 px-1.5 py-0.5 text-[11px] font-semibold text-primary">
                {shift === "S" ? (
                  <Sun className="h-3 w-3" />
                ) : shift === "M" ? (
                  <Moon className="h-3 w-3" />
                ) : null}
                {shift === "S" ? "Siang" : shift === "M" ? "Malam" : "OFF"} • Kru {kru}
              </span>
            </div>
          </div>
          <div className="col-span-2 space-y-1.5">
            <Label className="text-xs text-muted-foreground">No Unit</Label>
            <Input
              inputMode="none"
              readOnly
              value={unit}
              onFocus={() => openKeyboard("unit")}
              onClick={() => openKeyboard("unit")}
              placeholder="misal HD-105"
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">HM Awal</Label>
            <Input
              type="text"
              inputMode="none"
              readOnly
              value={hmAwal}
              onFocus={() => openKeyboard("hmAwal")}
              onClick={() => openKeyboard("hmAwal")}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">HM Akhir</Label>
            <Input
              type="text"
              inputMode="none"
              readOnly
              value={hmAkhir}
              onFocus={() => openKeyboard("hmAkhir")}
              onClick={() => openKeyboard("hmAkhir")}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">HM Hari Ini</Label>
            <div className="flex h-9 items-center rounded-md border bg-primary/10 px-3 text-sm font-semibold text-primary tabular-nums">
              {hmHari.toFixed(1)} jam
            </div>
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs text-muted-foreground">Overtime Hari Ini (jam)</Label>
            <Input
              type="text"
              inputMode="none"
              readOnly
              value={ot}
              onFocus={() => openKeyboard("ot")}
              onClick={() => openKeyboard("ot")}
            />
          </div>
          <div className="col-span-2 space-y-1.5">
            <Label className="text-xs text-muted-foreground">Catatan Shift</Label>
            <Textarea
              rows={2}
              inputMode="none"
              readOnly
              value={catatan}
              onFocus={() => openKeyboard("catatan")}
              onClick={() => openKeyboard("catatan")}
              placeholder="misal: standby hujan 2 jam, breakdown, ganti unit…"
            />
          </div>
          <div className="col-span-2 flex gap-2">
            <Button className="flex-1" onClick={save}>
              <Save className="mr-2 h-4 w-4" /> Simpan
            </Button>
            {editId && (
              <Button variant="outline" onClick={clear}>
                <X className="h-4 w-4" />
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      <Card className="gap-3 py-4">
        <CardHeader className="px-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="text-base">Akumulasi Bulan</CardTitle>
            <div className="flex w-full flex-nowrap items-center gap-2 sm:w-auto">
              <DateInput
                type="month"
                className="w-44 min-w-0 flex-1 sm:flex-none"
                value={viewKey}
                onChange={(e) => setViewKey(e.target.value)}
                aria-label="Pilih bulan"
              />
              <Button
                size="sm"
                variant="outline"
                className="shrink-0 whitespace-nowrap px-2 sm:px-3"
                disabled={!sum.list.length}
                onClick={() => exportOperationReport(logs, key, operator)}
              >
                <FileDown className="h-4 w-4" />
                <span className="sm:hidden">Unduh PDF</span>
                <span className="hidden sm:inline">Download Rekap HM (PDF)</span>
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-3 px-4">
          <div className="overflow-hidden rounded-md border bg-muted/20">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 px-3 py-2">
              <div className="text-xs text-muted-foreground">
                Total HM{" "}
                <strong className="ml-1 text-base font-bold tabular-nums text-primary">
                  {sum.hm.toFixed(1)} HM
                </strong>
              </div>
              <div className="text-xs text-muted-foreground">
                Overtime{" "}
                <strong className="ml-1 text-base font-bold tabular-nums text-foreground">
                  {sum.ot.toFixed(1)} Jam OT
                </strong>
              </div>
              <p className="text-[11px] text-muted-foreground sm:ml-auto">
                {sum.hm >= TARGET_HM
                  ? `Target ${TARGET_HM} HM tercapai`
                  : `Sisa ${(TARGET_HM - sum.hm).toFixed(1)} HM lagi`}
              </p>
            </div>
            <Progress value={pct} className="h-1.5 rounded-none" />
          </div>
          <div
            className="overflow-x-auto rounded-md border"
            role="region"
            aria-label="Rekap logbook harian"
            tabIndex={0}
          >
            <table className="logbook-table w-full min-w-[780px] border-collapse text-xs">
              <caption className="sr-only">Rekap HM dan overtime bulan {key}</caption>
              <thead className="bg-muted text-muted-foreground">
                <tr>
                  {[
                    "Tgl",
                    "Unit",
                    "HM Awal",
                    "HM Akhir",
                    "Total HM",
                    "OT",
                    "Catatan / Keterangan",
                    "Aksi",
                  ].map((label) => (
                    <th
                      key={label}
                      scope="col"
                      className={`px-2 py-2 font-semibold ${["HM Awal", "HM Akhir", "Total HM", "OT"].includes(label) ? "text-right" : label === "Tgl" || label === "Aksi" ? "text-center" : "text-left"}`}
                    >
                      {label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {sum.list.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-3 py-6 text-center text-muted-foreground">
                      Belum ada catatan di bulan ini.
                    </td>
                  </tr>
                )}
                {sum.list.map((l) => (
                  <tr key={l.id} className="odd:bg-card even:bg-muted/30 hover:bg-accent/60">
                    <td className="whitespace-nowrap px-2 py-1.5 text-center tabular-nums">
                      {l.date.slice(8)}/{l.date.slice(5, 7)}
                    </td>
                    <td className="max-w-32 break-words px-2 py-1.5 font-medium">
                      {l.unit || "-"}
                    </td>
                    <td className="px-2 py-1.5 text-right font-mono tabular-nums">{l.hmAwal}</td>
                    <td className="px-2 py-1.5 text-right font-mono tabular-nums">{l.hmAkhir}</td>
                    <td className="px-2 py-1.5 text-right font-mono font-bold tabular-nums text-primary">
                      {Math.max(0, l.hmAkhir - l.hmAwal).toFixed(1)}
                    </td>
                    <td className="px-2 py-1.5 text-right font-mono tabular-nums">
                      {l.ot.toFixed(1)}
                    </td>
                    <td className="min-w-40 max-w-64 break-words px-2 py-1.5">
                      {l.catatan || "-"}
                    </td>
                    <td className="w-20 px-1 py-1">
                      <div className="flex justify-center">
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8"
                          title="Edit catatan"
                          aria-label="Edit"
                          onClick={() => edit(l)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8"
                          title="Hapus catatan"
                          aria-label="Hapus"
                          onClick={() =>
                            confirm("Hapus catatan ini?") &&
                            setLogs(logs.filter((x) => x.id !== l.id))
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
      {keyboardTarget && (
        <div
          className="fixed bottom-3 left-1/2 z-50 max-h-[75vh] w-[min(96vw,420px)] -translate-x-1/2 overflow-y-auto rounded-xl border bg-card p-2 shadow-2xl"
          style={{
            transform: `translate(calc(-50% + ${keyboardOffset.x}px), ${keyboardOffset.y}px)`,
          }}
          role="dialog"
          aria-label="Keyboard internal"
        >
          <div
            className="mb-2 flex cursor-move touch-none items-center justify-between rounded-lg bg-muted px-2 py-1.5 text-xs"
            onPointerDown={(event) => {
              event.currentTarget.setPointerCapture(event.pointerId);
              dragStart.current = {
                x: event.clientX - keyboardOffset.x,
                y: event.clientY - keyboardOffset.y,
              };
            }}
            onPointerMove={(event) => {
              if (!dragStart.current) return;
              setKeyboardOffset({
                x: event.clientX - dragStart.current.x,
                y: event.clientY - dragStart.current.y,
              });
            }}
            onPointerUp={() => {
              dragStart.current = null;
            }}
            onPointerCancel={() => {
              dragStart.current = null;
            }}
          >
            <span className="font-semibold">Keyboard Internal • Geser di sini</span>
            <Button
              type="button"
              size="sm"
              variant="ghost"
              className="h-6 px-2 text-xs"
              onClick={() => setKeyboardTarget(null)}
            >
              Tutup
            </Button>
          </div>
          <div className="mb-2 grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
            <Button
              type="button"
              size="sm"
              variant={keyboardMode === "qwerty" ? "default" : "ghost"}
              onClick={() => setKeyboardMode("qwerty")}
            >
              QWERTY
            </Button>
            <Button
              type="button"
              size="sm"
              variant={keyboardMode === "numeric" ? "default" : "ghost"}
              onClick={() => setKeyboardMode("numeric")}
            >
              Numeric
            </Button>
          </div>
          <div className="mb-2 min-h-8 rounded-md border bg-background px-2 py-1 text-right font-mono text-sm break-all">
            {keyboardValue || "_"}
          </div>
          {keyboardMode === "numeric" ? (
            <div className="grid grid-cols-4 gap-1.5">
              {numericKeys.map((key) => (
                <Button
                  key={key}
                  type="button"
                  variant="outline"
                  className="h-9 bg-background text-base"
                  onClick={() => pressKeyboardKey(key)}
                >
                  {key}
                </Button>
              ))}
              <Button
                type="button"
                variant="secondary"
                className="col-span-2 h-9"
                onClick={() => pressKeyboardKey("⌫")}
              >
                ⌫ Backspace
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="col-span-2 h-9"
                onClick={() => setKeyboardTarget(null)}
              >
                Selesai
              </Button>
            </div>
          ) : (
            <div className="space-y-1.5">
              {[["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"], ...qwertyRows].map(
                (row, index) => (
                  <div key={index} className="flex gap-1">
                    {row.map((key) => (
                      <Button
                        key={key}
                        type="button"
                        variant="outline"
                        className="h-8 min-w-0 flex-1 bg-background px-1 text-sm"
                        onClick={() => pressKeyboardKey(key)}
                      >
                        {key}
                      </Button>
                    ))}
                  </div>
                ),
              )}
              <div className="grid grid-cols-4 gap-1">
                <Button
                  type="button"
                  variant="outline"
                  className="col-span-2 h-8"
                  onClick={() => pressKeyboardKey("␠")}
                >
                  Spasi
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  className="h-8"
                  onClick={() => pressKeyboardKey("⌫")}
                >
                  ⌫
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-8"
                  onClick={() => setKeyboardTarget(null)}
                >
                  Selesai
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
