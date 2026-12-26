# Kaxel Voice

Panggilan suara hingga enam orang, langsung dari browser. Halaman ini memakai HTML, CSS, JavaScript, dan WebRTC. Seluruh aset web sudah tersedia di repositori. Tidak perlu build, akun pengguna, atau proses Node.js untuk menyajikan situs.

## Mulai ngobrol

1. Isi nama tampilan dan ketuk avatar untuk memilih karakter. Gunakan **Tes mic** untuk mengecek level suara. Tes berhenti otomatis setelah 12 detik.
2. Pilih **Buat room**, beri nama, lalu tekan tombol hijau. Izin mikrofon hanya diminta saat dibutuhkan. Matikan sakelar mikrofon jika ingin masuk sebagai pendengar.
3. Buka **Undang**, salin link atau kode, lalu bagikan secara pribadi. Teman dapat membuka link atau menempelkan kode di **Gabung room**. Nama room yang sama tidak otomatis menghubungkan dua orang.
4. Gunakan kontrol di bagian bawah untuk mikrofon, speaker, kamera, berbagi layar jika didukung, chat, dan keluar. Ketuk video untuk layar penuh jika didukung. Kamera dan berbagi layar bergantian. Berbagi layar hanya mengirim gambar.
5. Host perlu tetap di room. Saat host keluar atau tabnya ditutup, semua peserta terputus. Buat undangan baru jika sesi berakhir.

## Jalankan di komputer

Ekstrak ZIP dan buka terminal di folder yang berisi `index.html`.

```sh
python3 -m http.server 8080 --bind 127.0.0.1
```

