/**
 * ============================================================================
 * Setup.gs — Inisialisasi Otomatis Database Spreadsheet, Drive Folder & Seed Data
 * Jalankan fungsi setupDatabase() SEKALI dari Editor Apps Script!
 * ============================================================================
 */

/**
 * Fungsi utama setup otomatis:
 * 1. Membuat semua 16 sheet + header + styling header.
 * 2. Membuat folder Google Drive "Inventory GA" beserta 5 subfolder.
 * 3. Mengisi pengaturan default, 5 kategori, satuan, lokasi, departemen, supplier,
 *    3 akun default (Super Admin, Admin GA, Pemohon), dan 20 barang contoh.
 */
function setupDatabase() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!ss) {
    throw new Error('Jalankan setupDatabase() dari Apps Script yang terikat (bound) ke Google Spreadsheet.');
  }

  // Simpan ID Spreadsheet ke Script Properties agar aman diakses oleh Web App
  PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', ss.getId());

  // 1. Buat seluruh sheet + header baris 1
  Object.keys(SHEET_HEADERS).forEach(function(sheetName) {
    let sheet = ss.getSheetByName(sheetName);
    if (!sheet) {
      sheet = ss.insertSheet(sheetName);
    }
    const headers = SHEET_HEADERS[sheetName];
    if (sheet.getLastRow() === 0) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
      sheet.getRange(1, 1, 1, headers.length)
        .setFontWeight('bold')
        .setBackground('#0F172A')
        .setFontColor('#FFFFFF');
      sheet.setFrozenRows(1);
    }
  });

  // Hapus sheet bawaan "Sheet1" jika kosong dan tidak terpakai
  const defaultSheet = ss.getSheetByName('Sheet1');
  if (defaultSheet && ss.getSheets().length > 1 && defaultSheet.getLastRow() <= 1) {
    ss.deleteSheet(defaultSheet);
  }

  // 2. Buat folder induk Google Drive & 5 subfolder
  const folderIds = ensureDriveFolders_();

  // 3. Seed Settings (hanya jika kosong)
  const now = nowIso_();
  const existingSettings = readSheetObjects_(SHEETS.SETTINGS, false);
  if (existingSettings.length === 0) {
    const defaultSettings = [
      { key: 'nama_perusahaan', value: 'PT. Handal Indonesia Motor — General Affairs' },
      { key: 'logo_url', value: '' },
      { key: 'logo_file_id', value: '' },
      { key: 'default_stok_minimum', value: '5' },
      { key: 'prefix_stock_in', value: 'IN' },
      { key: 'prefix_stock_out', value: 'OUT' },
      { key: 'prefix_request', value: 'REQ' },
      { key: 'session_hours', value: '8' },
      { key: 'default_theme', value: 'light' },
      { key: 'enable_email_notification', value: 'false' },
      { key: 'drive_root_folder_id', value: folderIds.root },
      { key: 'drive_foto_barang_id', value: folderIds.fotoBarang },
      { key: 'drive_bukti_masuk_id', value: folderIds.buktiMasuk },
      { key: 'drive_bukti_serah_id', value: folderIds.buktiSerah },
      { key: 'drive_foto_profil_id', value: folderIds.fotoProfil },
      { key: 'drive_logo_id', value: folderIds.logo }
    ].map(function(s) {
      return { key: s.key, value: s.value, updated_at: now, updated_by: 'SYSTEM' };
    });
    appendRowObjectsBatch_(SHEETS.SETTINGS, defaultSettings);
  }

  // 4. Seed Departments
  let deptIds = {};
  if (readSheetObjects_(SHEETS.DEPARTMENTS, false).length === 0) {
    const depts = [
      { id: 'DEP-001', nama_departemen: 'General Affairs (GA)' },
      { id: 'DEP-002', nama_departemen: 'Human Resources (HRD)' },
      { id: 'DEP-003', nama_departemen: 'Finance & Accounting' },
      { id: 'DEP-004', nama_departemen: 'Information Technology (IT)' },
      { id: 'DEP-005', nama_departemen: 'Produksi & Assembly' },
      { id: 'DEP-006', nama_departemen: 'Quality Control (QC)' },
      { id: 'DEP-007', nama_departemen: 'HSE / K3' }
    ].map(function(d) {
      deptIds[d.nama_departemen] = d.id;
      return Object.assign(d, { status: 'Aktif', created_at: now, updated_at: now, created_by: 'SYSTEM' });
    });
    appendRowObjectsBatch_(SHEETS.DEPARTMENTS, depts);
  }

  // 5. Seed Units
  if (readSheetObjects_(SHEETS.UNITS, false).length === 0) {
    const units = [
      'Pcs', 'Box', 'Rim', 'Pak', 'Lusin', 'Unit', 'Set', 'Pasang', 'Botol', 'Roll', 'Jerigen', 'Karton'
    ].map(function(nama, idx) {
      return {
        id: 'SAT-' + String(idx + 1).padStart(3, '0'),
        nama_satuan: nama,
        status: 'Aktif',
        created_at: now,
        updated_at: now,
        created_by: 'SYSTEM'
      };
    });
    appendRowObjectsBatch_(SHEETS.UNITS, units);
  }

  // 6. Seed Locations
  if (readSheetObjects_(SHEETS.LOCATIONS, false).length === 0) {
    const locs = [
      { id: 'LOK-001', nama_lokasi: 'Gudang Utama - Rak A1', keterangan: 'Area khusus ATK & Kertas' },
      { id: 'LOK-002', nama_lokasi: 'Gudang Utama - Rak A2', keterangan: 'Area Perlengkapan Kantor & Filing' },
      { id: 'LOK-003', nama_lokasi: 'Gudang Safety - Rak B1', keterangan: 'Area APD (Helm, Rompi, Sepatu, Sarung Tangan)' },
      { id: 'LOK-004', nama_lokasi: 'Gudang Kebersihan - Rak C1', keterangan: 'Area Chemical, Tisu & Alat Kebersihan' },
      { id: 'LOK-005', nama_lokasi: 'Lemari Terkunci - Rak D1', keterangan: 'Area Elektronik, Kabel & Aksesoris IT' },
      { id: 'LOK-006', nama_lokasi: 'Gudang Umum - Rak E1', keterangan: 'Area Pantry & Barang Lain-lain' }
    ].map(function(l) {
      return Object.assign(l, { status: 'Aktif', created_at: now, updated_at: now, created_by: 'SYSTEM' });
    });
    appendRowObjectsBatch_(SHEETS.LOCATIONS, locs);
  }

  // 7. Seed Suppliers
  if (readSheetObjects_(SHEETS.SUPPLIERS, false).length === 0) {
    const suppliers = [
      { id: 'SUP-001', nama_supplier: 'PT. Sinar Alat Tulis Nusantara', kontak: 'Budi Santoso', telepon: '021-88901122', alamat: 'Jl. Raya Bekasi Km 21, Jakarta Timur', keterangan: 'Supplier utama ATK & kertas' },
      { id: 'SUP-002', nama_supplier: 'CV. Mandiri Safety Indonesia', kontak: 'Hendra Wijaya', telepon: '021-89112233', alamat: 'Kawasan Industri Jababeka, Cikarang', keterangan: 'Supplier perlengkapan APD & K3' },
      { id: 'SUP-003', nama_supplier: 'PT. Bersih Prima Jaya', kontak: 'Siti Rahmawati', telepon: '021-88445566', alamat: 'Jl. Industri Selatan, Bekasi', keterangan: 'Supplier kebersihan & sanitasi' },
      { id: 'SUP-004', nama_supplier: 'PT. Tekno Solusi Kantor', kontak: 'Andi Pratama', telepon: '021-62309988', alamat: 'Mangga Dua Mall Lt. 3, Jakarta Pusat', keterangan: 'Supplier elektronik & aksesoris' }
    ].map(function(s) {
      return Object.assign(s, { status: 'Aktif', created_at: now, updated_at: now, created_by: 'SYSTEM' });
    });
    appendRowObjectsBatch_(SHEETS.SUPPLIERS, suppliers);
  }

  // 8. Seed Categories (5 Kategori Awal)
  if (readSheetObjects_(SHEETS.CATEGORIES, false).length === 0) {
    const categories = [
      { id: 'CAT-001', nama_kategori: 'Alat Tulis Kantor (ATK)', kode_kategori: 'ATK', deskripsi: 'Kertas, pulpen, map, tinta, stapler, dan kebutuhan administrasi', ikon: 'PenTool', warna: '#2563EB' },
      { id: 'CAT-002', nama_kategori: 'Alat Pelindung Diri (APD)', kode_kategori: 'APD', deskripsi: 'Helm proyek, sarung tangan, masker, kacamata safety, rompi', ikon: 'HardHat', warna: '#D97706' },
      { id: 'CAT-003', nama_kategori: 'Kebersihan & Sanitasi', kode_kategori: 'KBR', deskripsi: 'Tisu, sabun, cairan pembersih, kantong sampah, sapu & pel', ikon: 'Sparkles', warna: '#059669' },
      { id: 'CAT-004', nama_kategori: 'Elektronik & Kelistrikan', kode_kategori: 'ELK', deskripsi: 'Baterai, kabel roll, stop kontak, lampu LED, mouse & keyboard', ikon: 'Cpu', warna: '#7C3AED' },
      { id: 'CAT-005', nama_kategori: 'Pantry & Lain-lain', kode_kategori: 'LNL', deskripsi: 'Gelas kertas, kopi/teh kantor, lakban, tali rafia, kebutuhan umum', ikon: 'Package', warna: '#475569' }
    ].map(function(c) {
      return Object.assign(c, { status: 'Aktif', created_at: now, updated_at: now, created_by: 'SYSTEM' });
    });
    appendRowObjectsBatch_(SHEETS.CATEGORIES, categories);
  }

  // 9. Seed Default Users (1 akun per role; Super Admin WAJIB ganti password saat login pertama)
  if (readSheetObjects_(SHEETS.USERS, false).length === 0) {
    const superSalt = generateSalt_();
    const adminSalt = generateSalt_();
    const pemohonSalt = generateSalt_();

    const users = [
      {
        id: 'USR-001',
        nama_lengkap: 'Super Admin GA',
        username: 'superadmin',
        email: 'superadmin@perusahaan.co.id',
        password_hash: hashPassword_('AdminGA#2026!', superSalt),
        salt: superSalt,
        role: 'SUPER_ADMIN',
        departemen_id: 'DEP-001',
        no_hp: '081200000001',
        foto_url: '',
        status: 'Aktif',
        must_change_password: true,
        failed_login: 0,
        locked_until: '',
        last_login: '',
        created_at: now,
        updated_at: now
      },
      {
        id: 'USR-002',
        nama_lengkap: 'Rina Kusuma (Admin GA)',
        username: 'adminga',
        email: 'adminga@perusahaan.co.id',
        password_hash: hashPassword_('AdminGA123!', adminSalt),
        salt: adminSalt,
        role: 'ADMIN_GA',
        departemen_id: 'DEP-001',
        no_hp: '081200000002',
        foto_url: '',
        status: 'Aktif',
        must_change_password: false,
        failed_login: 0,
        locked_until: '',
        last_login: '',
        created_at: now,
        updated_at: now
      },
      {
        id: 'USR-003',
        nama_lengkap: 'Dimas Prasetyo (Pemohon)',
        username: 'pemohon',
        email: 'dimas.prasetyo@perusahaan.co.id',
        password_hash: hashPassword_('Pemohon123!', pemohonSalt),
        salt: pemohonSalt,
        role: 'PEMOHON',
        departemen_id: 'DEP-005',
        no_hp: '081200000003',
        foto_url: '',
        status: 'Aktif',
        must_change_password: false,
        failed_login: 0,
        locked_until: '',
        last_login: '',
        created_at: now,
        updated_at: now
      }
    ];
    appendRowObjectsBatch_(SHEETS.USERS, users);
  }

  // 10. Seed 20 Barang Contoh Realistis
  if (readSheetObjects_(SHEETS.ITEMS, false).length === 0) {
    const sampleItems = [
      // ATK (5 barang)
      ['ATK-0001', 'Kertas HVS A4 80gsm Sinar Dunia', 'CAT-001', 'SAT-003', 'LOK-001', 'Kertas fotokopi & print ukuran A4', '80gsm, 500 lembar/rim, putih cerah', 45, 15, 58000],
      ['ATK-0002', 'Kertas HVS F4 75gsm PaperOne', 'CAT-001', 'SAT-003', 'LOK-001', 'Kertas ukuran Folio/F4 untuk dokumen', '75gsm, 500 lembar/rim', 12, 15, 62000],
      ['ATK-0003', 'Pulpen Gel Hitam Joyko GP-265', 'CAT-001', 'SAT-002', 'LOK-001', 'Pulpen tinta gel warna hitam 0.5mm', 'Isi 12 pcs per box', 24, 8, 28000],
      ['ATK-0004', 'Spidol Whiteboard Snowman Hitam', 'CAT-001', 'SAT-002', 'LOK-001', 'Spidol papan tulis dapat dihapus', 'BG-12, isi 12 pcs per box', 5, 6, 85000],
      ['ATK-0005', 'Ordner Bantex Folio 7cm Biru', 'CAT-001', 'SAT-001', 'LOK-002', 'Map arsip tebal punggung 7cm', 'Ukuran Folio, warna biru tua', 30, 10, 34000],
      // APD (4 barang)
      ['APD-0001', 'Helm Safety MSA V-Gard Putih', 'CAT-002', 'SAT-001', 'LOK-003', 'Helm pelindung kepala standar ANSI', 'HDPE dengan suspensi Fas-Trac', 18, 10, 165000],
      ['APD-0002', 'Sarung Tangan Kerja Katun Bintik', 'CAT-002', 'SAT-008', 'LOK-003', 'Sarung tangan anti slip area produksi', 'Benang 8 rajut + dot PVC', 80, 30, 6500],
      ['APD-0003', 'Kacamata Safety Clear Anti Fog', 'CAT-002', 'SAT-001', 'LOK-003', 'Pelindung mata bening anti embun', 'Lensa Polycarbonate UV400', 4, 10, 35000],
      ['APD-0004', 'Rompi Safety Reflektif Hijau Neon', 'CAT-002', 'SAT-001', 'LOK-003', 'Rompi visibilitas tinggi dengan scotlight', 'Polyester jaring + 4 garis reflektif', 22, 8, 45000],
      // Kebersihan (4 barang)
      ['KBR-0001', 'Tisu Wajah Paseo 250 Sheet', 'CAT-003', 'SAT-004', 'LOK-004', 'Tisu facial 2 ply lembut untuk ruang rapat', '250 sheets, 2 ply', 36, 15, 16500],
      ['KBR-0002', 'Sabun Cuci Tangan Antiseptik 4L', 'CAT-003', 'SAT-011', 'LOK-004', 'Refill hand soap untuk dispenser toilet', 'Jerigen 4 liter, aroma lemon', 3, 5, 78000],
      ['KBR-0003', 'Kantong Sampah Hitam 90x120cm', 'CAT-003', 'SAT-004', 'LOK-004', 'Plastik sampah ukuran besar tebal', 'Isi 10 lembar/pak, tebal 50 micron', 28, 10, 24000],
      ['KBR-0004', 'Cairan Pembersih Lantai Sereh 4L', 'CAT-003', 'SAT-011', 'LOK-004', 'Pembersih lantai antibakteri', 'Jerigen 4 liter', 0, 4, 65000],
      // Elektronik (4 barang)
      ['ELK-0001', 'Baterai Alkaline AA (Isi 4)', 'CAT-004', 'SAT-004', 'LOK-005', 'Baterai remote AC, mouse wireless, jam', '1.5V Alkaline, isi 4 pcs/pak', 32, 12, 22000],
      ['ELK-0002', 'Stop Kontak Uticon 4 Lubang + Kabel 3m', 'CAT-004', 'SAT-006', 'LOK-005', 'Terminal listrik standar SNI dengan saklar', '4 soket kuningan, kabel 3x0.75mm', 9, 5, 95000],
      ['ELK-0003', 'Lampu LED Philips 12W Putih', 'CAT-004', 'SAT-001', 'LOK-005', 'Bohlam LED Cool Daylight E27', '12 Watt, 6500K, 1360 lumen', 25, 10, 48000],
      ['ELK-0004', 'Mouse Wireless Logitech M185', 'CAT-004', 'SAT-006', 'LOK-005', 'Mouse nirkabel USB nano receiver', '2.4GHz, include 1 baterai AA', 4, 5, 175000],
      // Lain-lain (3 barang)
      ['LNL-0001', 'Lakban Bening Daimaru 48mm x 90y', 'CAT-005', 'SAT-010', 'LOK-006', 'Solasi packing bening daya rekat kuat', 'Lebar 2 inch, panjang 90 yard', 40, 15, 14500],
      ['LNL-0002', 'Gelas Kertas (Paper Cup) 8oz Isi 50', 'CAT-005', 'SAT-004', 'LOK-006', 'Gelas sekali pakai pantry & tamu', '8oz tahan panas, isi 50 pcs/pak', 18, 10, 21000],
      ['LNL-0003', 'Tali Rafia Gulungan Besar 1Kg', 'CAT-005', 'SAT-010', 'LOK-006', 'Tali pengikat dus dan logistik gudang', 'Berat 1 Kg, warna campur', 14, 5, 29000]
    ].map(function(row, idx) {
      return {
        id: 'ITM-' + String(idx + 1).padStart(4, '0'),
        kode_barang: row[0],
        nama_barang: row[1],
        kategori_id: row[2],
        satuan_id: row[3],
        lokasi_id: row[4],
        deskripsi: row[5],
        spesifikasi: row[6],
        stok_saat_ini: row[7],
        stok_minimum: row[8],
        harga_satuan: row[9],
        foto_file_id: '',
        foto_url: '',
        status: 'Aktif',
        created_at: now,
        updated_at: now,
        created_by: 'SYSTEM'
      };
    });
    appendRowObjectsBatch_(SHEETS.ITEMS, sampleItems);
  }

  // 11. Seed 1 transaksi contoh StockIn & 1 Request contoh agar Dashboard langsung hidup
  if (readSheetObjects_(SHEETS.STOCK_IN, false).length === 0) {
    const today = todayDateStr_();
    appendRowObjectsBatch_(SHEETS.STOCK_IN, [
      {
        id: generateId_('SIN'),
        no_transaksi: 'IN-' + todayCompactStr_() + '-001',
        tanggal: today,
        item_id: 'ITM-0001',
        qty: 20,
        supplier_id: 'SUP-001',
        no_dokumen: 'PO-GA-2026-001',
        harga_satuan: 58000,
        keterangan: 'Stok awal bulanan kertas HVS A4',
        bukti_file_id: '',
        bukti_url: '',
        created_by: 'USR-002',
        created_at: now
      },
      {
        id: generateId_('SIN'),
        no_transaksi: 'IN-' + todayCompactStr_() + '-002',
        tanggal: today,
        item_id: 'ITM-0007',
        qty: 50,
        supplier_id: 'SUP-002',
        no_dokumen: 'PO-GA-2026-002',
        harga_satuan: 6500,
        keterangan: 'Restock sarung tangan produksi',
        bukti_file_id: '',
        bukti_url: '',
        created_by: 'USR-002',
        created_at: now
      }
    ]);
  }

  if (readSheetObjects_(SHEETS.REQUESTS, false).length === 0) {
    const reqId = 'REQ-SEED-001';
    const today = todayDateStr_();
    appendRowObject_(SHEETS.REQUESTS, {
      id: reqId,
      no_request: 'REQ-' + todayCompactStr_() + '-001',
      tanggal: today,
      pemohon_id: 'USR-003',
      departemen_id: 'DEP-005',
      keperluan: 'Kebutuhan ATK & sarung tangan shift pagi lini assembly',
      status: 'Menunggu',
      catatan_admin: '',
      diproses_oleh: '',
      tanggal_proses: '',
      tanggal_serah: '',
      bukti_serah_url: '',
      created_at: now,
      updated_at: now
    });
    appendRowObjectsBatch_(SHEETS.REQUEST_ITEMS, [
      { id: generateId_('RQI'), request_id: reqId, item_id: 'ITM-0001', qty_diminta: 3, qty_disetujui: 0, catatan: 'Untuk laporan harian produksi' },
      { id: generateId_('RQI'), request_id: reqId, item_id: 'ITM-0007', qty_diminta: 10, qty_disetujui: 0, catatan: 'Operator baru' }
    ]);
  }

  // Bersihkan seluruh cache agar pembacaan perdana selalu segar
  invalidateCache_(Object.keys(SHEET_HEADERS));

  Logger.log('=== SETUP DATABASE INVENTORY GA SELESAI ===');
  Logger.log('Spreadsheet ID: ' + ss.getId());
  Logger.log('Folder Root Drive ID: ' + folderIds.root);
  Logger.log('Akun Super Admin: superadmin / AdminGA#2026! (WAJIB ganti password saat login pertama)');
  Logger.log('Akun Admin GA   : adminga / AdminGA123!');
  Logger.log('Akun Pemohon    : pemohon / Pemohon123!');
  return {
    spreadsheetId: ss.getId(),
    folderIds: folderIds
  };
}
