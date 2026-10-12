# Estimasi Gaji Operator HD — Android APK (Full Offline)

## Cara tercepat (GitHub Actions)
1. Pastikan proyek tersinkron ke GitHub (branch `main`). Setiap perubahan di Lovable otomatis memicu build.
2. Buka tab **Actions** → **Build Android APK Offline** → **Run workflow**.
3. Setelah selesai (±10 menit), unduh artifact **Estimasi-Gaji-Operator-HD-APK** → `Estimasi-Gaji-HD.apk`.
4. Pasang di HP (izinkan "Instal dari sumber tidak dikenal").

## Build manual di komputer (Android Studio)
```bash
npm install
bash scripts/prepare-apk.sh            # hasil: folder ./www (offline)
npm install @capacitor/core@7 @capacitor/cli@7 @capacitor/android@7
npx cap add android
npx cap sync android
npx cap open android                   # Build > Build APK(s)
```

## Kenapa full offline
- `CAPACITOR=1` membuat versi SPA statis; semua HTML/JS/CSS/ikon dibundel ke dalam APK.
- Tidak ada `server.url` di `capacitor.config.json`, jadi aplikasi tidak membuka situs online.
- Tidak ada font/CDN eksternal; data tersimpan di localStorage perangkat; PDF dibuat di perangkat (jsPDF).

## Master prompt (untuk Manus / AI lain)
Kemas repositori ini menjadi APK Android offline dengan Capacitor 7.
Jalankan `bash scripts/prepare-apk.sh` (menghasilkan `www/index.html`), lalu `npx cap add android`,
`npx cap sync android`, dan `./gradlew assembleDebug` di folder `android`. App ID `id.estgaji.operatorhd`,
nama "Estimasi Gaji HD", ikon dari `public/icon-512.png`, latar `#0f172a`. Jangan set `server.url`,
jangan pakai TWA, jangan ubah logika aplikasi. Fitur: 4 tab (Operation Field, Kalender Kerja 28 kru
roster 6 Siang/7 Malam/OFF, Estimasi Gaji dengan insentif 180 HM + PPh21 TER, Profil), data localStorage,
ekspor PDF "ESTIMASI GAJI OPERATOR HD".
