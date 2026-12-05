import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { LogEntry } from "@/components/OperationLog";
import { downloadPdf } from "@/lib/pdf-download";

export type OperatorIdentity = { nama: string; nik: string; site: string; kru: number };

export async function exportOperationReport(
  logs: LogEntry[],
  key: string,
  operator: OperatorIdentity,
) {
  const [year, month] = key.split("-").map(Number);
  if (!year || !month || month > 12) return;
  const period = new Date(year, month - 1, 1).toLocaleDateString("id-ID", {
    month: "long",
    year: "numeric",
  });
  const entries = logs
    .filter((entry) => entry.date.startsWith(key))
    .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id);
  const totalHM = entries.reduce(
    (sum, entry) => sum + Math.max(0, entry.hmAkhir - entry.hmAwal),
    0,
  );
  const totalOT = entries.reduce((sum, entry) => sum + entry.ot, 0);
  const doc = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.text("REKAPITULASI HM & OVERTIME OPERATOR HD", 148.5, 16, { align: "center" });
  autoTable(doc, {
    startY: 22,
    body: [
      ["Nama", operator.nama || "-", "NIK", operator.nik || "-"],
      ["Site / Perusahaan", operator.site || "-", "Kru", String(operator.kru)],
      ["Periode", period, "Catatan", `${entries.length} catatan shift`],
    ],
    theme: "plain",
    styles: { fontSize: 10, cellPadding: 2, overflow: "linebreak" },
    columnStyles: {
      0: { cellWidth: 33, fontStyle: "bold" },
      1: { cellWidth: 125 },
      2: { cellWidth: 20, fontStyle: "bold" },
    },
    margin: { left: 12, right: 12 },
  });
  autoTable(doc, {
    head: [
      [
        "No",
        "Tanggal",
        "No Unit",
        "HM Awal",
        "HM Akhir",
        "Total HM",
        "Overtime (Jam)",
        "Keterangan Shift",
      ],
    ],
    body: entries.map((entry, index) => [
      index + 1,
      `${entry.date.slice(8)}/${entry.date.slice(5, 7)}/${entry.date.slice(0, 4)}`,
      entry.unit || "-",
      String(entry.hmAwal),
      String(entry.hmAkhir),
      Math.max(0, entry.hmAkhir - entry.hmAwal).toFixed(1),
      entry.ot.toFixed(1),
      entry.catatan || "-",
    ]),
    foot: [
      [
        { content: "TOTAL HM BULAN INI / TOTAL OVERTIME", colSpan: 5 },
        totalHM.toFixed(1),
        totalOT.toFixed(1),
        "",
      ],
    ],
    showFoot: "lastPage",
    theme: "grid",
    styles: { fontSize: 9, cellPadding: 2.5, overflow: "linebreak" },
    headStyles: { fontStyle: "bold" },
    footStyles: { fontStyle: "bold" },
    columnStyles: {
      0: { cellWidth: 10, halign: "center" },
      1: { cellWidth: 25, halign: "center" },
      2: { cellWidth: 30 },
      3: { cellWidth: 25, halign: "right" },
      4: { cellWidth: 25, halign: "right" },
      5: { cellWidth: 23, halign: "right" },
      6: { cellWidth: 30, halign: "right" },
    },
    margin: { left: 12, right: 12, bottom: 16 },
  });
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.text(`Rekap catatan operator - ${period}`, 12, 202);
    doc.text(`${page} / ${pages}`, 285, 202, { align: "right" });
  }
  await downloadPdf(
    doc,
    `Rekap-HM-Overtime-${key}-${(operator.nama || "operator").replace(/[^\p{L}\p{N}_-]+/gu, "_")}.pdf`,
  );
}
