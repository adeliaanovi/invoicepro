# PANDUAN LANGKAH DEMI LANGKAH DEPLOYMENT RAILWAY — INVOICEPRO

Dokumen ini berisi panduan teknis langkah demi langkah untuk melakukan deployment proyek InvoicePro ke platform **Railway** dengan arsitektur paling sederhana, hemat biaya, dan sesuai konfigurasi aktual kode.

---

## 1. ARSITEKTUR LAYANAN DI RAILWAY

Untuk kemudahan pemeliharaan dan isolasi lingkungan, disarankan arsitektur **2 Service** di dalam 1 Railway Project:

```text
┌────────────────────────────────────────────────────────┐
│                   Railway Project                      │
│                                                        │
│  ┌───────────────────────┐   ┌───────────────────────┐ │
│  │   invoicepro-frontend │   │   invoicepro-backend  │ │
│  │   (Vite React Static) │   │   (Laravel 12 API)    │ │
│  │                       │   │                       │ │
│  │   Port: 80 / 3000     │   │   Nixpacks Builder    │ │
│  │   Root: /frontend     │   │   Root: /backend      │ │
│  └───────────┬───────────┘   └───────────┬───────────┘ │
│              │                           │             │
│              └───────────── API ─────────┘             │
│                                          │             │
│                             Cron Schedule Job          │
│                             (schedule:run via bash)    │
└──────────────────────────────────────────┼─────────────┘
                                           │
                        ┌──────────────────┴──────────────────┐
                        │      Layanan Cloud Eksternal        │
                        │                                     │
                        │ • Supabase: PostgreSQL & Storage    │
                        │ • Google Cloud: OAuth & Gmail API   │
                        │ • Midtrans: Sandbox Snap Webhook    │
                        └─────────────────────────────────────┘
```

---

## 2. LANGKAH-LANGKAH DEPLOYMENT

### LANGKAH 1: Persiapan Akun & Layanan Eksternal

