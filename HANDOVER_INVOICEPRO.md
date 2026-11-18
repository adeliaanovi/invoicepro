# PANDUAN HANDOVER & OPERASIONAL — INVOICEPRO

Dokumen ini disusun khusus sebagai panduan serah-terima (*handover*) proyek InvoicePro kepada rekan tim yang bertugas mengelola Git repository, setup deployment Railway, menghubungkan layanan pihak ketiga (Supabase, Google Cloud, Midtrans), dan mempersiapkan demo mentor.

Seluruh fitur teknis inti dan penulisan kode telah diselesaikan serta diverifikasi dengan 204 unit & feature tests (100% lulus). Rekan tim **tidak perlu menulis ulang kode fitur**, melainkan cukup mengikuti langkah-langkah di bawah ini secara runut.

---

## 1. ARSITEKTUR & TEKNOLOGI PROYEK

- **Backend:** Laravel 12 (PHP 8.2+), Eloquent ORM, Laravel Sanctum, DomPDF, Google API Client.
- **Frontend:** React 19 (Vite), Tailwind CSS v4, Axios, React Router v7, html2pdf.js.
- **Database:** Supabase PostgreSQL.
- **File Storage:** Supabase Storage (REST API) & Laravel Local Storage.
- **Payment Gateway:** Midtrans Snap (Sandbox mode terintegrasi).
- **Email Service:** Google Gmail API (OAuth 2.0 per-user) & SMTP Mailer.
- **Task Scheduling:** Laravel Console Scheduler via Railway Cron (`schedule:run`).

---

## 2. STRUKTUR FOLDER PROYEK

```text
invoicePro/
├── .gitignore                    # Root gitignore (mengecualikan env, node_modules, vendor)
├── FINAL_AUDIT_INVOICEPRO.md     # Laporan audit komprehensif seluruh sistem
├── HANDOVER_INVOICEPRO.md        # Dokumen panduan handover ini
├── RAILWAY_DEPLOYMENT_CHECKLIST.md # Panduan langkah demi langkah deployment Railway
├── MIDTRANS_SETTLEMENT_DOCS.md   # Dokumentasi teknis evaluasi settlement Midtrans
├── railway.cron.json             # Konfigurasi cron Railway untuk task scheduling
│
├── backend/                      # Aplikasi Laravel 12 Backend
│   ├── .env.example              # Template variabel lingkungan backend
│   ├── app/                      # Controllers, Models, Services, Console Commands, Mail
│   ├── bootstrap/                # Laravel bootstrap & middleware configuration
│   ├── config/                   # Konfigurasi database, services, midtrans, sanctum
│   ├── database/                 # Migrations & Seeders
│   ├── railway.json              # Konfigurasi deploy backend Railway (Nixpacks)
│   ├── routes/                   # api.php, web.php, console.php
│   ├── scripts/railway-cron.sh   # Bash script eksekusi scheduler di Railway
│   ├── storage/                  # Logs & framework cache
│   └── tests/                    # 204 Unit & Feature tests (100% passing)
│
└── frontend/                     # Aplikasi React 19 SPA Frontend
    ├── .env.example              # Template variabel lingkungan frontend
    ├── package.json              # Frontend dependencies
    ├── vite.config.js            # Konfigurasi build Vite & Tailwind
    └── src/
        ├── api/                  # Axios service layer per modul
        ├── components/           # UI components, modals, invoice preview & templates
        ├── context/              # AuthContext, ThemeContext
        ├── layouts/              # MainLayout, AdminLayout
        ├── pages/                # Halaman aplikasi pengguna & admin
        ├── routes/               # AppRoutes & ProtectedRoute
        └── utils/                # Helper kalkulasi & ekspor PDF
```

---

## 3. CHECKLIST TUGAS REKAN HANDOVER

Berikut 10 tugas utama yang menjadi tanggung jawab rekan penerima:

- [ ] **Tugas 1: Verifikasi File & Source Code**
  - Pastikan folder proyek memiliki `backend/` dan `frontend/`.
  - Pastikan file `composer.lock` dan `package-lock.json` ada.
  - Pastikan tidak ada file rahasia `.env` lama yang tertinggal sebelum membuat commit Git.
- [ ] **Tugas 2: Jalankan Proyek di Lingkungan Lokal**
  - Jalankan instalasi dependensi backend dan frontend.
  - Jalankan test suite backend untuk memastikan lingkungan lokal bekerja 100%.
- [ ] **Tugas 3: Inisialisasi & Pengelolaan Git Repository**
  - Inisialisasi atau hubungkan ke remote repository Git (GitHub/GitLab).
  - Buat branch utama (`main` atau `master`).
  - Lakukan commit bersih dan push ke repository tim.
