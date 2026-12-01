# POJOK ARKADE

Hub game multiplayer lokal untuk dimainkan bersama di satu layar utama (laptop/PC) dengan HP sebagai kontroler melalui browser, tanpa install aplikasi tambahan di HP.

## Game yang Tersedia

1. **NEON ARENA** (1-4 pemain): Arena battle top-down dengan joystick kiri, tombol TEMBAK dan DASH, 3 nyawa per ronde (respawn 3 detik), 7 power-up acak, pilihan 1 atau 3 ronde, serta dukungan Bot otomatis saat bermain solo.
2. **NEON DRIFT** (1-4 pemain): Balapan drift jalanan kota cyber 3D (Three.js) 3 lap dengan 6 lintasan pilihan, tombol belok atau Mode Slide, isi meter NITRO saat drift, item Oli/EMP, 3 mode kamera (Split, Bersama, Atas), serta dukungan Bot otomatis saat bermain solo.
3. **BARA & TIRTA** (2 pemain kooperatif, 50 level dalam 5 Babak): Puzzle-platformer kooperatif elemen api & air dengan mekanik injak bahu, dorong batu berat bersama, katrol timbangan, sakelar elemen, dan portal. Jika pemain lebih dari 2, host memilih 2 pemain aktif dan pemain lainnya menjadi **Penyemangat** dengan tombol reaksi (`👏 🔥 💧 😱`).
4. **RANTAI BERSAMA** (2-4 pemain kooperatif): Panjat vertikal gua vulkanik bertema flat 2D menggunakan Matter.js. Pemain terikat rantai fisik berurutan; tahan tombol PEGANG di tepi/dinding untuk menahan rekan yang jatuh. Jika salah satu pemain terkena lava, tim langsung gugur dan mengulang dari pos pemeriksaan terakhir. Kecepatan naiknya lava menyesuaikan jumlah pemain (lebih lambat saat lebih banyak pemain), dengan proteksi sambung ulang 30 detik jika HP terputus.

## Cara Menjalankan di Laptop (Mode Wi-Fi Lokal)

1. Pastikan **Node.js versi 22.12 atau lebih baru** (direkomendasikan Node 22 LTS atau 24) sudah terpasang.
2. Buka terminal di folder proyek dan pasang dependensi (sekaligus menyalin aset Three.js & Matter.js ke `public/vendor/`):
   ```bash
   npm install
   ```
3. Jalankan server:
   ```bash
   npm start
   ```
   Jika port `3000` sedang dipakai, server lokal otomatis mencari port kosong berikutnya (`3001`, `3002`, dst.).
4. Buka browser di laptop dan kunjungi `http://localhost:3000`.
5. Pindai **Kode QR** atau buka alamat kontroler di HP yang terhubung ke **jaringan Wi-Fi yang sama**, lalu masukkan nama dan **Kode Ruangan 4 digit**. Pemain pertama menjadi **KAPTEN** yang dapat memilih game.

## Deploy Online (Vercel / Render / Railway)

### Opsi 1: Vercel (Express + WebSockets di Fluid Compute)

Proyek ini sudah dikonfigurasi agar berjalan di **Vercel Functions dengan Fluid Compute** (`vercel.json`):
- [server.js](server.js) mengekspor HTTP server (`module.exports = server`) dengan endpoint WebSocket `/ws`, `/api/server-info`, dan `/healthz`.
- Skrip `postinstall` (`scripts/copy-vendor.js`) menyalin aset browser Three.js dan Matter.js ke `public/vendor/` agar langsung disajikan oleh Vercel CDN.
- Pada mode Vercel, server menyediakan jeda sambung ulang (`VERCEL_RECONNECT_GRACE_MS` 8 detik) untuk mengantisipasi batas durasi WebSocket paket Hobby (300 detik) sehingga HP bisa otomatis tersambung ulang ke slot yang sama.

Catatan Vercel:
- Di lingkungan serverless multi-instance, state ruangan masih berada di memori instance aktif (jika trafik ramai hingga terpisah antar instance atau ingin multi-room persisten di banyak tab sekaligus, hubungkan Redis seperti Upstash Redis).
- Kamu juga bisa menetapkan kode ruangan tetap lewat environment variable `ROOM_CODE` (4 digit angka) di Project Settings Vercel.

Langkah deploy di Vercel:
1. Import repositori GitHub `Mintcloud7/pojok-arkade` di Vercel Dashboard (atau lewat CLI `vercel --prod`).
2. Pastikan **Node.js Version** berada di `22.x` atau `24.x` (`package.json` sudah mensyaratkan `>=22.12.0`).
3. Deploy tanpa perlu build command tambahan; buka URL `.vercel.app` di laptop lalu pindai QR dari HP (`https://...` & `wss://.../ws`).

### Opsi 2: Render (Blueprint otomatis via `render.yaml`)

1. Buka dashboard Render (https://dashboard.render.com) dan pilih **New + -> Blueprint** (atau **New Web Service**).
2. Hubungkan repositori GitHub `Mintcloud7/pojok-arkade`.
3. Render otomatis membaca file `render.yaml` (`NODE_VERSION=22.14.0`, `npm ci`, `npm start`, health check `/healthz`) dengan koneksi WebSocket persisten tanpa batas durasi 5 menit.

### Opsi 3: Railway

1. Buka Railway (https://railway.app/new) dan pilih **Deploy from GitHub repo** -> `Mintcloud7/pojok-arkade`.
2. Railway otomatis mendeteksi `package.json` dan `Procfile` (`web: node server.js`), serta menyediakan variabel `PORT` dan HTTPS/WSS secara otomatis.

## Troubleshooting Singkat

- **HP tidak bisa membuka kontroler di mode lokal:** pastikan laptop dan HP di Wi-Fi yang sama, pilih IP LAN lokal (`192.168.x.x`) jika ada beberapa adapter jaringan, atau izinkan Node.js di Windows Defender Firewall.
- **Wi-Fi kampus/kantor memblokir koneksi antar-perangkat (AP Isolation):** gunakan Hotspot Pribadi HP atau jalankan versi deploy online di Vercel / Render / Railway.
- **Layar HP meredup saat bermain:** gunakan tombol **Layar Penuh** di kontroler bila didukung browser, atau naikkan batas waktu kunci layar di HP.
