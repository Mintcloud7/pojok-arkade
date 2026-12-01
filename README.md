# POJOK ARKADE

Hub game multiplayer lokal untuk dimainkan bersama di satu layar utama (laptop/PC) dengan HP sebagai kontroler melalui browser, tanpa install aplikasi tambahan di HP.

## Game yang Tersedia

1. **NEON ARENA** (1-4 pemain): Arena battle top-down dengan joystick kiri, tombol TEMBAK dan DASH, 3 nyawa per ronde (respawn 3 detik), 7 power-up acak, pilihan 1 atau 3 ronde, serta dukungan Bot otomatis saat bermain solo.
2. **NEON DRIFT** (1-4 pemain): Balapan drift jalanan kota cyber 3D (Three.js) 3 lap dengan 6 lintasan pilihan, tombol belok atau Mode Slide, isi meter NITRO saat drift, item Oli/EMP, 3 mode kamera (Split, Bersama, Atas), serta dukungan Bot otomatis saat bermain solo.
3. **BARA & TIRTA** (2 pemain kooperatif, 50 level dalam 5 Babak): Puzzle-platformer kooperatif elemen api & air dengan mekanik injak bahu, dorong batu berat bersama, katrol timbangan, sakelar elemen, dan portal. Jika pemain lebih dari 2, host memilih 2 pemain aktif dan pemain lainnya menjadi **Penyemangat** dengan tombol reaksi (`👏 🔥 💧 😱`).
4. **RANTAI BERSAMA** (2-4 pemain kooperatif): Panjat vertikal gua vulkanik bertema flat 2D menggunakan Matter.js. Pemain terikat rantai fisik berurutan; tahan tombol PEGANG di tepi/dinding untuk menahan rekan yang jatuh. Jika salah satu pemain terkena lava, tim langsung gugur dan mengulang dari pos pemeriksaan terakhir. Kecepatan naiknya lava menyesuaikan jumlah pemain (lebih lambat saat lebih banyak pemain), dengan proteksi sambung ulang 30 detik jika HP terputus.

## Cara Menjalankan di Laptop (Mode Wi-Fi Lokal)

1. Pastikan **Node.js versi 22.12 atau lebih baru** (direkomendasikan Node 22 LTS atau 24) sudah terpasang.
2. Buka terminal di folder proyek dan pasang dependensi:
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

## Deploy Online (Render / Railway)

`POJOK ARKADE` menggunakan server HTTP Express dan **WebSocket persisten (`ws`)** dengan state ruangan di memori, sehingga tidak cocok dijalankan di Vercel Serverless Functions (yang bersifat stateless dan menutup koneksi WebSocket).

Gunakan platform Node.js persisten seperti **Render** atau **Railway** agar laptop dan HP bisa terhubung melalui HTTPS/WSS dari internet tanpa harus berada di satu Wi-Fi lokal:

### Opsi 1: Render (Blueprint otomatis via `render.yaml`)

1. Buka dashboard Render (https://dashboard.render.com) dan pilih **New + -> Blueprint** (atau **New Web Service**).
2. Hubungkan repositori GitHub `Mintcloud7/pojok-arkade`.
3. Render otomatis membaca file `render.yaml`:
   - Runtime: `node` (`NODE_VERSION=22.14.0`)
   - Build Command: `npm ci`
   - Start Command: `npm start`
   - Health Check Path: `/healthz`
4. Setelah aktif, buka URL publik `https://<nama-service>.onrender.com` di laptop. QR code dan tautan kontroler otomatis memakai alamat `https://...` dan WebSocket memakai `wss://...`.

### Opsi 2: Railway

1. Buka Railway (https://railway.app/new) dan pilih **Deploy from GitHub repo** -> `Mintcloud7/pojok-arkade`.
2. Railway otomatis mendeteksi `package.json` (`engines.node >= 22.12.0`) dan `Procfile` (`web: node server.js`), serta menyediakan variabel `PORT` dan HTTPS/WSS secara otomatis.
3. Opsional: jika memakai domain kustom selain deteksi header proxy, kamu dapat mengisi environment variable `PUBLIC_URL=https://domain-kamu.com`.

## Troubleshooting Singkat

- **HP tidak bisa membuka kontroler di mode lokal:** pastikan laptop dan HP di Wi-Fi yang sama, pilih IP LAN lokal (`192.168.x.x`) jika ada beberapa adapter jaringan, atau izinkan Node.js di Windows Defender Firewall.
- **Wi-Fi kampus/kantor memblokir koneksi antar-perangkat (AP Isolation):** gunakan Hotspot Pribadi HP atau jalankan versi deploy online di Render/Railway.
- **Layar HP meredup saat bermain:** gunakan tombol **Layar Penuh** di kontroler bila didukung browser, atau naikkan batas waktu kunci layar di HP.
