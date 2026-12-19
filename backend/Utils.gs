/**
 * ============================================================================
 * Utils.gs — Utilitas Inti, Spreadsheet Batch I/O, Cache, Lock, Audit & Helper
 * Sistem Inventory Gudang GA (General Affairs)
 * ============================================================================
 */

const TIMEZONE = 'Asia/Jakarta';
const CACHE_TTL_MASTER = 300; // 5 menit untuk data master

/**
 * Definisi nama sheet dan urutan kolom yang menjadi kontrak database.
 */
const SHEETS = {
  USERS: 'Users',
  SESSIONS: 'Sessions',
  CATEGORIES: 'Categories',
  UNITS: 'Units',
  LOCATIONS: 'Locations',
  DEPARTMENTS: 'Departments',
  SUPPLIERS: 'Suppliers',
  ITEMS: 'Items',
  STOCK_IN: 'StockIn',
  STOCK_OUT: 'StockOut',
  REQUESTS: 'Requests',
  REQUEST_ITEMS: 'RequestItems',
  STOCK_ADJUSTMENTS: 'StockAdjustments',
  AUDIT_LOG: 'AuditLog',
  SETTINGS: 'Settings',
  NOTIFICATIONS: 'Notifications'
};

const SHEET_HEADERS = {
  Users: [
    'id', 'nama_lengkap', 'username', 'email', 'password_hash', 'salt',
    'role', 'departemen_id', 'no_hp', 'foto_url', 'status',
    'must_change_password', 'failed_login', 'locked_until', 'last_login',
    'created_at', 'updated_at'
  ],
  Sessions: ['token', 'user_id', 'role', 'expires_at', 'created_at'],
  Categories: [
    'id', 'nama_kategori', 'kode_kategori', 'deskripsi', 'ikon', 'warna',
    'status', 'created_at', 'updated_at', 'created_by'
  ],
  Units: ['id', 'nama_satuan', 'status', 'created_at', 'updated_at', 'created_by'],
  Locations: ['id', 'nama_lokasi', 'keterangan', 'status', 'created_at', 'updated_at', 'created_by'],
  Departments: ['id', 'nama_departemen', 'status', 'created_at', 'updated_at', 'created_by'],
  Suppliers: [
    'id', 'nama_supplier', 'kontak', 'telepon', 'alamat', 'keterangan',
    'status', 'created_at', 'updated_at', 'created_by'
  ],
  Items: [
    'id', 'kode_barang', 'nama_barang', 'kategori_id', 'satuan_id', 'lokasi_id',
    'deskripsi', 'spesifikasi', 'stok_saat_ini', 'stok_minimum', 'harga_satuan',
    'foto_file_id', 'foto_url', 'status', 'created_at', 'updated_at', 'created_by'
  ],
  StockIn: [
    'id', 'no_transaksi', 'tanggal', 'item_id', 'qty', 'supplier_id',
    'no_dokumen', 'harga_satuan', 'keterangan', 'bukti_file_id', 'bukti_url',
    'created_by', 'created_at'
  ],
  StockOut: [
    'id', 'no_transaksi', 'tanggal', 'item_id', 'qty', 'request_id',
    'departemen_id', 'penerima', 'keterangan', 'bukti_file_id', 'bukti_url',
    'created_by', 'created_at'
  ],
  Requests: [
    'id', 'no_request', 'tanggal', 'pemohon_id', 'departemen_id', 'keperluan',
    'status', 'catatan_admin', 'diproses_oleh', 'tanggal_proses', 'tanggal_serah',
    'bukti_serah_url', 'created_at', 'updated_at'
  ],
  RequestItems: ['id', 'request_id', 'item_id', 'qty_diminta', 'qty_disetujui', 'catatan'],
  StockAdjustments: [
    'id', 'tanggal', 'item_id', 'stok_sistem', 'stok_fisik', 'selisih',
    'alasan', 'created_by', 'created_at'
  ],
  AuditLog: [
    'id', 'timestamp', 'user_id', 'nama', 'aksi', 'tabel',
    'record_id', 'data_lama', 'data_baru'
  ],
  Settings: ['key', 'value', 'updated_at', 'updated_by'],
  Notifications: ['id', 'user_id', 'judul', 'pesan', 'is_read', 'created_at']
};

/**
 * Mengambil Spreadsheet aktif (bound script) atau lewat Script Property SPREADSHEET_ID.
 */
