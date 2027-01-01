# Catatan Keputusan Arsitektur (DECISIONS.md)

## 1. Sumber Tunggal Konfigurasi Paket (`src/config/plans.config.js`)
- Seluruh definisi paket (`FREE`, `PREMIUM_MONTHLY`, `PREMIUM_YEARLY`, `PREMIUM_LIFETIME`), angka batas kapasitas, aturan fitur, masa tenggang (`GRACE_PERIOD_DAYS = 3`), dan batas pemakaian wajar OCR (`OCR_UNLIMITED_SOFT_CAP_MONTHLY = 500`) disimpan di `src/config/plans.config.js`.
- Tabel perbandingan di UI (`PricingPage.jsx`), logika evaluasi hak akses (`src/utils/planPolicy.js`), serta skema migrasi database (`supabase/migrations/20260401_plan_entitlements_and_enforcement.sql`) disinkronkan dari definisi ini.

## 2. Arsitektur Penegakan Backend (Supabase PostgreSQL RPC + RLS + Trigger)
- Aplikasi ini adalah React + Vite SPA yang terhubung langsung ke Supabase (PostgreSQL + Auth) tanpa server Node.js/Express terpisah.
- Penegakan batas di sisi server diimplementasikan langsung di PostgreSQL melalui:
  1. Tabel `public.plan_entitlements` yang menyimpan batas tiap paket di database (klien tidak pernah dipercaya untuk menentukan status atau batas paketnya).
  2. Fungsi `public.get_effective_subscription(p_user_id)` (`SECURITY DEFINER`) yang mengevaluasi status aktif, masa tenggang 3 hari setelah `subscription_end`, dan penurunan akses otomatis ke `FREE` setelah masa tenggang berakhir **tanpa menghapus data pengguna**.
  3. Kebijakan RLS pada `public.user_subscriptions` dikunci agar pengguna biasa tidak dapat melakukan `INSERT`/`UPDATE` paketnya sendiri; inisialisasi pengguna baru dilakukan oleh fungsi `ensure_user_subscription()` yang hanya membuat entri `FREE`.
  4. Trigger `BEFORE INSERT/UPDATE` pada `public.transactions` dan `public.category_budgets` untuk menegakkan batas transaksi bulanan, batas kategori kustom, dan batas anggaran bulanan dengan kode error terstruktur (`PLAN_LIMIT_EXCEEDED:<code>`).
  5. Kebijakan `SELECT` RLS pada `public.transactions` + fungsi `public.get_history_summary()` untuk membatasi rentang riwayat yang dapat dibaca sesuai paket (30 hari / 12 bulan / tanpa batas) sambil menjaga data lama tetap tersimpan aman di database.
  6. Tabel `public.monthly_usage_logs` + fungsi RPC `public.consume_feature_quota(p_feature_type, p_request_id, p_metadata)` dengan advisory lock dan unique constraint `(user_id, feature_type, request_id)` untuk menghitung kuota bulanan (reset otomatis tiap pergantian bulan `YYYY-MM`) dan mencegah penghitungan ganda pada permintaan OCR yang terduplikasi.

## 3. Fitur yang Belum Ada di Aplikasi
- Fitur **Jumlah dompet/rekening**, **Perangkat**, dan **Cadangan (backup & riwayat versi)** tidak ada di aplikasi (tidak ada tabel maupun UI terkait), sehingga dihapus dari tabel perbandingan paket agar tidak menjanjikan fitur fiktif.
- Fitur **Ekspor CSV**, **Grafik perbandingan periode**, dan **Ekspor PDF bulanan vs tahunan** dibangun di aplikasi karena fondasinya sudah tersedia (`excelEngine.js`, `DashboardCharts.jsx`, `pdfExport.js`).

## 4. Strategi Pengujian Tanpa Dependensi Tambahan
- Untuk menjaga `package.json` bebas dari dependensi baru sesuai aturan, rangkaian tes otomatis ditulis menggunakan modul bawaan Node.js (`node:test` dan `node:assert/strict`) yang tersedia di Node.js v26+, dijalankan melalui `npm test` (`node --test tests/*.test.js`).
