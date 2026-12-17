# Roadmap 04 - Pembayaran Online Customer: Dokumentasi Konfigurasi Midtrans

## Evaluasi Model Settlement Midtrans

### Kondisi Saat Ini
Konfigurasi Midtrans yang digunakan oleh InvoicePro adalah **satu merchant account tunggal**
(MIDTRANS_MERCHANT_ID=<MERCHANT_ID>) yang dimiliki oleh operator InvoicePro sendiri.

### Pertanyaan Kritis
> "Apakah setiap perusahaan pengguna InvoicePro dapat menerima settlement ke rekeningnya sendiri?"

### Jawaban Tegas: TIDAK secara default.

Dengan model Midtrans standar (Snap/Core API):
- **Semua dana masuk ke rekening settlement operator InvoicePro**, bukan ke rekening masing-masing perusahaan pengguna.
- Rekening bank yang tercatat di `company_profiles` (bank_name, bank_account_number) HANYA digunakan
  untuk menampilkan instruksi transfer manual ke customer — BUKAN rekening settlement Midtrans.

### Opsi yang Tersedia dari Midtrans

#### 1. Midtrans Normal (yang saat ini dipakai)
- Satu merchant account
- Settlement masuk ke rekening operator InvoicePro
- Cocok jika InvoicePro ingin menjadi payment aggregator dan melakukan rekonsiliasi manual

#### 2. Midtrans Iris (Disbursement API)
- Memungkinkan disbursement/penerusan dana ke rekening lain setelah settlement
- Membutuhkan integrasi tambahan: https://iris-docs.midtrans.com/
- Operator InvoicePro harus mendaftarkan rekening tujuan setiap pengguna ke Iris

#### 3. Midtrans Sub-Merchant / Marketplace
- Tersedia untuk model marketplace
- Memerlukan pengajuan ke Midtrans dan persetujuan khusus
- Belum tersedia sebagai self-service
- Hubungi: hello@midtrans.com untuk diskusi merchant model ini

#### 4. White-label / Custom Merchant Account per Pengguna
- Setiap pengguna InvoicePro memiliki merchant account Midtrans sendiri
- Memerlukan setiap pengguna mendaftar ke Midtrans secara mandiri
- InvoicePro bisa menyimpan server_key masing-masing secara terenkripsi
- Paling aman dan transparan untuk pengguna, namun kompleks untuk onboarding

### Implementasi Saat Ini (Sandbox/Mock)

Implementasi Roadmap 04 menggunakan:
- Midtrans Sandbox (is_production=false)
- Satu server_key dari .env
- Konfirmasi melalui webhook (signature-verified)

**Tidak ada dana nyata yang berpindah.**
**Ini adalah implementasi mock yang dapat diuji, bukan pembayaran production.**

### Yang Perlu Dikonfigurasi untuk Production

1. **Midtrans Webhook URL**:
   Daftarkan ke Midtrans Dashboard:
   - Subscription: `https://your-domain.com/api/midtrans/callback`
   - Invoice Customer: `https://your-domain.com/api/midtrans/invoice-callback`

2. **MIDTRANS_IS_PRODUCTION=true** di production environment

3. **Model Settlement**: Putuskan salah satu dari 4 opsi di atas sebelum go-live

4. **Virtual Account**: Midtrans secara otomatis menyediakan VA number dari bank-bank yang didukung
   (BCA, BNI, BRI, Mandiri, Permata). VA number akan dikembalikan dalam webhook notification.

### Status BLOCKED untuk fitur ini:
- [ ] Belum ada keputusan model settlement untuk perusahaan pengguna
- [ ] Belum ada production merchant account
- [ ] VA number hanya tersedia dari Midtrans Sandbox (tidak real)
- [ ] Konfirmasi email settlement hanya dapat diuji dengan Sandbox webhook

---
Dokumen dibuat: 2026-11-10

## Konfigurasi metode pembayaran invoice (perbaikan manual)

Metode pembayaran invoice customer dibaca dari konfigurasi:

`MIDTRANS_INVOICE_ENABLED_PAYMENTS=bank_transfer`

Default hanya `bank_transfer` (Virtual Account). Tambahkan `gopay` atau `qris` hanya setelah metode tersebut diaktifkan dan diverifikasi pada akun merchant yang digunakan. Nilai yang tidak dikenal diabaikan; jika daftar kosong, aplikasi kembali menggunakan `bank_transfer`.

Pengaturan ini hanya berlaku untuk transaksi invoice (`INV-`). Daftar metode subscription dipertahankan seperti implementasi sebelumnya agar checkout subscription tidak berubah.

## Expiry time dan webhook terlambat

- `expiry_time` pada notifikasi `pending` disimpan ke `payments.expired_at` jika formatnya valid.
- Halaman pembayaran publik menampilkan `payment.expired_at`; pesan expired/failed memberi arahan meminta tautan baru kepada penerbit invoice.
- Notifikasi non-sukses tidak boleh menurunkan status terminal (`settlement`, `capture`, `expired`, `failed`, `cancelled`) menjadi `pending` atau status non-sukses lain.
- Settlement terverifikasi tetap dapat merekonsiliasi transaksi yang sebelumnya ditandai expired/failed, jika provider mengirim notifikasi settlement yang sah.
- Retry dilakukan dengan menerbitkan transaksi/link baru oleh pemilik invoice setelah transaksi sebelumnya berstatus expired/failed; transaksi Midtrans lama tidak digunakan ulang.