function getSpreadsheet_() {
  const propId = PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID');
  if (propId) {
    return SpreadsheetApp.openById(propId);
  }
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (!active) {
    throw createAppError_('Spreadsheet tidak ditemukan. Jalankan setupDatabase() terlebih dahulu.', 'DB_NOT_FOUND');
  }
  return active;
}

/**
 * Mengambil sheet berdasarkan nama; lempar error jika belum di-setup.
 */
function getSheet_(sheetName) {
  const ss = getSpreadsheet_();
  const sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    throw createAppError_('Sheet "' + sheetName + '" tidak ditemukan. Jalankan setupDatabase().', 'SHEET_NOT_FOUND');
  }
  return sheet;
}

/**
 * Membuat objek Error terstruktur untuk ditangkap oleh Router.
 */
function createAppError_(message, code) {
  const err = new Error(message);
  err.appCode = code || 'BAD_REQUEST';
  return err;
}

/**
 * Format response JSON seragam sesuai kontrak API.
 */
function jsonResponse_(success, data, message, code) {
  const payload = {
    success: Boolean(success),
    data: data === undefined ? null : data,
    message: message || (success ? 'Berhasil' : 'Terjadi kesalahan'),
    code: code || (success ? 'OK' : 'ERROR')
  };
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

/**
 * Waktu sekarang dalam format ISO dengan zona waktu Asia/Jakarta.
 */
function nowIso_() {
  return Utilities.formatDate(new Date(), TIMEZONE, "yyyy-MM-dd'T'HH:mm:ss'+07:00'");
}

/**
 * Tanggal hari ini format yyyy-MM-dd (Asia/Jakarta).
 */
function todayDateStr_() {
  return Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM-dd');
}

/**
 * Tanggal hari ini format yyyyMMdd untuk nomor transaksi.
 */
function todayCompactStr_() {
  return Utilities.formatDate(new Date(), TIMEZONE, 'yyyyMMdd');
}

/**
 * Generator UUID v4 singkat menggunakan Utilities.getUuid().
 */
function generateId_(prefix) {
  const raw = Utilities.getUuid().replace(/-/g, '').substring(0, 12).toUpperCase();
  return prefix ? (prefix + '-' + raw) : Utilities.getUuid();
}

/**
 * Sanitasi teks input agar aman dari formula injection spreadsheet (=, +, -, @) dan whitespace berlebih.
 */
function sanitizeString_(val, maxLen) {
  if (val === null || val === undefined) return '';
  let str = String(val).trim();
  if (maxLen && str.length > maxLen) {
    str = str.substring(0, maxLen);
  }
  return str;
}

/**
 * Mencegah CSV/Spreadsheet formula injection saat menyimpan teks bebas ke cell.
 */
function escapeSheetValue_(val) {
  if (typeof val === 'string' && /^[=+\-@]/.test(val)) {
    return "'" + val;
  }
  return val;
}

/**
 * Konversi nilai ke angka aman.
 */
function toNumber_(val, fallback) {
  const n = Number(val);
  return isNaN(n) ? (fallback !== undefined ? fallback : 0) : n;
}

/**
 * Konversi nilai boolean dari cell Spreadsheet (bisa berupa boolean atau string "TRUE"/"true").
 */
function toBool_(val) {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') return val.toLowerCase() === 'true';
  return Boolean(val);
}

/**
 * Membaca seluruh isi sheet menjadi array of objects menggunakan 1 kali batch read.
 * Menyertakan properti _rowIndex (nomor baris 1-based di Google Sheets) untuk update cepat.
 */
function readSheetObjects_(sheetName, useCache) {
  const cacheKey = 'SHEET_' + sheetName;
  if (useCache) {
    const cached = CacheService.getScriptCache().get(cacheKey);
    if (cached) {
      try {
        return JSON.parse(cached);
      } catch (e) {
        // Abaikan cache rusak
      }
    }
  }

  const sheet = getSheet_(sheetName);
  const lastRow = sheet.getLastRow();
  const lastCol = sheet.getLastColumn();
  if (lastRow < 2 || lastCol < 1) {
    return [];
  }

  const values = sheet.getRange(1, 1, lastRow, lastCol).getValues();
  const headers = values[0].map(function(h) { return String(h).trim(); });
  const rows = [];

  for (let i = 1; i < values.length; i++) {
    const rowArr = values[i];
    // Lewati baris kosong total
    const hasData = rowArr.some(function(cell) { return cell !== '' && cell !== null && cell !== undefined; });
    if (!hasData) continue;

    const obj = { _rowIndex: i + 1 };
    for (let c = 0; c < headers.length; c++) {
      let cellVal = rowArr[c];
      if (cellVal instanceof Date) {
        // Konversi Date object Google Sheets ke string yyyy-MM-dd atau ISO
        const hh = cellVal.getHours();
        const mm = cellVal.getMinutes();
        const ss = cellVal.getSeconds();
        if (hh === 0 && mm === 0 && ss === 0) {
          cellVal = Utilities.formatDate(cellVal, TIMEZONE, 'yyyy-MM-dd');
        } else {
          cellVal = Utilities.formatDate(cellVal, TIMEZONE, "yyyy-MM-dd'T'HH:mm:ss'+07:00'");
        }
      }
      obj[headers[c]] = cellVal;
    }
    rows.push(obj);
  }

  if (useCache) {
    try {
      const serialized = JSON.stringify(rows);
      if (serialized.length < 95000) {
        CacheService.getScriptCache().put(cacheKey, serialized, CACHE_TTL_MASTER);
      }
    } catch (e) {
      // Cache melebihi 100KB, lewati saja
    }
  }

  return rows;
}

/**
 * Menghapus cache untuk satu atau beberapa sheet setelah terjadi perubahan data.
 */
function invalidateCache_(sheetNames) {
  const names = Array.isArray(sheetNames) ? sheetNames : [sheetNames];
  const keys = names.map(function(n) { return 'SHEET_' + n; });
  CacheService.getScriptCache().removeAll(keys);
}

/**
 * Menambahkan satu baris objek baru ke sheet berdasarkan urutan SHEET_HEADERS.
 */
function appendRowObject_(sheetName, obj) {
  const sheet = getSheet_(sheetName);
  const headers = SHEET_HEADERS[sheetName];
  const row = headers.map(function(h) {
    const v = obj[h] !== undefined ? obj[h] : '';
    return escapeSheetValue_(v);
  });
  sheet.appendRow(row);
  invalidateCache_(sheetName);
  return obj;
}

/**
 * Menambahkan banyak baris sekaligus (batch write dengan setValues) untuk performa tinggi.
 */
function appendRowObjectsBatch_(sheetName, objList) {
  if (!objList || objList.length === 0) return;
  const sheet = getSheet_(sheetName);
  const headers = SHEET_HEADERS[sheetName];
  const matrix = objList.map(function(obj) {
    return headers.map(function(h) {
      const v = obj[h] !== undefined ? obj[h] : '';
      return escapeSheetValue_(v);
    });
  });
  const startRow = sheet.getLastRow() + 1;
  sheet.getRange(startRow, 1, matrix.length, headers.length).setValues(matrix);
  invalidateCache_(sheetName);
}

/**
 * Memperbarui satu baris berdasarkan _rowIndex dengan 1 kali setValues.
 */
function updateRowObject_(sheetName, rowIndex, obj) {
  const sheet = getSheet_(sheetName);
  const headers = SHEET_HEADERS[sheetName];
  const row = headers.map(function(h) {
    const v = obj[h] !== undefined ? obj[h] : '';
    return escapeSheetValue_(v);
  });
  sheet.getRange(rowIndex, 1, 1, headers.length).setValues([row]);
  invalidateCache_(sheetName);
  return obj;
}

/**
 * Menghapus baris fisik (khusus untuk tabel non-master seperti Sessions).
 */
function deleteRowByIndex_(sheetName, rowIndex) {
  const sheet = getSheet_(sheetName);
  sheet.deleteRow(rowIndex);
  invalidateCache_(sheetName);
}

/**
 * Menjalankan fungsi di dalam LockService agar transaksi stok bebas race condition.
 */
function withScriptLock_(fn) {
  const lock = LockService.getScriptLock();
  const acquired = lock.tryLock(25000); // tunggu hingga 25 detik
  if (!acquired) {
    throw createAppError_('Sistem sedang sibuk memproses transaksi lain. Silakan coba beberapa detik lagi.', 'LOCK_TIMEOUT');
  }
  try {
    return fn();
  } finally {
    lock.releaseLock();
  }
}

/**
 * Mengambil seluruh Settings sebagai objek key -> value (dengan cache).
 */
function getSettingsMap_() {
  const rows = readSheetObjects_(SHEETS.SETTINGS, true);
  const map = {};
  rows.forEach(function(r) {
    map[String(r.key)] = r.value;
  });
  return map;
}

/**
 * Mencatat aktivitas ke sheet AuditLog.
 */
function writeAuditLog_(user, aksi, tabel, recordId, dataLama, dataBaru) {
  try {
    const sanitizeForLog = function(obj) {
      if (!obj) return '';
      const clone = JSON.parse(JSON.stringify(obj));
      delete clone._rowIndex;
      delete clone.password_hash;
      delete clone.salt;
      return JSON.stringify(clone).substring(0, 4000);
    };
    appendRowObject_(SHEETS.AUDIT_LOG, {
      id: generateId_('AUD'),
      timestamp: nowIso_(),
      user_id: user ? user.id : 'SYSTEM',
      nama: user ? user.nama_lengkap : 'SYSTEM',
      aksi: aksi,
      tabel: tabel,
      record_id: String(recordId || ''),
      data_lama: sanitizeForLog(dataLama),
      data_baru: sanitizeForLog(dataBaru)
    });
  } catch (e) {
    // Jangan gagalkan transaksi utama bila audit log gagal
    console.error('Gagal menulis AuditLog:', e);
  }
}

/**
 * Membuat notifikasi in-app untuk satu user atau semua user dengan role tertentu.
 */
function createNotification_(userId, judul, pesan) {
  try {
    appendRowObject_(SHEETS.NOTIFICATIONS, {
      id: generateId_('NTF'),
      user_id: userId,
      judul: sanitizeString_(judul, 150),
      pesan: sanitizeString_(pesan, 500),
      is_read: false,
      created_at: nowIso_()
    });
  } catch (e) {
    console.error('Gagal membuat notifikasi:', e);
  }
}

/**
 * Mengirim notifikasi ke semua user aktif pada daftar role tertentu (misal SUPER_ADMIN & ADMIN_GA).
 */
function notifyRoles_(roles, judul, pesan) {
  try {
    const users = readSheetObjects_(SHEETS.USERS, false);
    const batch = [];
    const now = nowIso_();
    users.forEach(function(u) {
      if (u.status === 'Aktif' && roles.indexOf(u.role) !== -1) {
        batch.push({
          id: generateId_('NTF'),
          user_id: u.id,
          judul: sanitizeString_(judul, 150),
          pesan: sanitizeString_(pesan, 500),
          is_read: false,
          created_at: now
        });
      }
    });
    if (batch.length > 0) {
      appendRowObjectsBatch_(SHEETS.NOTIFICATIONS, batch);
    }
  } catch (e) {
    console.error('Gagal notifyRoles_:', e);
  }
}

/**
 * Mengirim email opsional melalui MailApp apabila fitur email aktif di Settings.
 */
function sendOptionalEmail_(toEmail, subject, htmlBody) {
  try {
    const settings = getSettingsMap_();
    if (!toBool_(settings.enable_email_notification)) return;
    if (!toEmail || String(toEmail).indexOf('@') === -1) return;
    MailApp.sendEmail({
      to: String(toEmail),
      subject: '[' + (settings.nama_perusahaan || 'Inventory GA') + '] ' + subject,
      htmlBody: htmlBody
    });
  } catch (e) {
    console.error('Gagal kirim email:', e);
  }
}

/**
 * Membuat nomor transaksi berurutan harian: PREFIX-YYYYMMDD-001.
 */
function generateDailyNumber_(sheetName, fieldName, prefix) {
  const datePart = todayCompactStr_();
  const fullPrefix = prefix + '-' + datePart + '-';
  const rows = readSheetObjects_(sheetName, false);
  let maxSeq = 0;
  rows.forEach(function(r) {
    const val = String(r[fieldName] || '');
    if (val.indexOf(fullPrefix) === 0) {
      const seq = parseInt(val.substring(fullPrefix.length), 10);
      if (!isNaN(seq) && seq > maxSeq) maxSeq = seq;
    }
  });
  const nextSeq = String(maxSeq + 1).padStart(3, '0');
  return fullPrefix + nextSeq;
}

/**
 * Menghapus properti internal _rowIndex sebelum mengirim objek ke frontend.
 */
function cleanRow_(obj) {
  if (!obj) return null;
  const copy = Object.assign({}, obj);
  delete copy._rowIndex;
  return copy;
}
