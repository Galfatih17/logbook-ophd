import { useEffect, useMemo, useRef, useState } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Trash2 } from "lucide-react";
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

const MONTHS = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];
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

type CalendarNote = { id: number; date: string; text: string };
type CalendarReminder = { id: number; date: string; text: string; time: string };
type DateActionView = "menu" | "note" | "reminder" | "leaveEnd" | "chooseLog";

function isCalendarNote(value: unknown): value is CalendarNote {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<CalendarNote>;
  return (
    typeof item.id === "number" && typeof item.date === "string" && typeof item.text === "string"
  );
}

function isCalendarReminder(value: unknown): value is CalendarReminder {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<CalendarReminder>;
  return (
    typeof item.id === "number" &&
    typeof item.date === "string" &&
    typeof item.text === "string" &&
    typeof item.time === "string"
  );
}

function readCalendarStorage<T>(key: string, isItem: (value: unknown) => value is T): T[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(key) || "[]");
    return Array.isArray(parsed) ? parsed.filter(isItem) : [];
  } catch {
    return [];
  }
}

function saveCalendarStorage<T>(key: string, value: T[]) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Tetap gunakan data selama sesi ini jika penyimpanan lokal tidak tersedia.
  }
}

function isNationalHoliday(value: unknown): value is NationalHoliday {
  if (!value || typeof value !== "object") return false;
  const item = value as Partial<NationalHoliday>;
  return (
    typeof item.date === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(item.date) &&
    typeof item.name === "string" &&
    (item.type === "Libur nasional" || item.type === "Cuti bersama") &&
    typeof item.note === "string"
  );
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

export function RosterCalendar({
  kru,
  setKru,
  cuti,
  setCuti,
  logs,
  onEditOperation,
}: {
  kru: number;
  setKru: (k: number) => void;
  cuti: Cuti[];
  setCuti: (c: Cuti[]) => void;
  logs: LogEntry[];
  onEditOperation: (date: string, logId: number | null) => void;
}) {
  const [sel, setSel] = useState("");
  const [calendarNotes, setCalendarNotes] = useState<CalendarNote[]>([]);
  const [calendarReminders, setCalendarReminders] = useState<CalendarReminder[]>([]);
  const [pendingCutiStart, setPendingCutiStart] = useState<string | null>(null);
  const [actionDate, setActionDate] = useState<string | null>(null);
  const [actionView, setActionView] = useState<DateActionView>("menu");
  const [actionText, setActionText] = useState("");
  const [actionTime, setActionTime] = useState("");
  const [actionError, setActionError] = useState("");
  const pressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const longPressTriggered = useRef(false);
  const [today, setToday] = useState<Date | null>(null);
  const [ym, setYm] = useState({ y: 2026, m: 9 });
  const [nationalHolidays, setNationalHolidays] = useState<NationalHoliday[]>([]);
  const [holidaySync, setHolidaySync] = useState<
    "syncing" | "cached" | "synced" | "offline" | "error"
  >("syncing");

  useEffect(() => {
    setCalendarNotes(readCalendarStorage("calendar-notes", isCalendarNote));
    setCalendarReminders(readCalendarStorage("calendar-reminders", isCalendarReminder));
    try {
      const savedStart = localStorage.getItem("calendar-pending-cuti-start");
      if (savedStart && /^\d{4}-\d{2}-\d{2}$/.test(savedStart)) setPendingCutiStart(savedStart);
    } catch {
      // Penyimpanan lokal mungkin tidak tersedia di mode privat tertentu.
    }
  }, []);

  useEffect(
    () => () => {
      if (pressTimer.current !== null) clearTimeout(pressTimer.current);
    },
    [],
  );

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
    return Array.from({ length: count }, (_, i) => ({
      d: i + 1,
      s: getShift(kru, ym.y, ym.m, i + 1),
    }));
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
  const siang = days.filter((x) => x.s === "S").length;
  const malam = days.filter((x) => x.s === "M").length;

  const label = (s: Shift) => (s === "S" ? "Siang" : s === "M" ? "Malam" : "OFF");
  const shiftMonth = (delta: number) =>
    setYm(({ y, m }) => {
      const dt = new Date(y, m + delta, 1);
      return { y: dt.getFullYear(), m: dt.getMonth() };
    });

  const cancelLongPress = () => {
    if (pressTimer.current !== null) {
      clearTimeout(pressTimer.current);
      pressTimer.current = null;
    }
  };
  const openDateActions = (date: string) => {
    setSel(date);
    setActionDate(date);
    setActionView("menu");
    setActionText("");
    setActionTime("");
    setActionError("");
  };
  const closeDateActions = () => {
    cancelLongPress();
    setActionDate(null);
    setActionView("menu");
    setActionText("");
    setActionTime("");
    setActionError("");
  };
  const startLongPress = (date: string) => {
    cancelLongPress();
    longPressTriggered.current = false;
    pressTimer.current = setTimeout(() => {
      pressTimer.current = null;
      longPressTriggered.current = true;
      openDateActions(date);
    }, 550);
  };
  const selectDate = (date: string) => {
    if (longPressTriggered.current) {
      longPressTriggered.current = false;
      return;
    }
    setSel(date);
  };
  const saveNote = () => {
    const text = actionText.trim();
    if (!actionDate || !text) {
      setActionError("Isi catatan terlebih dahulu.");
      return;
    }
    const next = [...calendarNotes, { id: Date.now(), date: actionDate, text }];
    setCalendarNotes(next);
    saveCalendarStorage("calendar-notes", next);
    closeDateActions();
  };
  const saveReminder = () => {
    const text = actionText.trim();
    if (!actionDate || !text) {
      setActionError("Isi keterangan pengingat terlebih dahulu.");
      return;
    }
    const next = [
      ...calendarReminders,
      { id: Date.now(), date: actionDate, text, time: actionTime },
    ];
    setCalendarReminders(next);
    saveCalendarStorage("calendar-reminders", next);
    closeDateActions();
  };
  const beginCuti = () => {
    if (!actionDate) return;
    setPendingCutiStart(actionDate);
    try {
      localStorage.setItem("calendar-pending-cuti-start", actionDate);
    } catch {
      // Tetap simpan pilihan awal selama kalender terbuka.
    }
    closeDateActions();
  };
  const cancelCutiStart = () => {
    setPendingCutiStart(null);
    try {
      localStorage.removeItem("calendar-pending-cuti-start");
    } catch {
      // Tidak ada tindakan tambahan jika penyimpanan lokal tidak tersedia.
    }
  };
  const saveCutiRange = () => {
    if (!actionDate || !pendingCutiStart) return;
    if (pendingCutiStart > actionDate) {
      setActionError("Tanggal akhir cuti harus sama atau setelah tanggal awal.");
      return;
    }
    const overlapping = cuti.some(
      (item) => pendingCutiStart <= item.end && actionDate >= item.start,
    );
    if (overlapping) {
      setActionError("Rentang tanggal ini bertumpuk dengan cuti yang sudah tersimpan.");
      return;
    }
    const next = [
      ...cuti,
      {
        id: Date.now(),
        start: pendingCutiStart,
        end: actionDate,
        alasan: actionText.trim() || "Cuti",
      },
    ].sort((a, b) => a.start.localeCompare(b.start));
    setCuti(next);
    cancelCutiStart();
    closeDateActions();
  };
  const logsOnActionDate = actionDate ? logs.filter((log) => log.date === actionDate) : [];
  const openOperationEditor = (logId: number | null) => {
    if (!actionDate) return;
    onEditOperation(actionDate, logId);
    closeDateActions();
  };

  return (
    <Card>
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-3 space-y-0">
        <CardTitle className="flex items-center gap-2">
          <CalendarDays className="h-5 w-5 text-primary" /> Kalender Roster Kru
        </CardTitle>
        <div className="flex shrink-0 items-center">
          <Select value={String(kru)} onValueChange={(v) => setKru(Number(v))}>
            <SelectTrigger className="w-28">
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
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between">
          <Button variant="ghost" size="icon" onClick={() => shiftMonth(-1)}>
            <ChevronLeft />
          </Button>
          <span className="font-semibold">
            {MONTHS[ym.m]} {ym.y}
          </span>
          <Button variant="ghost" size="icon" onClick={() => shiftMonth(1)}>
            <ChevronRight />
          </Button>
        </div>

        <div
          className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted-foreground"
          aria-live="polite"
        >
          <span className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-red-500" /> Libur nasional / cuti bersama
          </span>
          <span>
            {holidaySync === "syncing"
              ? "Menyinkronkan kalender…"
              : holidaySync === "cached"
                ? "Memuat ulang data tersimpan…"
                : holidaySync === "synced"
                  ? "Kalender nasional diperbarui"
                  : holidaySync === "offline"
                    ? "Menggunakan data tersimpan (offline)"
                    : "Kalender nasional belum dapat dimuat"}
          </span>
        </div>

        {pendingCutiStart && (
          <div
            className="flex items-center justify-between gap-2 rounded-md border border-emerald-600/40 bg-emerald-600/10 p-2 text-xs"
            role="status"
          >
            <span>
              Awal cuti dipilih:{" "}
              <b>
                {new Date(`${pendingCutiStart}T00:00:00`).toLocaleDateString("id-ID", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </b>
              . Tekan dan tahan tanggal akhir.
            </span>
            <Button type="button" variant="ghost" size="sm" onClick={cancelCutiStart}>
              Batal
            </Button>
          </div>
        )}

        <div className="grid grid-cols-7 gap-1 text-center text-xs">
          {DAYS.map((d) => (
            <div key={d} className="font-medium text-muted-foreground">
              {d}
            </div>
          ))}
          {Array.from({ length: firstDow }).map((_, i) => (
            <div key={`e${i}`} />
          ))}
          {days.map(({ d, s }) => {
            const isToday =
              today &&
              today.getFullYear() === ym.y &&
              today.getMonth() === ym.m &&
              today.getDate() === d;
            const c = isCuti(cuti, ym.y, ym.m, d);
            const key = ds(ym.y, ym.m, d);
            const hasLog = logs.some((l) => l.date === key);
            const hasHoliday = holidaysByDate.has(key);
            const hasAnnotation =
              calendarNotes.some((note) => note.date === key) ||
              calendarReminders.some((reminder) => reminder.date === key);
            const cls = c
              ? "bg-emerald-600 text-white"
              : s === "OFF"
                ? "bg-primary text-primary-foreground"
                : s === "M"
                  ? "bg-secondary text-secondary-foreground"
                  : "bg-card";
            return (
              <button
                type="button"
                key={d}
                onPointerDown={(event) => {
                  if (event.button === 0) startLongPress(key);
                }}
                onPointerUp={cancelLongPress}
                onPointerLeave={cancelLongPress}
                onPointerCancel={cancelLongPress}
                onContextMenu={(event) => {
                  event.preventDefault();
                  cancelLongPress();
                  if (!longPressTriggered.current) openDateActions(key);
                }}
                onClick={() => selectDate(key)}
                onDoubleClick={(event) => {
                  event.preventDefault();
                  cancelLongPress();
                  longPressTriggered.current = false;
                  openDateActions(key);
                }}
                aria-label={`${key}${hasHoliday ? ", libur nasional atau cuti bersama" : ""}${hasLog ? ", ada logbook Operation" : ""}${hasAnnotation ? ", ada catatan atau pengingat" : ""}`}
                style={{
                  touchAction: "manipulation",
                  userSelect: "none",
                  WebkitTouchCallout: "none",
                }}
                className={`relative flex flex-col select-none items-center rounded-md border py-1 ${hasHoliday ? "border-2 border-red-500" : ""} ${cls} ${sel === key ? "ring-2 ring-foreground" : isToday ? "ring-2 ring-primary" : ""}`}
              >
                <span className="font-semibold">{d}</span>
                {c ? (
                  <span className="text-[9px] font-bold">CUTI</span>
                ) : s === "S" ? (
                  <Sun className="h-3 w-3" />
                ) : s === "M" ? (
                  <Moon className="h-3 w-3" />
                ) : (
                  <span className="text-[9px] font-bold">OFF</span>
                )}
                {hasHoliday && (
                  <span className="absolute left-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-red-500 ring-1 ring-background" />
                )}
                {hasLog && (
                  <span className="absolute right-0.5 top-0.5 h-1.5 w-1.5 rounded-full bg-primary" />
                )}
                {hasAnnotation && (
                  <span className="absolute bottom-0.5 left-1/2 h-1.5 w-1.5 -translate-x-1/2 rounded-full bg-violet-500 ring-1 ring-background" />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>
            Siang {siang} • Malam {malam} • Kerja {kerja} hari
            {cutiBulan ? ` (termasuk ${cutiBulan} hari cuti)` : ""}
          </span>
        </div>

        {sel &&
          (() => {
            const [sy, sm, sd] = sel.split("-").map(Number);
            const s = getShift(kru, sy, sm - 1, sd);
            const c = isCuti(cuti, sy, sm - 1, sd);
            const dayLogs = logs.filter((l) => l.date === sel);
            const dayHolidays = holidaysByDate.get(sel) ?? [];
            const dayNotes = calendarNotes.filter((note) => note.date === sel);
            const dayReminders = calendarReminders.filter((reminder) => reminder.date === sel);
            return (
              <div className="space-y-2 rounded-md border p-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <b>
                    {new Date(sy, sm - 1, sd).toLocaleDateString("id-ID", {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                  </b>
                  <span className="flex items-center gap-1 rounded bg-primary/15 px-2 py-0.5 text-xs font-semibold text-primary">
                    {s === "S" ? (
                      <Sun className="h-3 w-3" />
                    ) : s === "M" ? (
                      <Moon className="h-3 w-3" />
                    ) : null}
                    {label(s)}
                  </span>
                </div>
                {dayHolidays.length > 0 && (
                  <div
                    className="space-y-1 rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-xs text-amber-900 dark:text-amber-200"
                    role="note"
                  >
                    {dayHolidays.map((holiday) => (
                      <div key={`${holiday.date}-${holiday.name}`}>
                        <div className="font-semibold">
                          {holiday.type}: {holiday.name}
                        </div>
                        {holiday.note && (
                          <div className="mt-0.5 text-[11px] opacity-80">{holiday.note}</div>
                        )}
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
                            Catatan HM:{" "}
                            <b className="text-primary tabular-nums">
                              {log.hmAwal}–{log.hmAkhir} ({hm.toFixed(1)} jam)
                            </b>
                          </div>
                          <div>
                            Catatan overtime:{" "}
                            <b className="tabular-nums">{log.ot.toFixed(1)} jam</b>
                          </div>
                          <div className="break-words text-muted-foreground">
                            Catatan keterangan: {log.catatan || "Tidak ada keterangan"}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="text-xs text-muted-foreground">
                    Belum ada catatan HM di tanggal ini.
                  </div>
                )}
                {dayNotes.map((note) => (
                  <div
                    key={note.id}
                    className="flex items-start justify-between gap-2 rounded-md border border-violet-500/30 bg-violet-500/5 p-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold">Catatan kalender</div>
                      <div className="break-words text-muted-foreground">{note.text}</div>
                    </div>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label="Hapus catatan kalender"
                      onClick={() => {
                        const next = calendarNotes.filter((item) => item.id !== note.id);
                        setCalendarNotes(next);
                        saveCalendarStorage("calendar-notes", next);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
                {dayReminders.map((reminder) => (
                  <div
                    key={reminder.id}
                    className="flex items-start justify-between gap-2 rounded-md border border-sky-500/30 bg-sky-500/5 p-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold">
                        Pengingat{reminder.time ? ` • ${reminder.time}` : ""}
                      </div>
                      <div className="break-words text-muted-foreground">{reminder.text}</div>
                    </div>
                    <Button
                      type="button"
                      size="icon"
                      variant="ghost"
                      aria-label="Hapus pengingat"
                      onClick={() => {
                        const next = calendarReminders.filter((item) => item.id !== reminder.id);
                        setCalendarReminders(next);
                        saveCalendarStorage("calendar-reminders", next);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                ))}
                {c && (
                  <div className="flex items-center justify-between rounded-md border border-emerald-600/40 bg-emerald-600/10 p-2">
                    <div>
                      <div className="font-medium">CUTI: {c.alasan}</div>
                      <div className="text-xs text-muted-foreground">
                        {c.start}
                        {c.end !== c.start ? ` s/d ${c.end}` : ""}
                      </div>
                    </div>
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Hapus cuti"
                      onClick={() => setCuti(cuti.filter((x) => x.id !== c.id))}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                )}
                {c && (
                  <p className="text-[11px] text-muted-foreground">
                    Hari cuti tetap dibayar uang hadir dan tidak dihitung absen.
                  </p>
                )}
              </div>
            );
          })()}

        <Dialog
          open={Boolean(actionDate)}
          onOpenChange={(open) => {
            if (!open) closeDateActions();
          }}
        >
          <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-sm">
            <DialogHeader>
              <DialogTitle>
                {actionView === "note"
                  ? "Tambah catatan"
                  : actionView === "reminder"
                    ? "Tambah pengingat"
                    : actionView === "leaveEnd"
                      ? "Akhir cuti"
                      : actionView === "chooseLog"
                        ? "Pilih logbook Operation"
                        : "Pilihan tanggal"}
              </DialogTitle>
              <DialogDescription>
                {actionDate && (
                  <>
                    Tanggal{" "}
                    {new Date(`${actionDate}T00:00:00`).toLocaleDateString("id-ID", {
                      weekday: "long",
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                    .
                  </>
                )}
                {actionView === "reminder" && " Pengingat disimpan di kalender pada perangkat ini."}
              </DialogDescription>
            </DialogHeader>

            {actionDate && actionView === "menu" && (
              <div className="grid gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="justify-start"
                  onClick={() => {
                    setActionView("note");
                    setActionError("");
                  }}
                >
                  Tambah catatan
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="justify-start"
                  onClick={() => {
                    if (logsOnActionDate.length > 1) setActionView("chooseLog");
                    else openOperationEditor(logsOnActionDate[0]?.id ?? null);
                  }}
                >
                  Edit logbook Operation
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="justify-start"
                  onClick={() => {
                    setActionView("reminder");
                    setActionError("");
                  }}
                >
                  Tambah pengingat
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="justify-start"
                  onClick={beginCuti}
                >
                  Awal cuti
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="justify-start"
                  disabled={!pendingCutiStart}
                  onClick={() => {
                    setActionText("");
                    setActionError("");
                    setActionView("leaveEnd");
                  }}
                >
                  Akhir cuti
                </Button>
                {pendingCutiStart && (
                  <p className="text-xs text-muted-foreground">
                    Awal cuti:{" "}
                    {new Date(`${pendingCutiStart}T00:00:00`).toLocaleDateString("id-ID", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                  </p>
                )}
              </div>
            )}

            {actionDate && actionView === "chooseLog" && (
              <div className="grid gap-2">
                {logsOnActionDate.map((log) => (
                  <Button
                    key={log.id}
                    type="button"
                    variant="outline"
                    className="h-auto justify-start whitespace-normal py-2 text-left"
                    onClick={() => openOperationEditor(log.id)}
                  >
                    {log.unit ? `Unit ${log.unit} • ` : ""}HM {log.hmAwal}–{log.hmAkhir} • OT{" "}
                    {log.ot.toFixed(1)} jam
                  </Button>
                ))}
                <Button type="button" variant="ghost" onClick={() => setActionView("menu")}>
                  Kembali
                </Button>
              </div>
            )}

            {(actionView === "note" || actionView === "reminder") && (
              <div className="space-y-3">
                <Textarea
                  autoFocus
                  value={actionText}
                  onChange={(event) => setActionText(event.target.value)}
                  placeholder={
                    actionView === "note"
                      ? "Tulis catatan untuk tanggal ini"
                      : "Apa yang perlu diingat?"
                  }
                  aria-label={actionView === "note" ? "Catatan kalender" : "Keterangan pengingat"}
                />
                {actionView === "reminder" && (
                  <Input
                    type="time"
                    value={actionTime}
                    onChange={(event) => setActionTime(event.target.value)}
                    aria-label="Waktu pengingat (opsional)"
                  />
                )}
                {actionError && (
                  <p className="text-xs text-destructive" role="alert">
                    {actionError}
                  </p>
                )}
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setActionView("menu")}>
                    Kembali
                  </Button>
                  <Button type="button" onClick={actionView === "note" ? saveNote : saveReminder}>
                    Simpan
                  </Button>
                </DialogFooter>
              </div>
            )}

            {actionView === "leaveEnd" && (
              <div className="space-y-3">
                <p className="text-sm">
                  Rentang:{" "}
                  {pendingCutiStart &&
                    new Date(`${pendingCutiStart}T00:00:00`).toLocaleDateString("id-ID", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}{" "}
                  sampai{" "}
                  {actionDate &&
                    new Date(`${actionDate}T00:00:00`).toLocaleDateString("id-ID", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })}
                </p>
                <Input
                  autoFocus
                  value={actionText}
                  onChange={(event) => setActionText(event.target.value)}
                  placeholder="Keterangan cuti (opsional)"
                  aria-label="Keterangan cuti"
                />
                {actionError && (
                  <p className="text-xs text-destructive" role="alert">
                    {actionError}
                  </p>
                )}
                <DialogFooter>
                  <Button type="button" variant="outline" onClick={() => setActionView("menu")}>
                    Kembali
                  </Button>
                  <Button type="button" onClick={saveCutiRange}>
                    Simpan rentang cuti
                  </Button>
                </DialogFooter>
              </div>
            )}
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