- [ ] **Tugas 4: Persiapan Akun Layanan Pihak Ketiga**
  - **Supabase:** Buat project baru, salin connection string PostgreSQL dan Service Role Key.
  - **Google Cloud Console:** Siapkan OAuth 2.0 Client ID untuk Google Login & Gmail API.
  - **Midtrans:** Siapkan akun Midtrans Sandbox, ambil Server Key & Client Key.
- [ ] **Tugas 5: Konfigurasi Supabase Storage Buckets**
  - Buat 4 bucket di Supabase Storage:
    1. `company-logos` (Public)
    2. `company-signatures` (Private)
    3. `product-images` (Public)
    4. `payment-proofs` (Private)
- [ ] **Tugas 6: Setup Layanan di Railway**
  - Buat Project baru di Railway.
  - Buat Service 1: `invoicepro-backend` (hubungkan dari folder `/backend`).
  - Buat Service 2: `invoicepro-frontend` (hubungkan dari folder `/frontend`).
  - Tambahkan Cron Schedule untuk eksekusi `railway-cron.sh`.
- [ ] **Tugas 7: Pengisian Environment Variables di Railway**
  - Isi variabel lingkungan pada masing-masing service sesuai daftar di bawah.
- [ ] **Tugas 8: Eksekusi Migrasi & Database Seeding**
  - Jalankan `php artisan migrate --force` dan `php artisan db:seed --force` melalui Railway CLI atau container terminal.
- [ ] **Tugas 9: Pengujian Online Pasca Deployment**
  - Uji alur register, login, pembuatan invoice, upload logo, pengiriman Gmail, dan simulasi webhook Midtrans.
- [ ] **Tugas 10: Persiapan Akun & Skenario Demo Mentor**
  - Siapkan 1 akun Admin, 1 akun Pengguna Free, dan 1 akun Pengguna Pro untuk mendemokan batasan kuota serta fitur premium.

---

## 4. CARA MENJALANKAN PROYEK DI LOKAL

### Prasyarat:
- PHP >= 8.2 dengan ekstensi `pdo_pgsql`, `pdo_sqlite`, `curl`, `mbstring`, `openssl`, `gd`.
- Composer >= 2.x
- Node.js >= 20.x dan npm
- PostgreSQL lokal atau koneksi internet ke Supabase

### Langkah Menjalankan Backend:
```bash
# 1. Masuk ke direktori backend
cd backend

# 2. Pasang dependensi
composer install

# 3. Buat file .env dari template
cp .env.example .env

# 4. Generate application key
php artisan key:generate

# 5. Konfigurasikan koneksi database di .env, lalu jalankan migrasi & seeder
php artisan migrate --seed

# 6. Jalankan unit & feature tests untuk verifikasi
php artisan test

# 7. Jalankan server lokal
php artisan serve
# Backend berjalan di: http://localhost:8000
```

### Langkah Menjalankan Frontend:
```bash
# 1. Buka terminal baru dan masuk ke direktori frontend
cd frontend

# 2. Pasang dependensi
npm install

# 3. Buat file .env dari template
cp .env.example .env

# 4. Jalankan server development
npm run dev
# Frontend berjalan di: http://localhost:5173
```

---

## 5. DAFTAR ENVIRONMENT VARIABLES (TANPA NILAI)

### A. Backend (`backend/.env`)
Salin dari `backend/.env.example` lalu lengkapi nilainya:

