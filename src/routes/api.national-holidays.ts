import { createFileRoute } from "@tanstack/react-router";

const INDONESIA_HOLIDAY_FEED =
  "https://calendar.google.com/calendar/ical/id.indonesian%23holiday%40group.v.calendar.google.com/public/basic.ics";
const DAY_MS = 86_400_000;

type HolidayType = "Libur nasional" | "Cuti bersama";
type Holiday = {
  date: string;
  name: string;
  type: HolidayType;
  note: string;
};

// Feed Google belum lengkap untuk 2027; gunakan jadwal SKB resmi tahun tersebut.
// Sumber: https://setkab.go.id/en/govt-annnounces-2027-national-holidays-and-collective-leave-days/
const OFFICIAL_2027: Holiday[] = [
  { date: "2027-01-01", name: "Tahun Baru 2027", type: "Libur nasional", note: "" },
  {
    date: "2027-01-05",
    name: "Isra Mikraj Nabi Muhammad SAW 1448 H",
    type: "Libur nasional",
    note: "",
  },
  {
    date: "2027-02-05",
    name: "Cuti Bersama Tahun Baru Imlek 2578 Kongzili",
    type: "Cuti bersama",
    note: "",
  },
  { date: "2027-02-06", name: "Tahun Baru Imlek 2578 Kongzili", type: "Libur nasional", note: "" },
  {
    date: "2027-03-08",
    name: "Hari Suci Nyepi (Tahun Baru Saka 1949)",
    type: "Libur nasional",
    note: "",
  },
  { date: "2027-03-09", name: "Cuti Bersama Idulfitri 1448 H", type: "Cuti bersama", note: "" },
  {
    date: "2027-03-10",
    name: "Hari Raya Idulfitri 1448 H",
    type: "Libur nasional",
    note: "Tanggal Idulfitri mengikuti penetapan Menteri Agama.",
  },
  {
    date: "2027-03-11",
    name: "Hari Raya Idulfitri 1448 H",
    type: "Libur nasional",
    note: "Tanggal Idulfitri mengikuti penetapan Menteri Agama.",
  },
  { date: "2027-03-12", name: "Cuti Bersama Idulfitri 1448 H", type: "Cuti bersama", note: "" },
  { date: "2027-03-15", name: "Cuti Bersama Idulfitri 1448 H", type: "Cuti bersama", note: "" },
  { date: "2027-03-25", name: "Cuti Bersama Wafat Yesus Kristus", type: "Cuti bersama", note: "" },
  { date: "2027-03-26", name: "Wafat Yesus Kristus", type: "Libur nasional", note: "" },
  {
    date: "2027-03-28",
    name: "Hari Kebangkitan Yesus Kristus (Paskah)",
    type: "Libur nasional",
    note: "",
  },
  { date: "2027-05-01", name: "Hari Buruh Internasional", type: "Libur nasional", note: "" },
  { date: "2027-05-06", name: "Kenaikan Yesus Kristus", type: "Libur nasional", note: "" },
  {
    date: "2027-05-17",
    name: "Hari Raya Iduladha 1448 H",
    type: "Libur nasional",
    note: "Tanggal Iduladha mengikuti penetapan Menteri Agama.",
  },
  {
    date: "2027-05-18",
    name: "Cuti Bersama Iduladha 1448 H",
    type: "Cuti bersama",
    note: "Tanggal Iduladha mengikuti penetapan Menteri Agama.",
  },
  {
    date: "2027-05-19",
    name: "Cuti Bersama Hari Raya Waisak 2571 BE",
    type: "Cuti bersama",
    note: "",
  },
  { date: "2027-05-20", name: "Hari Raya Waisak 2571 BE", type: "Libur nasional", note: "" },
  { date: "2027-06-01", name: "Hari Lahir Pancasila", type: "Libur nasional", note: "" },
  { date: "2027-06-06", name: "Tahun Baru Islam 1449 H", type: "Libur nasional", note: "" },
  { date: "2027-08-15", name: "Maulid Nabi Muhammad SAW 1449 H", type: "Libur nasional", note: "" },
  {
    date: "2027-08-17",
    name: "Hari Kemerdekaan Republik Indonesia",
    type: "Libur nasional",
    note: "",
  },
  { date: "2027-12-24", name: "Cuti Bersama Hari Raya Natal", type: "Cuti bersama", note: "" },
  { date: "2027-12-25", name: "Hari Raya Natal", type: "Libur nasional", note: "" },
  {
    date: "2027-12-26",
    name: "Isra Mikraj Nabi Muhammad SAW 1449 H",
    type: "Libur nasional",
    note: "",
  },
];