#### A. Database & Storage Supabase
1. Masuk ke [Supabase Dashboard](https://supabase.com).
2. Buat Project baru atau gunakan project yang ada (Region disarankan Singapore `ap-southeast-1` agar latensi rendah ke Railway).
3. Salin kredensial database dari menu **Settings > Database > Connection Parameters**:
   - `DB_HOST`: contoh `aws-0-ap-southeast-1.pooler.supabase.com`
   - `DB_PORT`: `5432` (Session pooler) atau `6543` (Transaction pooler)
   - `DB_DATABASE`: `postgres`
   - `DB_USERNAME`: `postgres.xxxxxx`
   - `DB_PASSWORD`: password database Supabase Anda
4. Salin URL dan Service Role Key dari menu **Settings > API**:
   - `SUPABASE_URL`: `https://xxxx.supabase.co`
   - `SUPABASE_SERVICE_ROLE_KEY`: Key secret `service_role` (jangan gunakan `anon` key untuk backend storage).
5. Buat 4 storage bucket di menu **Storage**:
   - `company-logos` -> Centang **Public bucket**.
   - `product-images` -> Centang **Public bucket**.
   - `company-signatures` -> **Private bucket** (uncheck Public).
   - `payment-proofs` -> **Private bucket** (uncheck Public).

#### B. Google Cloud Console (OAuth & Gmail)
1. Buka [Google Cloud Console](https://console.cloud.google.com).
2. Aktifkan **Gmail API** pada menu APIs & Services.
3. Konfigurasikan OAuth Consent Screen (User Type: External / Testing).
4. Buat OAuth 2.0 Client ID (Web Application):
   - Simpan `GOOGLE_CLIENT_ID` dan `GOOGLE_CLIENT_SECRET`.
   - Authorized Redirect URIs (sementara isi lokal, nanti tambahkan domain Railway backend):
     - `https://[DOMAIN-BACKEND-RAILWAY]/api/auth/google/callback`
     - `https://[DOMAIN-BACKEND-RAILWAY]/api/google-mail/callback`

#### C. Midtrans Payment Gateway
1. Masuk ke [Midtrans Dashboard (Sandbox)](https://dashboard.sandbox.midtrans.com).
2. Masuk ke menu **Settings > Access Keys**:
   - Salin `Merchant ID`, `Client Key`, dan `Server Key`.
3. Masuk ke menu **Settings > Configuration**:
   - Payment Notification URL (nanti diisi setelah backend online):
     - Subscription Webhook: `https://[DOMAIN-BACKEND-RAILWAY]/api/midtrans/callback`
     - Customer Invoice Webhook: `https://[DOMAIN-BACKEND-RAILWAY]/api/midtrans/invoice-callback`

---

### LANGKAH 2: Deploy Backend Service di Railway

1. Buka [Railway Dashboard](https://railway.app), klik **New Project > Deploy from GitHub repo**.
2. Pilih repositori InvoicePro.
3. Klik **Add Service** dan konfigurasikan service backend:
   - **Service Name:** `invoicepro-backend`
   - **Root Directory:** `/backend`
4. Masuk ke tab **Variables** pada service backend dan masukkan variabel lingkungan berikut:
   ```env
   APP_NAME=InvoicePro
   APP_ENV=production
   APP_KEY=[GENERATE_KEY_DENGAN_PHP_ARTISAN_KEY_GENERATE]
   APP_DEBUG=false
   APP_URL=https://${{RAILWAY_PUBLIC_DOMAIN}}
   FRONTEND_URL=https://[DOMAIN_FRONTEND_RAILWAY]

   APP_LOCALE=id
   APP_FALLBACK_LOCALE=en
   APP_FAKER_LOCALE=id_ID
   BCRYPT_ROUNDS=12

   LOG_CHANNEL=stack
   LOG_STACK=single
   LOG_LEVEL=info

   DB_CONNECTION=pgsql
   DB_HOST=[HOST_SUPABASE]
   DB_PORT=5432
   DB_DATABASE=postgres
   DB_USERNAME=[USER_SUPABASE]
   DB_PASSWORD=[PASSWORD_SUPABASE]
   DB_SSLMODE=require

   SESSION_DRIVER=database
   SESSION_LIFETIME=120
   SESSION_ENCRYPT=false
   QUEUE_CONNECTION=sync
   CACHE_STORE=database

   MAIL_MAILER=smtp
   MAIL_HOST=smtp.mailgun.org
   MAIL_PORT=587
   MAIL_USERNAME=null
   MAIL_PASSWORD=null
   MAIL_FROM_ADDRESS="no-reply@invoicepro.com"
   MAIL_FROM_NAME="InvoicePro"

   MIDTRANS_MERCHANT_ID=[MERCHANT_ID]
   MIDTRANS_CLIENT_KEY=[CLIENT_KEY]
   MIDTRANS_SERVER_KEY=[SERVER_KEY]
   MIDTRANS_IS_PRODUCTION=false
   MIDTRANS_INVOICE_ENABLED_PAYMENTS=bank_transfer,gopay,qris

   GOOGLE_CLIENT_ID=[GOOGLE_CLIENT_ID]
   GOOGLE_CLIENT_SECRET=[GOOGLE_CLIENT_SECRET]
   GOOGLE_REDIRECT_URI=https://${{RAILWAY_PUBLIC_DOMAIN}}/api/auth/google/callback
   GOOGLE_MAIL_REDIRECT_URI=https://${{RAILWAY_PUBLIC_DOMAIN}}/api/google-mail/callback

   SUPABASE_URL=[SUPABASE_URL]
   SUPABASE_SERVICE_ROLE_KEY=[SUPABASE_KEY]
   SUPABASE_LOGO_BUCKET=company-logos
   SUPABASE_SIGNATURE_BUCKET=company-signatures
   SUPABASE_PRODUCT_BUCKET=product-images
   SUPABASE_PAYMENT_PROOF_BUCKET=payment-proofs
   ```
5. Masuk ke tab **Settings > Networking** dan klik **Generate Domain** untuk mendapatkan URL publik backend.
6. Masuk ke tab **Deployments > View Logs** untuk memverifikasi proses build Nixpacks dan startup PHP.

---

### LANGKAH 3: Jalankan Database Migration & Seeder

Setelah service backend aktif:
1. Buka terminal container melalui menu **Railway Dashboard > invoicepro-backend > Deployments > View Logs / Shell**.
2. Jalankan perintah migrasi dan seeder database:
   ```bash
   php artisan migrate --force
   php artisan db:seed --force
   ```
3. Verifikasi bahwa tabel `users`, `plans`, `templates`, `invoices`, `payments`, `invoice_reminders`, dll. telah terbuat di Supabase.

---

### LANGKAH 4: Konfigurasi Scheduler (Cron Job) di Railway

Aplikasi InvoicePro membutuhkan eksekusi scheduler harian untuk:
- Mengirim pengingat pembayaran otomatis (`invoices:send-reminders`).
- Memproses pembuatan invoice berkala (`invoices:process-recurring`).

Di Railway, Anda dapat mengaktifkannya dengan salah satu dari dua metode:

#### Opsi A: Menggunakan Fitur Cron Schedule Railway (Paling Mudah)
1. Di service `invoicepro-backend`, buka tab **Settings > Deploy**.
2. Masukkan pengaturan Cron:
   - **Cron Schedule:** `* * * * *` (setiap menit)
   - **Command:** `php artisan schedule:run`

#### Opsi B: Menggunakan Service Terpisah / Script
Railway juga dapat membaca konfigurasi dari `backend/scripts/railway-cron.sh` dan `railway.cron.json` yang telah disediakan di dalam repositori.

---

### LANGKAH 5: Deploy Frontend Service di Railway

1. Di Railway Project yang sama, klik **+ New > GitHub Repo**.
2. Pilih repositori InvoicePro yang sama.
3. Konfigurasikan service:
   - **Service Name:** `invoicepro-frontend`
   - **Root Directory:** `/frontend`
4. Buka tab **Variables** dan tambahkan variabel environment frontend:
   ```env
   VITE_API_BASE_URL=https://[DOMAIN-BACKEND-RAILWAY]/api
   ```
5. Buka tab **Settings > Networking** dan klik **Generate Domain** untuk mendapatkan URL publik frontend.
6. Salin domain publik frontend tersebut, lalu perbarui variabel `FRONTEND_URL` di service `invoicepro-backend` agar CORS dan redirect OAuth bekerja sinkron.

---

### LANGKAH 6: Sinkronisasi Callback URLs Pasca Deployment

Setelah kedua domain Railway aktif:
1. **Google Cloud Console:**
   - Tambahkan URL callback resmi ke Authorized Redirect URIs:
     - `https://[DOMAIN-BACKEND-RAILWAY]/api/auth/google/callback`
     - `https://[DOMAIN-BACKEND-RAILWAY]/api/google-mail/callback`
2. **Midtrans Dashboard:**
   - Tambahkan URL webhook resmi ke Notification URL:
     - `https://[DOMAIN-BACKEND-RAILWAY]/api/midtrans/callback`
     - `https://[DOMAIN-BACKEND-RAILWAY]/api/midtrans/invoice-callback`

---

## 3. CHECKLIST PENGUJIAN ONLINE PASCA-DEPLOYMENT (SMOKE TESTING)

Setelah deployment selesai dan domain aktif, lakukan verifikasi manual berikut:

- [ ] **Health Check API:** Buka browser ke `https://[DOMAIN-BACKEND-RAILWAY]/up` -> Menghasilkan status 200 OK.
- [ ] **Registrasi & Login:** Buka frontend, buat akun baru, pastikan token login tersimpan dan dashboard dapat diakses.
- [ ] **Google OAuth Login:** Klik login dengan Google, pastikan redirect dan callback berhasil.
- [ ] **Setup Profil Perusahaan:** Masuk ke menu Company Profile, upload logo dan tanda tangan. Pastikan file tersimpan di Supabase Storage.
- [ ] **Koneksi Akun Gmail:** Masuk ke menu profil / pengaturan Gmail, hubungkan akun Google. Pastikan status terhubung (*connected*).
- [ ] **Pembuatan Invoice:** Buat invoice baru, simpan sebagai Sent. Unduh dokumen PDF untuk memastikan rendering client-side bekerja normal.
- [ ] **Kirim Invoice via Gmail:** Kirim invoice ke email testing; verifikasi email diterima beserta lampiran PDF.
- [ ] **Pembayaran Manual & Upload Bukti:** Buka tautan pembayaran publik di incognito window, unggah bukti transfer. Buka kembali di akun pemilik dan setujui bukti transfer.
- [ ] **Langganan Midtrans Pro:** Masuk ke halaman Subscription, lakukan checkout Midtrans Sandbox menggunakan kartu kredit testing (4111111111111111) atau Virtual Account simulator Midtrans. Verifikasi status langganan berubah menjadi Pro.
- [ ] **Scheduler Test:** Verifikasi log eksekusi cron di tab Deployment Logs untuk memastikan `schedule:run` berjalan tanpa error setiap menit.
