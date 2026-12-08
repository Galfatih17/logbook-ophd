# Estgaji.lovable.app

Buat aplikasi hitung gaji dengan judul kalkulator estimasi gaji operator HD.

Dengan komponen terdiri dari :

I. Komponen pendapatan

A. Gaji pokok

B. overtime (di bagian ini beri 2 kolom yang berisi input total overtime perbulan, kolom berikut nya adalah hasil perkalian (gaji pokok/173) * overtime. Hasil dalam bentuk rupiah)

C. HM operasi (input manual)

D. Absensi (input manual, beri keterangan :jumlah izin, sakit, mangkir)

E. Insentif kinerja (otomatis)

(di bagian ini adalah hasil perkalian dari pencapaian hm terhadap target HM yaitu 180 jam perbulan. Dengan aturan

1. Pencapaian <0.25 maka 0

2. > = 0.25 < 0.35 maka 0.3*0.7*2000000

3. > = 0.35 < 0.45 maka 0.4*0.7*2000000

4.>= 0.45 < 0.55 maka 0.5*0.7*2000000

5. > = 0.55 < 0.65 maka 0.6*0.7*2000000

6. > = 0.65 < 0.75 maka 0.7*0.7*2000000

7. > = 0.75 < 0.85 maka 0.8*0.7*2000000

8. > = 0.85 < 0.95 maka 0.9*0.7*2000000

9. > =0.95 maka 1*0.7*2000000

10. > 1 maka n*0.7*2000000

Dan

jika absensi 0 maka 1*0.3*2000000

Jika absensi 1 maka 0.9*0.3*2000000

Absensi 2 maka 0.7*0.3*2000000

Absensi 3 maka 0.5*0.3*2000000

Absensi >=4 maka 0*0.3*2000000)

F. Bonus kehadiran jika absensi 0 adalah default 500000,jika absensi >=1 adalah 0 rupiah

E. Bonus safety (input manual)

F. pendapat lainnya(input manual)

Bagian potongan terdiri dari

A. Potongan BPJS kesehatan

B. Potongan BPJS tenaga kerja /THT

C. Potongan asuransi pensiun

D. Potongan lainnya

E. Potongan pajak (input manual berupa persentase. Dan buatkan kolom lagi di bawahnya hasil dari perkalian persentase pajak di kalikan penghasilan gross - PTKP sesuai peraturan perundang-undangan di Indonesia)

Sebelumnya beri kan tambahan kolom status k1 atau lainnya sebagai dasar perhitungan nantinya.

II. Buatkan kolom hitung.

Setelah itu menampilkan hasil detail perhitungan seperti Slip gaji biasanya. Buatkan agar bisa di export dalam bentuk pdf

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://logbook-ophd.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/7b29079b-23ab-491a-897b-2d2c8fab402d).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

## Deploy ke Netlify

Repository ini memakai SSR TanStack Start dan endpoint `/api/national-holidays`, sehingga Netlify harus membangun Nitro dengan preset `netlify`. Konfigurasi tersebut sudah disimpan di `netlify.toml`.

Di pengaturan site Netlify, gunakan repository ini dengan build command dari `netlify.toml`. Jika pengaturan di dashboard pernah diisi manual, pastikan publish directory adalah `dist`. Jangan memakai `.output/public` atau konfigurasi Wrangler Cloudflare untuk site Netlify.

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