function unescapeIcs(value: string) {
  return value
    .replace(/\\n/gi, "\n")
    .replace(/\\,/g, ",")
    .replace(/\\;/g, ";")
    .replace(/\\\\/g, "\\");
}

function getProperty(lines: string[], name: string) {
  const line = lines.find((value) => value.startsWith(`${name}:`) || value.startsWith(`${name};`));
  if (!line) return "";
  const separator = line.indexOf(":");
  return separator < 0 ? "" : line.slice(separator + 1).trim();
}

function toDateUtc(icsDate: string) {
  const match = /^(\d{4})(\d{2})(\d{2})/.exec(icsDate);
  if (!match) return null;
  return Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
}

function parseHolidays(calendar: string, year: number): Holiday[] {
  const unfolded = calendar.replace(/\r?\n[ \t]/g, "");
  const holidays = new Map<string, Holiday>();

  for (const event of unfolded.split("BEGIN:VEVENT").slice(1)) {
    const block = event.split("END:VEVENT", 1)[0] ?? "";
    const lines = block.split(/\r?\n/);
    const start = toDateUtc(getProperty(lines, "DTSTART"));
    if (start === null) continue;

    const name = unescapeIcs(getProperty(lines, "SUMMARY"));
    const description = unescapeIcs(getProperty(lines, "DESCRIPTION"));
    const lowerDescription = description.toLocaleLowerCase("id-ID");
    const isCollectiveLeave = /cuti bersama|joint holiday/i.test(name);
    if (!lowerDescription.includes("hari libur nasional") && !isCollectiveLeave) continue;

    const endValue = getProperty(lines, "DTEND");
    const end = endValue ? toDateUtc(endValue) : null;
    const stop = end !== null && end > start ? end : start + DAY_MS;
    const type: HolidayType = isCollectiveLeave ? "Cuti bersama" : "Libur nasional";
    const note = description
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line && !/^(hari libur nasional|cuti bersama)$/i.test(line))
      .join(" ");

    for (let date = start; date < stop; date += DAY_MS) {
      const isoDate = new Date(date).toISOString().slice(0, 10);
      if (Number(isoDate.slice(0, 4)) !== year) continue;
      holidays.set(`${isoDate}:${name}`, { date: isoDate, name, type, note });
    }
  }

  if (year === 2027) return OFFICIAL_2027;
  return [...holidays.values()].sort(
    (a, b) => a.date.localeCompare(b.date) || a.name.localeCompare(b.name),
  );
}

export const Route = createFileRoute("/api/national-holidays")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const year = Number(new URL(request.url).searchParams.get("year"));
        if (!Number.isInteger(year) || year < 2000 || year > 2100) {
          return new Response(JSON.stringify({ error: "Tahun kalender tidak valid." }), {
            status: 400,
            headers: { "content-type": "application/json; charset=utf-8" },
          });
        }

        try {
          let holidays: Holiday[];
          if (year === 2027) {
            holidays = OFFICIAL_2027;
          } else {
            const response = await fetch(INDONESIA_HOLIDAY_FEED, {
              headers: { accept: "text/calendar" },
              signal: AbortSignal.timeout(10_000),
            });
            if (!response.ok) throw new Error(`Calendar feed returned ${response.status}`);
            holidays = parseHolidays(await response.text(), year);
          }
          return new Response(JSON.stringify(holidays), {
            headers: {
              "content-type": "application/json; charset=utf-8",
              "cache-control": "public, max-age=0, s-maxage=21600, stale-while-revalidate=86400",
            },
          });
        } catch {
          return new Response(
            JSON.stringify({ error: "Kalender nasional belum dapat disinkronkan." }),
            {
              status: 502,
              headers: { "content-type": "application/json; charset=utf-8" },
            },
          );
        }
      },
    },
  },
});
