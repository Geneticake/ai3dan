# 3D Animation AI Skill — Tahap 1 (Studio Inti)

Web studio 3D berbasis **Three.js r186** (`WebGL2`) yang ringan, mobile-first, dan berjalan offline di **Android + Termux** (Node.js). Semua data tampilan, objek, dan kamera disimpan dalam satu format JSON (`project.json`) agar siap dipakai untuk **Tahap 2 (Keyframe Timeline + Impor `.glb`)**, **Tahap 3 (Ekspor PNG/MP4/WebM Alpha)**, dan skill AI nanti.

## Fitur Tahap 1

- **Tampilan:** Putar kamera (1 jari), zoom & geser (2 jari) via `OrbitControls`, ganti warna latar atau mode **Transparan**, toggle grid & bayangan, preset pencahayaan (*Studio / Siang / Malam / Neon*), serta slider intensitas & arah lampu.
- **Objek:** Tambah 6 bentuk dasar (*Kubus, Bola, Tabung, Kerucut, Donat, Bidang*), ketuk objek di viewport untuk memilih, ganti nama, tampil/sembunyi, duplikat, hapus, edit warna & material (*Matte / Plastik / Metal / Transparan*), serta atur posisi, putar, skala (dengan kunci rasio & tombol *Taruh di Lantai*).
- **Proyek & Undo:** Simpan/muat/hapus proyek ke folder `projects/*.json` di Termux, download/impor `.json`, dan **Undo / Redo** hingga 30 langkah.

## Struktur Folder

```text
3d-animation-ai-skill/
  package.json
  server.js
  scripts/setup-three.js
  projects/demo-studio.json
  assets/
  output/
  tmp/
  public/
    index.html
    styles.css
    app.js
    vendor/three/   # otomatis dibuat oleh npm install (offline)
```

## Cara Menjalankan di Termux

```bash
pkg update && pkg install -y nodejs
unzip -o ~/storage/downloads/3d-animation-ai-skill-tahap1.zip -d ~
cd ~/3d-animation-ai-skill

# Pasang Three.js r186 offline (cukup sekali saat online)
npm install

# Jalankan server lokal
termux-wake-lock
npm start
```

Buka **`http://127.0.0.1:3000/`** di Chrome Android.
Jika port `3000` sedang terpakai, jalankan `PORT=3001 npm start` lalu buka `http://127.0.0.1:3001/`.

*(Catatan: `npm install` otomatis menjalankan `scripts/setup-three.js` untuk menyalin `three@0.186.1` ke `public/vendor/three/`. Jika suatu saat folder vendor terhapus, jalankan ulang `npm run setup:three`.)*

## Skema `project.json` (v1)

Setiap proyek sudah menyediakan slot `assets` dan `animation` agar file buatan Tahap 1 tetap kompatibel saat naik ke Tahap 2 & Tahap 3.
