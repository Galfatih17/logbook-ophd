import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";
import type { buildPayrollResult } from "./payroll-estimate";
import { downloadPdf } from "./pdf-download";

type PayrollResult = ReturnType<typeof buildPayrollResult>;
type RGB = [number, number, number];
type PdfCellStyle = {
  fillColor?: RGB;
  textColor?: RGB;
  fontStyle?: "normal" | "bold" | "italic" | "bolditalic";
};
type PdfCell = string | { content: string; styles?: PdfCellStyle };
type PdfLine = { label: string; value: number };

const NAVY: RGB = [26, 57, 82];
const BLUE: RGB = [215, 234, 244];
const PALE_BLUE: RGB = [238, 247, 251];
const GRID: RGB = [105, 133, 149];
const TEXT: RGB = [35, 48, 56];
const MARGIN = 8;

function amount(value: number): string {
  return value === 0 ? "-" : Math.round(value).toLocaleString("id-ID");
}

function labelCell(content: string): PdfCell {
  return { content, styles: { fillColor: PALE_BLUE, textColor: NAVY, fontStyle: "bold" } };
}

function valueCell(content: string): PdfCell {
  return { content, styles: { textColor: TEXT } };
}

function groupCell(content: string): PdfCell {
  return { content, styles: { fillColor: BLUE, textColor: NAVY, fontStyle: "bold" } };
}

function subtotalCell(content: string): PdfCell {
  return { content, styles: { fillColor: PALE_BLUE, textColor: NAVY, fontStyle: "bold" } };
}

function wordsBelowThousand(value: number): string {
  const units = [
    "",
    "satu",
    "dua",
    "tiga",
    "empat",
    "lima",
    "enam",
    "tujuh",
    "delapan",
    "sembilan",
    "sepuluh",
    "sebelas",
  ];
  if (value < 12) return units[value];
  if (value < 20) return `${units[value - 10]} belas`;
  if (value < 100) {
    const remainder = value % 10;
    return `${units[Math.floor(value / 10)]} puluh${remainder ? ` ${units[remainder]}` : ""}`;
  }
  if (value < 200) return `seratus${value > 100 ? ` ${wordsBelowThousand(value - 100)}` : ""}`;
  if (value < 1000) {
    const remainder = value % 100;
    return `${units[Math.floor(value / 100)]} ratus${remainder ? ` ${wordsBelowThousand(remainder)}` : ""}`;
  }
  return "";
}

function terbilang(value: number): string {
  const n = Math.floor(Math.abs(value));
  if (n === 0) return "nol rupiah";
  const spell = (part: number): string => {
    if (part < 1000) return wordsBelowThousand(part);
    if (part < 2000) return `seribu${part > 1000 ? ` ${spell(part - 1000)}` : ""}`;
    if (part < 1_000_000) {
      const remainder = part % 1000;
      return `${spell(Math.floor(part / 1000))} ribu${remainder ? ` ${spell(remainder)}` : ""}`;
    }
    if (part < 1_000_000_000) {
      const remainder = part % 1_000_000;
      return `${spell(Math.floor(part / 1_000_000))} juta${remainder ? ` ${spell(remainder)}` : ""}`;
    }
    if (part < 1_000_000_000_000) {
      const remainder = part % 1_000_000_000;
      return `${spell(Math.floor(part / 1_000_000_000))} miliar${remainder ? ` ${spell(remainder)}` : ""}`;
    }
    const remainder = part % 1_000_000_000_000;
    return `${spell(Math.floor(part / 1_000_000_000_000))} triliun${remainder ? ` ${spell(remainder)}` : ""}`;
  };
  return `${value < 0 ? "minus " : ""}${spell(n)} rupiah`;
}

function pairGroup(
  rows: PdfCell[][],
  leftTitle: string,
  leftLines: PdfLine[],
  rightTitle: string,
  rightLines: PdfLine[],
  leftSubtotal: number,
  rightSubtotal: number,
  leftSubtotalLabel: string,
  rightSubtotalLabel: string,
) {
  rows.push([groupCell(leftTitle), "", groupCell(rightTitle), ""]);
  const length = Math.max(leftLines.length, rightLines.length);
  for (let i = 0; i < length; i++) {
    const left = leftLines[i];
    const right = rightLines[i];
    rows.push([
      left?.label ?? "",
      left ? amount(left.value) : "",
      right?.label ?? "",
      right ? amount(right.value) : "",
    ]);
  }
  rows.push([
    subtotalCell(leftSubtotalLabel),
    subtotalCell(amount(leftSubtotal)),
    subtotalCell(rightSubtotalLabel),
    subtotalCell(amount(rightSubtotal)),
  ]);
}

