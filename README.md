# DIA-YOUTH — Web App (Guest & User + FastAPI + MySQL + ML)

Aplikasi skrining dini risiko diabetes usia muda (15–35 tahun) dengan 2 peran:
- **Tamu (Guest, tanpa login):** Langsung pakai `index.html`, `hasil-analisis.html`, `dashboard-insight.html`, `edukasi-tips.html`, `tentang-aplikasi.html`. Riwayat tersimpan sementara di `localStorage`.
- **Pengguna (User, login):** Semua akses Tamu + auto-fill profil default + riwayat tes tersimpan permanen di **MySQL** (`profil-riwayat.html`). Riwayat dari Mode Tamu otomatis bermigrasi ke MySQL saat daftar/login.

## 1. Setup Database di MySQL / phpMyAdmin (XAMPP)
1. Nyalakan **Apache** & **MySQL** di XAMPP Control Panel.
2. Buka `http://localhost/phpmyadmin`.
3. Buat/import file **`backend/dia_youth_db.sql`** (tab **Import** → pilih file → **Go**).
4. Akun demo yang otomatis tersedia:
   - Email: `nadia@diayouth.id`
   - Password: `diayouth123`

## 2. Jalankan Backend FastAPI + Frontend
```bash
cd dia-youth-webapp/backend
pip install -r requirements.txt
uvicorn app:app --reload
```
Buka **`http://localhost:8000`** di browser.

> Konfigurasi MySQL default di `backend/app.py` memakai standar XAMPP (`host=127.0.0.1`, `port=3306`, `user=root`, `password=""`, `database=dia_youth_db`). Ubah lewat environment variable (`DB_HOST`, `DB_USER`, `DB_PASSWORD`, `DB_NAME`) jika berbeda.

## 3. Daftar File Utama
- `index.html`, `hasil-analisis.html`, `dashboard-insight.html`, `edukasi-tips.html`, `profil-riwayat.html`, `tentang-aplikasi.html`
- `login.html`, `register.html`
- `css/styles.css`
- `js/auth.js`, `js/app.js`, `js/risk-engine.js`, `js/cek-risiko.js`, `js/hasil-analisis.js`, `js/edukasi.js`, `js/profil-riwayat.js`
- `backend/app.py`, `backend/dia_youth_db.sql`, `backend/dia_youth_model_v1.joblib`, `backend/train_lgbm.py`, `backend/requirements.txt`
