# Sistem Inventory Gudang GA (General Affairs)

Aplikasi web manajemen inventaris gudang General Affairs (GA) siap pakai untuk mengelola stok barang, barang masuk, barang keluar, permintaan karyawan, persetujuan, stock opname, notifikasi, audit log, dan 7 jenis laporan.

## Arsitektur & Tech Stack

- **Frontend**: React 18 + Vite + Tailwind CSS + Lucide Icons + Chart.js + SheetJS (`xlsx`) + QRCode — di-deploy ke **Vercel** (`frontend/vercel.json`).
- **Backend**: Google Apps Script Web App (`backend/*.gs` + `backend/appsscript.json`).
- **Database**: Google Spreadsheet (16 sheet, batch read/write, `CacheService`, `LockService`).
- **Storage Gambar**: Google Drive otomatis (folder `Inventory GA` dengan 5 subfolder).

## Struktur Folder

```text
INVENTORY GA/
├── backend/
│   ├── appsscript.json      # Config timezone Asia/Jakarta, OAuth scopes, Web App
│   ├── Code.gs              # Router doGet/doPost & RBAC enforcement
│   ├── Utils.gs             # Batch Sheets I/O, CacheService, LockService, AuditLog
│   ├── Setup.gs             # setupDatabase() — buat 16 sheet, Drive folder & seed data
│   ├── Auth.gs              # SHA-256 + salt, session token, lockout 5x, User CRUD
│   ├── Drive.gs             # Upload base64 -> Drive, public thumbnail URL, trash lama
│   ├── Master.gs            # Kategori dinamis, Satuan, Lokasi, Departemen, Supplier, Settings
│   ├── Items.gs             # CRUD Barang, kode otomatis, Bulk Import, privasi role
│   ├── Transactions.gs      # Barang Masuk (multi-item), Barang Keluar, Stock Opname
│   ├── Requests.gs          # Permintaan Pemohon, Approval/Partial/Reject, Serah Terima
│   └── Reports.gs           # Dashboard per role + Kartu Stok + Laporan Pemakaian
├── frontend/
│   ├── public/
│   │   ├── icon.svg
│   │   └── manifest.webmanifest
│   ├── src/
│   │   ├── components/
│   │   │   ├── layout/AppLayout.jsx
│   │   │   └── ui/{CategoryIcon,CommonUI,ConfirmModal,ImageUploader,ItemPhoto,Modal,SearchableSelect}.jsx
│   │   ├── context/{AppContext,ToastContext}.jsx
│   │   ├── hooks/useDebounce.js
│   │   ├── pages/{LoginPage,DashboardPage,CatalogPage,CategoriesPage,ItemsPage,StockInPage,StockOutPage,StockOpnamePage,RequestsPage,ReportsPage,MasterDataPage,UsersPage,SettingsPage,ProfilePage,AuditLogPage}.jsx
│   │   ├── services/api.js
│   │   └── utils/{excel,format,image}.js
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   ├── vercel.json
│   └── vite.config.js
└── README.md
```

## Akun Default (Dibuat oleh `setupDatabase()`)

| Role | Username | Email | Password Awal | Catatan |
|---|---|---|---|---|
| **Super Admin** | `superadmin` | `superadmin@perusahaan.co.id` | `AdminGA#2026!` | **WAJIB ganti password saat login pertama** |
| **Admin GA** | `adminga` | `adminga@perusahaan.co.id` | `AdminGA123!` | Kelola stok, transaksi, approval, laporan |
| **Pemohon** | `pemohon` | `dimas.prasetyo@perusahaan.co.id` | `Pemohon123!` | Katalog, keranjang & permintaan pribadi |

## Pengembangan Lokal

```bash
cd frontend
cp .env.example .env
# Isi VITE_API_URL dengan URL Web App Apps Script (/exec)
npm install
npm run dev
```

## Build Produksi

```bash
cd frontend
npm run build
```