Buka [localhost](http://127.0.0.1:8080/) di dua jendela browser, sebaiknya dengan profil berbeda dan headset. Membuka HTML lewat pengelola file tidak mendukung modul dan service worker seperti saat dilayani lewat HTTP. Di HP gunakan alamat HTTPS dari situs yang sudah diterbitkan. Link localhost hanya berlaku di komputer yang sama.

## GitHub Pages

Setelah ada persetujuan untuk publikasi, tempatkan **isi hasil ekstraksi** di root cabang `main` pada `Kasanvx/kaxel-voice`. Pastikan `index.html`, `sw.js`, `manifest.webmanifest`, folder `assets/`, dan berkas lainnya berada di tingkat yang benar. ZIP dan folder pembungkus tidak diperlukan.

Di **Settings → Pages → Build and deployment** pilih **Deploy from a branch**, **main** dan **/(root)**, kemudian simpan. Periksa URL HTTPS yang ditampilkan GitHub setelah proses selesai. Alamat bawaan yang diharapkan adalah [kasanvx.github.io/kaxel-voice/](https://kasanvx.github.io/kaxel-voice/). Semua URL aset dan cakupan PWA bersifat relatif. Jangan unggah file rahasia. Lihat [panduan GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site).

## Cara kerja dan batasan

| Komponen | Peran |
| --- | --- |
| GitHub Pages | Menyajikan aplikasi statis melalui HTTPS. |
| PeerJS 1.5.5 | Klien dibundel di `assets/peerjs.min.js`. [PeerServer](https://peerjs.com/client/getting-started) di `0.peerjs.com` menangani signaling melalui WSS, termasuk pertukaran metadata sesi dan kandidat koneksi. |
| WebRTC | Setiap pasangan peserta memiliki koneksi media. DataChannel menghubungkan tamu ke host untuk daftar peserta, status, dan chat. |
| ICE | Setelan bawaan pustaka mencantumkan STUN Google serta TURN PeerJS di wilayah AS dan Eropa. STUN membantu menemukan jalur jaringan. TURN dapat meneruskan media terenkripsi saat jalur langsung gagal, jika relay tersedia. |
| PWA | Manifest, ikon 192 dan 512, ikon maskable, dan service worker. Lobi dapat dibuka offline setelah cache pertama berhasil. Panggilan tetap memerlukan internet. |

- Batas enam orang termasuk host menjaga beban koneksi mesh. Setiap klien dapat mengirim hingga lima salinan media. Hindari banyak kamera jika koneksi atau baterai terbatas.
- Siapa pun dengan undangan bisa masuk selama room tersedia. Nama peserta tidak diverifikasi. Pertukaran koneksi dapat memperlihatkan alamat jaringan kepada peserta dan penyedia jaringan. Hindari membagikan kode ke publik.
- WebRTC mengenkripsi media selama transmisi. Host meneruskan chat ke peserta. Aplikasi tidak menyimpan rekaman atau riwayat chat di server. Nama, avatar dan preferensi disimpan di browser. Indikator Online mencerminkan status jaringan browser, bukan hasil pemeriksaan layanan.
- Akses server publik dapat berubah atau dibatasi jaringan. Untuk pemakaian yang membutuhkan ketersediaan terjamin, gunakan PeerServer sendiri melalui WSS dan TURN yang dikelola. Ubah `peerOptions` di `config.js` untuk memilih server. Jika mengatur `config.iceServers`, sertakan seluruh daftar STUN dan TURN yang dibutuhkan. Ambil kredensial TURN sementara dari backend tepercaya. Jangan menyimpan kunci permanen di JavaScript publik.
- Pemasangan mengikuti dukungan browser. Ketuk **Pasang aplikasi** atau gunakan menu browser. Di iPhone gunakan **Safari → Bagikan → Tambahkan ke Layar Utama**. Sistem operasi bisa menangguhkan tab atau PWA di latar belakang, terutama saat bermain game.
- Untuk pembaruan aset offline, naikkan versi cache di `sw.js` dan perbarui daftar aset. Tutup tab lama dan buka kembali setelah publikasi.

## Jika panggilan bermasalah

- **Mikrofon ditolak** — cek izin situs pada browser dan izin mikrofon pada sistem operasi. Masuk dengan mic mati jika hanya ingin mendengarkan.
- **Room tidak ditemukan** — minta link baru dan pastikan host masih di dalam room. Periksa pemblokiran WSS pada jaringan.
- **Suara tidak keluar** — ketuk tombol aktivasi suara jika muncul. Periksa volume, Bluetooth, mute dan speaker. Bila koneksi terus menyambung, coba jaringan lain dan periksa ketersediaan TURN.
- **Layar tidak bisa dibagikan** — tombol disembunyikan jika browser tidak menyediakan API terkait.

## Uji integrasi

Tes bersifat opsional dan terpisah dari hosting. Gunakan Node.js 22 atau 24 di salinan kerja lokal dengan UDP 3478 di loopback tersedia.

```sh
npm install --no-save --no-package-lock playwright@1.62.1 peer@1.0.2 express@4.22.3 node-turn@0.0.6
npx playwright install chromium
node tests/voice.cjs
```

Variabel lingkungan `CHROMIUM` bisa menunjuk ke executable Chromium yang sudah terpasang. Tes menyiapkan PeerServer dan STUN lokal, aplikasi di subpath `/kaxel-voice/`, serta mikrofon, kamera, dan layar simulasi. Jangan ikut mengunggah `node_modules`.

Pengujian lokal mencakup lebar 320–1440 piksel, validasi undangan, izin mic, join lewat kode dan link, pengukuran audio di penerima saat mute dan unmute, masuk tanpa izin mic lalu mengaktifkannya, speaker, chat, video, enam klien, penolakan peserta ketujuh, keluar, penghentian media, dan lobi offline.

Pengujian terpisah memakai tiga klien dengan signaling PeerJS Cloud melalui transport WebSocket Node dan STUN lokal. Pengujian ini belum mencakup koneksi langsung browser ke cloud dari jaringan seluler, relay TURN publik, instalasi PWA di perangkat fisik, atau panggilan lintas jaringan. Setelah publikasi, uji panggilan antara Wi-Fi dan data seluler, mute bergantian, serta buka ulang dari ikon PWA.

## Aset dan lisensi

PeerJS memakai lisensi MIT. DM Sans dan Space Grotesk memakai SIL Open Font License. Salinan lisensi dan pemberitahuan dependensi ada di `assets/`. Ilustrasi malam dibuat untuk Kaxel Voice. Ikon antarmuka dan avatar berbentuk SVG.

