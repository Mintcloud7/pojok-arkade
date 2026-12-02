# POJOK ARKADE

Hub game multiplayer lokal untuk dimainkan bersama di satu layar utama (laptop/PC) dengan HP sebagai kontroler melalui browser, tanpa perlu memasang aplikasi tambahan di HP.

## Game yang Tersedia

1. **NEON ARENA** (1-4 pemain): Arena battle top-down dengan joystick kiri, tombol TEMBAK dan DASH, 3 nyawa per ronde (respawn 3 detik), 7 power-up acak, pilihan 1 ronde (75 detik) atau 3 ronde, serta dukungan Bot otomatis saat bermain solo.
2. **NEON DRIFT** (1-4 pemain): Balapan drift jalanan kota cyber 3D (Three.js) 3 lap dengan 6 lintasan pilihan, tombol belok KIRI/KANAN atau Mode Slide, isi meter NITRO saat drift, item Oli/EMP, 3 mode kamera (Split, Bersama, Atas), serta dukungan Bot otomatis saat bermain solo.
3. **BARA & TIRTA** (2 pemain kooperatif, 50 level dalam 5 Babak): Puzzle-platformer kooperatif elemen api dan air dengan mekanik injak bahu, dorong batu berat bersama, katrol timbangan, sakelar elemen, dan portal. Jika pemain lebih dari 2, host memilih 2 pemain aktif dan pemain lainnya menjadi **Penyemangat** dengan tombol reaksi (`👏 🔥 💧 😱`).
4. **RANTAI BERSAMA** (2-4 pemain kooperatif): Panjat vertikal gua vulkanik 2D menggunakan Matter.js. Pemain terikat rantai fisik berurutan; tahan tombol PEGANG di tepi atau dinding untuk menahan rekan yang jatuh. Jika salah satu pemain terkena lava, tim langsung gugur dan mengulang dari pos pemeriksaan terakhir. Kecepatan naiknya lava menyesuaikan jumlah pemain (lebih lambat saat lebih banyak pemain), dengan proteksi sambung ulang 30 detik jika HP terputus.
5. **DAPUR KILAT** (2-4 pemain kooperatif, 6 level dapur): Game memasak dan menyajikan pesanan (Salad, Sup Hangat, dan Burger) dalam ronde 180 detik. Kontroler HP memakai joystick kiri, tombol AMBIL / TARUH, serta tombol tahan AKSI untuk memotong bahan dan mencuci piring. Dilengkapi panduan awal interaktif, tampilan arena widescreen dengan panel samping pesanan, penilaian bintang tiap dapur, dan tombol lanjut ke level berikutnya. Keenam level dapurnya bertambah sulit secara bertahap (pesanan makin padat, waktu kompor lebih ketat, stok piring terbatas, sekat, dan meja geser):
   - Level 1: **Dapur Terbuka** (lantai luas tanpa sekat)
   - Level 2: **Dapur Meja Tengah** (meja pulau dan 2 talenan di tengah ruangan)
   - Level 3: **Dapur Terbelah** (ruangan terbagi dua dengan satu lorong sempit)
   - Level 4: **Dapur Geser** (dua meja pulau bergeser dan stok piring awal berkurang)
   - Level 5: **Dapur Labirin S** (sekat zig-zag, meja geser lebih cepat, pesanan padat)
   - Level 6: **Dapur Grand Master** (dapur terpisah dengan satu lorong bawah dan dua meja geser cepat)
6. **LANTAI LAVA** (2-4 pemain, 5 ronde): Platformer bertahan hidup 2D tampilan samping di ruangan penuh perabot (sofa, meja, rak, kursi, tumpukan kotak) di atas lantai lava bergelombang yang perlahan naik. Kontroler landscape menyediakan tombol KIRI, KANAN, LOMPAT (tahan untuk melompat lebih tinggi, mendukung coyote time, tanpa lompat ganda), dan DORONG dengan cooldown untuk mendorong lawan. Sebagian perabot bergerak pelan atau bergetar lalu runtuh ke lava, disertai 3 item acak (Perisai, Lompat Super, dan Beku Lava). Tersedia 3 peta ruangan (**Ruang Tamu**, **Ruang Belajar**, **Gudang Loteng**) atau mode **Acak Tiap Ronde**, efek suara WebAudio yang bisa dimatikan, serta aturan pemain yang HP-nya terputus dianggap tersingkir di ronde berjalan dan bisa ikut lagi pada ronde berikutnya.
7. **KEJAR LABIRIN** (2-4 pemain, 3 ronde): Game kucing-kucingan 2D top-down dalam satu layar labirin tanpa scroll. Satu pemain berperan sebagai pengejar (penanda merah dengan aura berkedip dan ikon segitiga) yang sedikit lebih cepat saat lari biasa, sementara pelarian memakai joystick virtual dan tombol SPRINT berstamina untuk menghindar. Jika pelarian tertangkap, peran langsung bertukar dan pengejar lama membeku 3 detik di tempat sebelum menjadi pelarian. Tersedia 3 labirin (**Labirin 1: Jalur Putar**, **Labirin 2: Pintu Satu Arah**, **Labirin 3: Lorong Buntu**) atau mode **Acak Tiap Ronde**, 4 item acak (Sepatu Kilat, Perisai, Jebakan Lem, dan Kabut, maks. 1 aktif per pemain), panel skor langsung di sisi layar (total detik tidak menjadi pengejar per ronde 90 detik), efek suara WebAudio yang dapat dimatikan, serta pergantian pengejar acak jika HP pengejar terputus.
8. **IKAN MAKAN IKAN** (1-4 pemain, 3 ronde): Game bertahan hidup 2D di lautan dalam satu layar tanpa scroll. Kontroler HP menyediakan joystick virtual segala arah dan tombol DASH dengan cooldown singkat. Makan ikan NPC maupun pemain yang lebih kecil untuk tumbuh hingga ukuran maksimum (ikan makin besar berenang makin lambat), atau bersembunyi di rumput laut saat berukuran kecil. Tersedia 3 tema lautan (**Laut Dangkal**, **Taman Karang**, **Laut Dalam**) atau mode **Acak Tiap Ronde** lengkap dengan batu karang, ancaman Hiu pemangsa berkala, serta 3 item acak (Gelembung Pelindung, Arus Cepat, dan Magnet Ikan, maks. 1 aktif per pemain). Ukuran tiap pemain tampil langsung di sisi layar, audio WebAudio dapat dimatikan, dan HP yang terputus menghilang dari ronde berjalan sebelum ikut kembali pada ronde berikutnya.

