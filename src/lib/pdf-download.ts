import { Capacitor } from "@capacitor/core";
import { Directory, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import type jsPDF from "jspdf";

export async function downloadPdf(doc: jsPDF, filename: string): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    doc.save(filename);
    return;
  }

  try {
    const dataUri = doc.output("datauristring");
    const base64 = dataUri.slice(dataUri.indexOf(",") + 1);
    const { uri } = await Filesystem.writeFile({
      path: filename,
      data: base64,
      directory: Directory.Cache,
      recursive: true,
    });
    await Share.share({
      title: filename,
      text: "Dokumen PDF Logbook OPHD",
      url: uri,
      dialogTitle: "Bagikan PDF",
    });
  } catch (error) {
    console.error("Gagal mengekspor PDF melalui penyimpanan Android", error);
    doc.save(filename);
  }
}