```ini
APP_NAME=InvoicePro
APP_ENV=production        # Ubah ke production saat di Railway (local di development)
APP_KEY=                  # Hasil generate dari 'php artisan key:generate'
APP_DEBUG=false           # WAJIB false di production
APP_URL=                  # Domain publik backend Railway (contoh: https://backend-production-xxxx.up.railway.app)
FRONTEND_URL=             # Domain publik frontend Railway (contoh: https://frontend-production-xxxx.up.railway.app)

APP_LOCALE=id
APP_FALLBACK_LOCALE=en
APP_FAKER_LOCALE=id_ID
APP_MAINTENANCE_DRIVER=file
BCRYPT_ROUNDS=12

LOG_CHANNEL=stack
LOG_STACK=single
LOG_LEVEL=info

# Database Supabase PostgreSQL
DB_CONNECTION=pgsql
DB_HOST=                  # Host Supabase (contoh: aws-0-ap-southeast-1.pooler.supabase.com)
DB_PORT=5432              # atau 6543 untuk transaction pooler
DB_DATABASE=postgres
DB_USERNAME=postgres.xxxx
DB_PASSWORD=              # Password database Supabase
DB_SSLMODE=require

SESSION_DRIVER=database
SESSION_LIFETIME=120
SESSION_ENCRYPT=false
QUEUE_CONNECTION=sync
CACHE_STORE=database

# Mailer (untuk email sistem/reset password)
MAIL_MAILER=smtp
MAIL_HOST=
MAIL_PORT=587
MAIL_USERNAME=
MAIL_PASSWORD=
MAIL_FROM_ADDRESS=
MAIL_FROM_NAME="InvoicePro"

# Midtrans Payment Gateway
MIDTRANS_MERCHANT_ID=
MIDTRANS_CLIENT_KEY=
MIDTRANS_SERVER_KEY=
MIDTRANS_IS_PRODUCTION=false
MIDTRANS_INVOICE_ENABLED_PAYMENTS=bank_transfer,gopay,qris

# Google Cloud OAuth (Login & Gmail per-user)
GOOGLE_CLIENT_ID=
GOOGLE_CLIENT_SECRET=
GOOGLE_REDIRECT_URI="${APP_URL}/api/auth/google/callback"
GOOGLE_MAIL_REDIRECT_URI="${APP_URL}/api/google-mail/callback"

# Supabase Storage Integration
SUPABASE_URL=             # URL Project Supabase (contoh: https://xxxx.supabase.co)
SUPABASE_SERVICE_ROLE_KEY=# Service Role Key (secret) Supabase
SUPABASE_LOGO_BUCKET=company-logos
SUPABASE_SIGNATURE_BUCKET=company-signatures
SUPABASE_PRODUCT_BUCKET=product-images
SUPABASE_PAYMENT_PROOF_BUCKET=payment-proofs
```

### B. Frontend (`frontend/.env`)
Salin dari `frontend/.env.example`:

```ini
VITE_API_BASE_URL=https://backend-production-xxxx.up.railway.app/api
```

---

## 6. CARA PEMBUATAN ARSIP ZIP YANG AMAN

Jika proyek perlu diserahkan dalam bentuk ZIP, **JANGAN** klik kanan dan kompres seluruh folder secara manual di Windows Explorer karena akan menyertakan file kredensial, cache, dan node_modules yang sangat besar.

### Opsi 1: Menggunakan Git Archive (SANGAT DIREKOMENDASIKAN)
Metode ini otomatis mengecualikan seluruh file yang diabaikan `.gitignore` dan file rahasia:
```bash
# Jalankan di direktori root project
git archive --format=zip --output=invoicepro-clean-handover.zip HEAD
```

### Opsi 2: Menggunakan PowerShell Script Pembersih
Jika membuat zip tanpa git archive, pastikan folder berikut sudah bersih:
```powershell
# 1. Hapus cache dan vendor/node_modules sementara
Remove-Item -Recurse -Force backend/vendor, frontend/node_modules, frontend/dist -ErrorAction SilentlyContinue
Remove-Item -Recurse -Force backend/storage/logs/*.log, backend/storage/framework/sessions/* -ErrorAction SilentlyContinue

# 2. Hapus file kredensial lokal
Remove-Item backend/.env, frontend/.env, backend/*.bak, backend/*.backup -ErrorAction SilentlyContinue

# 3. Kompres folder bersih
Compress-Archive -Path backend, frontend, *.md, railway.cron.json, .gitignore -DestinationPath invoicepro-handover.zip
```

---

## 7. CATATAN FITUR UNTUK DEMO MENTOR

Saat melakukan presentasi atau demo ke mentor, perhatikan poin berikut:
1. **Peragaan Paket Free vs Pro:**
   - Akun Free: Maksimal 10 invoice, 10 customer, 20 produk. Template premium terkunci.
   - Akun Pro: Bebas membuat invoice tanpa batas, akses ke invoice recurring otomatis, dan pengiriman tautan bayar online Midtrans.
2. **Pencatatan Pembayaran Parsial:**
   - Buat invoice dengan nominal contoh Rp 1.000.000.
   - Lakukan pencatatan pembayaran manual sebagian Rp 400.000.
   - Tunjukkan bahwa status dokumen tetap `Sent`, status pembayaran menjadi `Partially Paid`, dan sisa tagihan menjadi Rp 600.000.
   - Lakukan pelunasan sisa Rp 600.000 hingga status menjadi `Paid`.
3. **Upload Bukti Transfer Customer:**
   - Buka tautan pembayaran publik (`/payment/finish?token=...`).
   - Unggah bukti transfer sebagai customer.
   - Buka kembali invoice detail di akun pemilik untuk menyetujui (*approve*) bukti tersebut.
4. **Catatan Transparan kepada Mentor Mengenai Fitur Masa Depan:**
   - *Midtrans Customer VA:* Jelaskan bahwa implementasi teknis telah selesai 100% dan lulus 45 unit test di Sandbox, dan tim sedang menunggu arahan mentor mengenai pemilihan model rekening settlement untuk produksi (Midtrans Aggregator vs Iris Disbursement).
