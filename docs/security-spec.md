# Spesifikasi Keamanan, Privasi, dan Integritas Data — RaportKu

**Versi:** 1.0.0  
**Stack:** React 19 + Vite + TypeScript + IndexedDB / `localStorage` + SheetJS (`xlsx@^0.18.5`)  
**Arsitektur:** Offline-first, client-side only (tanpa backend server)

---

## 1. Threat Model Summary

### 1.1 Aset Kritis
- **Data Pribadi Siswa (PII):** Nama lengkap, NIS/NISN, tempat/tanggal lahir, alamat, nama orang tua/wali, foto siswa.
- **Data Akademik & Penilaian:** Nilai mata pelajaran, leger, catatan wali kelas, absensi, status kenaikan kelas.
- **Identitas & Kredensial Lokal:** Profil guru/wali kelas, PIN profil, logo & identitas sekolah.
- **Integritas Dokumen:** File backup JSON, file import/export `.xlsx`, dan output cetak raport.

### 1.2 Aktor & Skenario Ancaman
1. **Pengguna Perangkat Bersama (Shared Device / Lab Sekolah):** Akses fisik ke browser yang sama oleh guru lain, siswa, atau staf tanpa izin.
2. **File Eksternal Berbahaya (Untrusted Input):** File `.json` backup atau `.xlsx` dari pihak ketiga/operator lain yang dimodifikasi (malformed schema, prototype pollution, zip bomb/DoS baris masif, atau payload XSS).
3. **Penerima Export Excel (Downstream Victim):** Operator/kepala sekolah yang membuka file `.xlsx` hasil export di Microsoft Excel / LibreOffice Calc yang mengandung formula berbahaya (CSV/Excel Formula Injection).
4. **Media Upload Berbahaya:** File gambar palsu (SVG berisi `<script>`, polyglot, atau JPEG dengan metadata EXIF/GPS sensitif).

### 1.3 Trust Boundaries
- **Boundary 1 (Browser Storage):** `IndexedDB` dan `localStorage` berada di origin yang sama. Semua data di dalamnya dapat dibaca oleh script pada origin tersebut (XSS = total compromise) dan oleh siapa pun yang memiliki akses OS/DevTools ke profil browser.
- **Boundary 2 (File Import):** Semua file yang diunggah user (`.json`, `.xlsx`, gambar) adalah **untrusted input** sampai lolos validasi ukuran, tipe, struktur, dan sanitasi.
- **Boundary 3 (DOM & Print):** Semua string dari storage atau file import harus diperlakukan sebagai plain text saat dirender ke DOM atau dicetak.

---

## 2. Penyimpanan Lokal & Keamanan PIN Profil

### 2.1 Prinsip Dasar
- **Dilarang keras** menyimpan PIN dalam bentuk plaintext di `localStorage`, `IndexedDB`, state global yang dipersist, atau log console.
- PIN berfungsi sebagai **local profile lock** (mencegah akses kasual di perangkat bersama), **bukan** enkripsi penuh terhadap `IndexedDB` (karena aplikasi offline-first tanpa server key management). Batasan ini harus dijelaskan secara jujur di UI pengaturan keamanan.

### 2.2 Hashing PIN (Web Crypto SHA-256 + Per-Profile Salt)
- Setiap profil wajib memiliki `pinSalt` unik (minimal 16 byte acak) dan `pinHash` (hex/base64 SHA-256 dari `salt + ":" + pin`).
- **Primary Path (Secure Context: HTTPS atau `http://localhost` / `http://127.0.0.1`):**
  - Generate salt menggunakan `crypto.getRandomValues(new Uint8Array(16))`.
  - Hash menggunakan `crypto.subtle.digest('SHA-256', encoder.encode(`${saltHex}:${pin}`))`.
- **Fallback Aman (Non-HTTPS LAN / `file://` di mana `crypto.subtle` `undefined`):**
  - Gunakan implementasi SHA-256 pure-TypeScript yang terverifikasi (RFC 6234) untuk hashing agar aplikasi tetap berfungsi di jaringan lokal sekolah tanpa HTTPS.
  - Untuk salt generation, gunakan `crypto.getRandomValues` (tersedia di hampir semua browser modern meski non-HTTPS); hanya jika tidak tersedia sama sekali, tolak pembuatan PIN atau tampilkan peringatan keamanan eksplisit.
  - **Jangan pernah** fallback ke plaintext atau hash lemah seperti MD5/base64.