export function createPayrollEstimatePdf(result: PayrollResult, createdAt = new Date()): jsPDF {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4", compress: true });
  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const contentWidth = pageWidth - MARGIN * 2;
  const dateText = createdAt.toLocaleDateString("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
  const periodText = createdAt.toLocaleDateString("id-ID", { month: "long", year: "numeric" });
  const timeText = createdAt.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
  const section = (title: string, y: number): number => {
    doc.setFillColor(...BLUE);
    doc.setDrawColor(...GRID);
    doc.setLineWidth(0.15);
    doc.rect(MARGIN, y, contentWidth, 4.3, "FD");
    doc.setFont("helvetica", "bold");
    doc.setTextColor(...NAVY);
    doc.setFontSize(7);
    doc.text(title, MARGIN + 1.5, y + 3);
    return y + 4.3;
  };
  const infoStyles = {
    font: "helvetica",
    fontSize: 6.4,
    cellPadding: { top: 1.1, right: 1.1, bottom: 1.1, left: 1.1 },
    lineColor: GRID,
    lineWidth: 0.12,
    textColor: TEXT,
    minCellHeight: 4.4,
    overflow: "linebreak" as const,
  };

  doc.setProperties({
    title: `Rincian Gaji dan PPh 21 - ${result.form.nama || "Operator"}`,
    subject: "Estimasi gaji dan rincian perhitungan PPh 21",
    author: "Logbook OPHD",
  });
  doc.setTextColor(...NAVY);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(15);
  doc.text("ESTIMASI GAJI & PPh 21", MARGIN, 13);
  doc.setFontSize(5.8);
  doc.setFont("helvetica", "normal");
  doc.text("LOGBOOK OPHD - RINCIAN PERHITUNGAN", MARGIN, 16.5);
  doc.setTextColor(...TEXT);
  doc.setFontSize(5.5);
  doc.text(`Periode: ${periodText}  -  Dibuat: ${dateText}, ${timeText}`, pageWidth - MARGIN, 11, {
    align: "right",
  });
  doc.setDrawColor(...NAVY);
  doc.setLineWidth(0.4);
  doc.line(MARGIN, 19, pageWidth - MARGIN, 19);

  let y = section("IDENTITAS", 21);
  autoTable(doc, {
    startY: y,
    body: [
      [
        labelCell("Nama"),
        valueCell(result.form.nama || "-"),
        labelCell("Status PTKP (PPh Pasal 21)"),
        valueCell(result.form.status),
      ],
      [
        labelCell("NIP / Gol-Grade / Jabatan"),
        valueCell(result.form.nik || "-"),
        labelCell("Kategori TER"),
        valueCell(result.ter.kategori),
      ],
      [
        labelCell("Departemen / Shift"),
        valueCell(
          [
            result.form.site || result.form.unit || "-",
            result.form.kru ? `Kru ${result.form.kru}` : "",
          ]
            .filter(Boolean)
            .join(" / "),
        ),
        labelCell("Tarif TER"),
        valueCell(`${result.ter.tarif.toFixed(2).replace(".", ",")}%`),
      ],
    ],
    theme: "grid",
    styles: infoStyles,
    columnStyles: {
      0: { cellWidth: 31 },
      1: { cellWidth: 63 },
      2: { cellWidth: 47 },
      3: { cellWidth: 53 },
    },
    margin: { left: MARGIN, right: MARGIN },
  });
  y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 1.1;

  y = section("KONSTANTA UPAH", y);
  autoTable(doc, {
    startY: y,
    body: [
      [
        labelCell("Upah Pokok"),
        labelCell("Tunjangan Jabatan (Per bulan)"),
        labelCell("Tunjangan Tidak Tetap (Per hari)"),
        labelCell("Tarif pajak natura / gross-up"),
      ],
      [
        valueCell(amount(result.gajiPokok)),
        valueCell(amount(Number(result.form.tunjJabatan) || 0)),
        valueCell(amount(result.uangHadirPerHari)),
        valueCell("15%"),
      ],
    ],
    theme: "grid",
    styles: infoStyles,
    columnStyles: {
      0: { cellWidth: 48.5 },
      1: { cellWidth: 48.5 },
      2: { cellWidth: 48.5 },
      3: { cellWidth: 48.5 },
    },
    margin: { left: MARGIN, right: MARGIN },
  });
  y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 1.1;

  y = section("ABSENSI", y);
  const attendance = [
    ["Hadir (H)", result.form.hadir],
    ["Sakit (S1)", result.form.sakitS1],
    ["Cuti (CT)", result.form.cuti],
    ["Sakit Berkepanjangan (S2)", result.form.sakitS2],
    ["Off (OFF)", result.form.off],
    ["Mangkir (M)", result.form.mangkir],
    ["Izin Berupah (I1)", result.form.izinBerupah],
    ["Izin Tanpa Upah (I)", result.form.izinTanpaUpah],
    ["Karantina (KR)", result.form.karantina],
    ["Skorsing (SK)", result.form.skorsing],
  ];
  const attendanceRows: PdfCell[][] = [];
  for (let i = 0; i < attendance.length; i += 2) {
    const [leftLabel, leftValue] = attendance[i];
    const [rightLabel, rightValue] = attendance[i + 1];
    attendanceRows.push([
      labelCell(leftLabel),
      valueCell(`${leftValue || "0"} hari`),
      labelCell(rightLabel),
      valueCell(`${rightValue || "0"} hari`),
    ]);
  }
  autoTable(doc, {
    startY: y,
    body: attendanceRows,
    theme: "grid",
    styles: infoStyles,
    columnStyles: {
      0: { cellWidth: 36 },
      1: { cellWidth: 57 },
      2: { cellWidth: 45 },
      3: { cellWidth: 56 },
    },
    margin: { left: MARGIN, right: MARGIN },
  });
  y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 1.5;

  const income1Lines = result.income1Lines.map((line) => {
    let label = line.label;
    if (label === "Tunjangan Tidak Tetap") label += ` (${result.hadir + result.cuti} hari)`;
    if (label === "Upah Kerja Lembur") label += ` (${amount(result.jamOT)} jam)`;
    if (label === "Insentif Best Operator / Pengawas") label = "Insentif Best Operator";
    return { label, value: line.value };
  });
  const income1Deductions: PdfLine[] = [
    { label: "PPh Pasal 21", value: result.pph21PotonganUtama },
    { label: "Iuran BPJS TK (JHT) dari Karyawan - 2%", value: result.bpjsEmployee.jht },
    { label: "Iuran BPJS TK (JP) dari Karyawan - 1%", value: result.bpjsEmployee.jp },
    { label: "Iuran BPJS Kes dari Karyawan - 1%", value: result.bpjsEmployee.kesehatan },
    ...result.otherDeductions,
  ];
  const income2Deductions = result.income2Offsets;
  const income3Deductions = result.income3TaxLines;
  const mainRows: PdfCell[][] = [];
  pairGroup(
    mainRows,
    "Pendapatan 1 :",
    income1Lines,
    "Potongan Pendapatan 1",
    income1Deductions,
    result.income1,
    result.pph21PotonganUtama + result.employeeBpjsTotal + result.otherDeductionsTotal,
    "Sub Total (Gross)",
    "Sub Total Potongan 1",
  );
  pairGroup(
    mainRows,
    "Pendapatan 2 : (Natura)",
    result.income2Lines,
    "Potongan Pendapatan 2 (Natura)",
    income2Deductions,
    result.income2,
    result.income2OffsetTotal,
    "Sub Total Pendapatan 2",
    "Sub Total Potongan 2",
  );
  pairGroup(
    mainRows,
    "Pendapatan 3 : (Bantuan & Bonus)",
    result.income3Lines,
    "Potongan Pendapatan 3",
    income3Deductions,
    result.income3,
    result.income3Tax,
    "Sub Total Pendapatan 3",
    "Sub Total Potongan 3",
  );
  mainRows.push([
    groupCell("TOTAL PENDAPATAN"),
    groupCell(amount(result.bruto)),
    groupCell("TOTAL POTONGAN"),
    groupCell(amount(result.totalPotongan)),
  ]);
  autoTable(doc, {
    startY: y,
    head: [["PENDAPATAN", "JUMLAH", "POTONGAN", "JUMLAH"]],
    body: mainRows,
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 6,
      cellPadding: { top: 0.7, right: 0.8, bottom: 0.7, left: 0.8 },
      lineColor: GRID,
      lineWidth: 0.1,
      textColor: TEXT,
      minCellHeight: 4.1,
      overflow: "linebreak",
    },
    headStyles: {
      fillColor: NAVY,
      textColor: [255, 255, 255],
      fontStyle: "bold",
      fontSize: 6.4,
      minCellHeight: 4.6,
    },
    columnStyles: {
      0: { cellWidth: 72 },
      1: { cellWidth: 25, halign: "right" },
      2: { cellWidth: 72 },
      3: { cellWidth: 25, halign: "right" },
    },
    margin: { left: MARGIN, right: MARGIN },
  });
  y = (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 1.5;

  y = section("RINGKASAN AKHIR", y);
  autoTable(doc, {
    startY: y,
    body: [
      ["Pendapatan Bersih", amount(result.pendapatanBersih)],
      ["Klaim biaya pengobatan (JPK)", amount(result.reimbursements[0]?.value ?? 0)],
      ["Penggantian Biaya Tiket Pesawat", amount(result.reimbursements[1]?.value ?? 0)],
      [subtotalCell("Total Take Home Pay"), subtotalCell(amount(result.takeHome))],
    ],
    theme: "grid",
    styles: {
      font: "helvetica",
      fontSize: 6.2,
      cellPadding: 1,
      lineColor: GRID,
      lineWidth: 0.12,
      textColor: TEXT,
      minCellHeight: 4.1,
    },
    columnStyles: { 0: { cellWidth: 88 }, 1: { cellWidth: 28, halign: "right" } },
    tableWidth: 116,
    margin: { left: MARGIN, right: MARGIN },
  });
  const summaryY = y;
  const summaryHeight = Math.max(
    16,
    (doc as jsPDF & { lastAutoTable: { finalY: number } }).lastAutoTable.finalY - y,
  );
  const noteX = MARGIN + 119;
  const noteWidth = contentWidth - 119;
  doc.setFillColor(...PALE_BLUE);
  doc.setDrawColor(...GRID);
  doc.setLineWidth(0.12);
  doc.rect(noteX, summaryY, noteWidth, summaryHeight, "FD");
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...NAVY);
  doc.setFontSize(5.4);
  doc.text("TERBILANG", noteX + 2, summaryY + 3.3);
  doc.setFont("helvetica", "italic");
  doc.setTextColor(...TEXT);
  doc.setFontSize(5.6);
  const words = doc.splitTextToSize(terbilang(result.takeHome), noteWidth - 4);
  doc.text(words, noteX + 2, summaryY + 6.4, { maxWidth: noteWidth - 4 });

  for (let page = 1; page <= doc.getNumberOfPages(); page++) {
    doc.setPage(page);
    doc.setDrawColor(...NAVY);
    doc.setLineWidth(0.35);
    doc.line(MARGIN, pageHeight - 8, pageWidth - MARGIN, pageHeight - 8);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(85, 97, 105);
    doc.setFontSize(5.2);
    doc.text("Estimasi - Dokumen perhitungan Logbook OPHD", MARGIN, pageHeight - 4.5);
    doc.text(`Halaman ${page}`, pageWidth - MARGIN, pageHeight - 4.5, { align: "right" });
  }
  return doc;
}

export async function downloadPayrollEstimatePdf(
  result: PayrollResult,
  createdAt = new Date(),
): Promise<void> {
  const doc = createPayrollEstimatePdf(result, createdAt);
  const safeName = (result.form.nama || "operator").trim().replace(/[^a-zA-Z0-9-_]+/g, "_");
  await downloadPdf(doc, `Rincian-Gaji-PPh21-${safeName}.pdf`);
}