## Fitur Hub dan Koneksi

- **Multi-room bersamaan:** Setiap tab layar utama memperoleh kode ruangan 4 digit unik (hingga 200 ruangan aktif dalam satu instance server), sehingga beberapa kelompok dapat bermain serentak di server yang sama.
- **WebRTC P2P DataChannel dengan fallback WebSocket:** Input kontroler HP dikirim langsung ke layar laptop melalui WebRTC DataChannel (`pojok-input`, unordered dengan `maxRetransmits: 2`) untuk menekan latensi, dan otomatis beralih ke WebSocket `/ws` jika jalur P2P tidak terbentuk.
- **Panel cara bermain dinamis:** Menu pemilihan game 1 baris yang dapat digeser secara horizontal menampilkan ringkasan kontrol, aturan singkat, serta batas jumlah pemain untuk game yang sedang dipilih.
- **File konfigurasi terpusat:** Angka gameplay (kecepatan, durasi, level, peta, dan skor) dipisahkan ke file konfigurasi agar mudah di-tuning.

## Struktur Proyek

- [server.js](server.js): server Express dan WebSocket (`/ws`), manajemen multi-room, signaling WebRTC, endpoint `/api/server-info` dan `/healthz`.
- [public/index.html](public/index.html) & [public/js/hub.js](public/js/hub.js): layar utama laptop/PC dan pengelola sesi hub.
- [public/controller.html](public/controller.html) & [public/js/controller.js](public/js/controller.js): tampilan kontroler browser HP dengan layout dinamis per game.
- `public/js/core/`: modul inti (`net.js`, `webrtc.js`, `ui.js`, `scenes.js`, `audio.js`, `perf.js`).
- `public/js/games/`: modul tiap game beserta file konfigurasinya (`dapur-config.js`, `lava-config.js`, `labirin-config.js`, `ikan-config.js`, `rantai-config.js`, `levels.js`, `tracks.js`).
- [scripts/copy-vendor.js](scripts/copy-vendor.js): skrip `postinstall` untuk menyalin aset browser Three.js dan Matter.js ke `public/vendor/`.

## Cara Menjalankan di Laptop (Mode Wi-Fi Lokal)

1. Pastikan **Node.js versi 22.12 atau lebih baru** (direkomendasikan Node 22 LTS atau 24) sudah terpasang.
2. Buka terminal di folder proyek dan pasang dependensi (sekaligus menyalin aset Three.js dan Matter.js ke `public/vendor/`):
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
- [server.js](server.js) mengekspor HTTP server (`module.exports = server`) dengan endpoint `/`, `/controller`, WebSocket `/ws`, `/api/server-info`, dan `/healthz`.
- Skrip `postinstall` (`scripts/copy-vendor.js`) menyalin aset browser Three.js dan Matter.js ke `public/vendor/` agar langsung disajikan oleh Vercel CDN.
- Pada mode Vercel, server menyediakan jeda sambung ulang (`VERCEL_RECONNECT_GRACE_MS` 8 detik) untuk mengantisipasi batas durasi WebSocket paket Hobby (300 detik) sehingga HP bisa otomatis tersambung ulang ke slot yang sama.

Catatan Vercel:
- Di lingkungan serverless multi-instance, state multi-room berada di memori instance aktif (jika trafik ramai hingga terpisah antar instance atau ingin multi-room persisten di banyak tab sekaligus, hubungkan Redis seperti Upstash Redis).
- Kamu dapat menetapkan kode ruangan tetap lewat environment variable `ROOM_CODE` (4 digit angka) atau menentukan asal URL publik lewat `PUBLIC_URL` di Project Settings.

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
- **Jaringan memblokir koneksi P2P / UDP:** jalur WebRTC DataChannel otomatis fallback ke WebSocket `/ws` agar kontrol HP tetap berjalan normal.
- **Layar HP meredup saat bermain:** gunakan tombol **Layar Penuh** di kontroler bila didukung browser, atau naikkan batas waktu kunci layar di HP.