- **Verifikasi PIN:**
  - Gunakan perbandingan constant-time (XOR byte-by-byte pada panjang yang sama) untuk membandingkan `computedHash` dan `storedHash`.
  - Terapkan **client-side rate limiting** (misal: jeda eksponensial atau cooldown 30 detik setelah 5 kali salah PIN berturut-turut, disimpan di memory/session).

### 2.3 Kebersihan Storage
- Pisahkan metadata profil (nama, `pinSalt`, `pinHash`) dari data sensitif siswa jika memungkinkan, dan bersihkan state sensitif di memory saat profil dikunci (`lockProfile()`).
- Jangan menyimpan foto base64 berukuran besar di `localStorage` (batas ~5MB, rawan `QuotaExceededError`); simpan blob/dataURL terkompresi di `IndexedDB`.

---

## 3. Import / Export JSON Backup

### 3.1 Batas & Validasi File
- **Ekstensi & MIME:** Terima hanya `.json` (`application/json` atau `text/plain` pada beberapa OS).
- **Batas Ukuran File:** Maksimal **10 MB** (`10 * 1024 * 1024` bytes) sebelum memanggil `file.text()` / `JSON.parse()`.

### 3.2 Proteksi Prototype Pollution
- Saat parsing JSON, gunakan `JSON.parse(rawText, safeJsonReviver)` yang menolak/menghapus key berbahaya: `__proto__`, `constructor`, `prototype`.
- Saat menyalin atau memvalidasi objek hasil parse, gunakan `Object.hasOwn(obj, key)` dan bangun objek baru secara eksplisit (allowlist field per entitas), **jangan** pernah melakukan `Object.assign(target, untrustedObj)` atau spread `{ ...untrustedObj }` langsung ke state/DB.

### 3.3 Validasi Skema Ketat (Type Guards)
- Setiap file backup wajib memiliki envelope terstruktur:
  ```ts
  interface BackupEnvelope {
    app: 'raportku';
    schemaVersion: number;
    exportedAt: string; // ISO-8601
    data: {
      school?: SchoolProfile;
      students: Student[];
      subjects: Subject[];
      grades: GradeRecord[];
      // ...entitas lain sesuai skema
    };
  }
  ```
- Validasi setiap field menggunakan TypeScript type guard eksplisit:
  - Cek tipe primitif (`typeof x === 'string'`, `Number.isFinite(x)`).
  - Cek rentang nilai (misal nilai raport `0 <= nilai <= 100`, panjang array maksimal misal `students.length <= 5000`).
  - Sanitasi string: trim whitespace berlebih, hapus null bytes (`\0`) dan control characters non-printable (`[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]`), serta batasi panjang string (misal nama maks 120 karakter, catatan maks 2000 karakter).
- Jika validasi gagal, batalkan seluruh proses import (atomic reject) dan tampilkan pesan error yang spesifik tanpa menimpa data `IndexedDB` yang ada.

---

## 4. Import / Export Excel (`.xlsx` via SheetJS)

### 4.1 Catatan Risiko Dependensi (`xlsx@0.18.5`)
- Paket `xlsx@0.18.5` di npm memiliki kerentanan yang diketahui (Prototype Pollution CVE-2023-30533 dan ReDoS CVE-2024-22363).
- **Mitigasi Wajib:**
  1. Terapkan batas ukuran file, jumlah sheet, baris, dan kolom secara ketat sebelum/sesudah parsing.
  2. Jangan pernah meneruskan objek mentah hasil `XLSX.utils.sheet_to_json` langsung ke state/DB; selalu petakan ulang field secara eksplisit (allowlist) dan buang key `__proto__`/`constructor`/`prototype`.
  3. Jika memungkinkan di fase berikutnya, pertimbangkan migrasi ke SheetJS CDN tarball terbaru (`>=0.20.x`) atau `exceljs`.

### 4.2 Guardrail Import `.xlsx`
- **Validasi File:**
  - Ekstensi wajib `.xlsx` (tolak `.xlsm` macro-enabled, `.xlsb`, `.csv` jika tidak didukung eksplisit).
  - Verifikasi **magic bytes** 4 byte pertama adalah ZIP header `50 4B 03 04` (`PK\x03\x04`).
  - Batas ukuran file maksimal **5 MB** (`5 * 1024 * 1024` bytes).
- **Batas Struktur Workbook:**
  - Maksimal **10 sheet** per workbook.
  - Maksimal **2.000 baris** dan **50 kolom** per sheet (cek `ws['!ref']` via `XLSX.utils.decode_range` sebelum konversi ke JSON untuk mencegah memory exhaustion / DoS).
- **Sanitasi Sel:**
  - Konversi semua nilai teks dengan `String(val ?? '').trim()`, hapus control characters, dan validasi tipe/rentang untuk kolom numerik (NISN, nilai).

### 4.3 Proteksi CSV / Excel Formula Injection saat Export
- Saat mengekspor Leger, Data Siswa, atau Catatan ke `.xlsx`:
  - Setiap sel bertipe teks (nama siswa, alamat, nama orang tua, catatan wali kelas, deskripsi capaian) yang diawali karakter pemicu formula:
    `=` , `+` , `-` , `@` , `\t` (tab) , `\r` (carriage return)
    (termasuk jika didahului spasi/whitespace) **wajib** dinetralkan dengan menambahkan prefix apostrof tunggal `'` (atau memastikan cell object SheetJS diset `{ t: 's', v: sanitizedValue }` dan tidak pernah `{ f: ... }` dari input user).
  - Contoh fungsi sanitasi:
    ```ts
    const FORMULA_TRIGGER_RE = /^[\s\u00A0]*[=+\-@\t\r]/;

    export function sanitizeExcelTextCell(value: unknown): string {
      const str = String(value ?? '').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');
      if (FORMULA_TRIGGER_RE.test(str)) {
        return `'${str}`;
      }
      return str;
    }
    ```
  - Pastikan kolom numerik murni (nilai angka, rata-rata, peringkat) diekspor sebagai tipe number (`typeof n === 'number' && Number.isFinite(n)`), bukan string bebas.

---

## 5. Upload Foto Siswa & Logo Sekolah

### 5.1 Validasi Tipe & Ukuran
- **Allowlist MIME & Ekstensi:** Hanya `image/png` (`.png`), `image/jpeg` (`.jpg`, `.jpeg`), dan `image/webp` (`.webp`).
- **Tolak SVG Mentah:** `image/svg+xml` (`.svg`) **wajib ditolak** karena SVG dapat mengandung `<script>`, `onload=`, atau `<foreignObject>` yang memicu Stored XSS.
- **Verifikasi Magic Bytes:**
  - PNG: `89 50 4E 47 0D 0A 1A 0A`
  - JPEG: `FF D8 FF`
  - WebP: `52 49 46 46` (`RIFF`) pada offset 0 dan `57 45 42 50` (`WEBP`) pada offset 8.
- **Batas Ukuran File Input:** Maksimal **2 MB** per gambar.

### 5.2 Re-encode via HTML5 Canvas (EXIF Stripping & Payload Neutralization)
- Setiap gambar yang lolos validasi **wajib** didekode dan digambar ulang ke `<canvas>` offscreen sebelum disimpan:
  1. Load file via `createImageBitmap(file)` atau `Image` dengan `URL.createObjectURL(file)` (selalu panggil `URL.revokeObjectURL` di `finally`).
  2. Batasi dimensi maksimal (misal Foto Siswa maks `400x400` px, Logo Sekolah maks `512x512` px) dengan mempertahankan aspect ratio.
  3. Render ke `<canvas>` dan ekspor ulang via `canvas.toDataURL('image/webp', 0.85)` atau `canvas.toBlob(..., 'image/png')`.
- **Manfaat Keamanan:**
  - Menghapus seluruh metadata EXIF (lokasi GPS, info perangkat, thumbnail tersembunyi).
  - Menghancurkan payload polyglot yang disisipkan di akhir file gambar.
  - Menjaga ukuran `IndexedDB` tetap ringan.

---

## 6. Keamanan Print & DOM

### 6.1 Larangan `dangerouslySetInnerHTML` & Sink Berbahaya
- **Dilarang keras** menggunakan `dangerouslySetInnerHTML`, `element.innerHTML`, `outerHTML`, `insertAdjacentHTML`, atau `document.write()` untuk merender data profil sekolah, nama siswa, alamat, nilai, atau catatan wali kelas.
- Gunakan JSX text interpolation standar React (`{student.name}`, `{note}`) yang secara otomatis melakukan HTML escaping.
- Jika ada kebutuhan format baris baru pada catatan, pecah string dengan `.split('\n')` dan render sebagai elemen `<p>` atau `<br />` di JSX, bukan HTML string.

### 6.2 Keamanan Print Raport
- Gunakan mekanisme `window.print()` dengan CSS `@media print` pada komponen React yang sudah ter-render aman, **bukan** membuka popup `window.open()` lalu menyuntikkan HTML string via `document.write()`.
- Pastikan URL gambar (foto/logo) yang dirender di `<img src={...}>` hanya berasal dari `data:image/(png|jpeg|webp);base64,...` atau `blob:` yang dibuat oleh aplikasi sendiri (validasi prefix sebelum render).

### 6.3 Content Security Policy (CSP) Rekomendasi
Untuk deployment static hosting (Vercel/Netlify/Nginx/GitHub Pages), tambahkan header atau `<meta http-equiv="Content-Security-Policy">`:
- `default-src 'self';`
- `script-src 'self';`
- `style-src 'self' 'unsafe-inline';` (sesuaikan dengan kebutuhan Tailwind/print styles)
- `img-src 'self' data: blob:;`
- `object-src 'none';`
- `base-uri 'self';`

---

## 7. Checklist Implementasi (Actionable)

- [ ] **PIN & Auth Lokal (`src/utils/crypto.ts`):**
  - [ ] Implementasi `generateSalt()` dengan `crypto.getRandomValues(16 bytes)`.
  - [ ] Implementasi `hashPin(pin, salt)` dengan `crypto.subtle.digest('SHA-256', ...)` + fallback pure-TS SHA-256 untuk non-HTTPS.
  - [ ] Implementasi `verifyPin()` dengan constant-time comparison + cooldown setelah 5x gagal.
  - [ ] Pastikan tidak ada field `pin` plaintext di tipe data `Profile` maupun storage.
- [ ] **JSON Backup (`src/utils/backup.ts`):**
  - [ ] Cek ukuran file `<= 10 MB` sebelum `JSON.parse`.
  - [ ] Gunakan `safeJsonReviver` untuk memblokir `__proto__`, `constructor`, `prototype`.
  - [ ] Buat type guard & sanitizer per entitas (`isValidBackupEnvelope`, `sanitizeString`).
- [ ] **Excel Import/Export (`src/utils/excel.ts`):**
  - [ ] Validasi ekstensi `.xlsx`, magic bytes `PK\x03\x04`, ukuran `<= 5 MB`.
  - [ ] Batasi maks 10 sheet, 2.000 baris, 50 kolom sebelum `sheet_to_json`.
  - [ ] Terapkan `sanitizeExcelTextCell()` pada semua sel teks saat export Leger/Siswa.
- [ ] **Upload Gambar (`src/utils/image.ts`):**
  - [ ] Tolak SVG; validasi MIME + magic bytes PNG/JPEG/WebP + ukuran `<= 2 MB`.
  - [ ] Re-encode semua gambar via `<canvas>` (resize + strip EXIF) dan revoke ObjectURL.
- [ ] **DOM & Print (`src/components/**`):**
  - [ ] Audit codebase: pastikan 0 penggunaan `dangerouslySetInnerHTML` / `innerHTML` / `document.write`.
  - [ ] Gunakan `window.print()` + `@media print` pada komponen React.
- [ ] **Verifikasi Otomatis (Vitest):**
  - [ ] Unit test untuk `hashPin` / `verifyPin` (termasuk fallback non-HTTPS).
  - [ ] Unit test untuk prototype pollution & malformed JSON backup.
  - [ ] Unit test untuk `sanitizeExcelTextCell` (`=CMD()`, `+1`, `-1`, `@SUM`, `\t=1`).
  - [ ] Unit test untuk penolakan SVG & validasi magic bytes gambar.
