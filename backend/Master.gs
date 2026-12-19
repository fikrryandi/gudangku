/**
 * ============================================================================
 * Master.gs — Master Data (Kategori Dinamis, Satuan, Lokasi, Departemen, Supplier),
 * Pengaturan Aplikasi, Audit Log, dan Notifikasi
 * ============================================================================
 */

/**
 * Mengambil seluruh data master sekaligus (dengan cache) untuk inisialisasi frontend.
 * PEMOHON tidak menerima data sensitif seperti Suppliers.
 */
function handleGetBootstrapMaster_(user) {
  const categories = readSheetObjects_(SHEETS.CATEGORIES, true).map(cleanRow_);
  const units = readSheetObjects_(SHEETS.UNITS, true).map(cleanRow_);
  const locations = readSheetObjects_(SHEETS.LOCATIONS, true).map(cleanRow_);
  const departments = readSheetObjects_(SHEETS.DEPARTMENTS, true).map(cleanRow_);
  const items = readSheetObjects_(SHEETS.ITEMS, false);

  // Hitung jumlah barang aktif per kategori secara dinamis
  const countByCat = {};
  items.forEach(function(it) {
    if (it.status === 'Aktif') {
      countByCat[it.kategori_id] = (countByCat[it.kategori_id] || 0) + 1;
    }
  });
  categories.forEach(function(c) {
    c.jumlah_barang = countByCat[c.id] || 0;
  });

  const result = {
    categories: categories,
    units: units,
    locations: locations,
    departments: departments,
    suppliers: []
  };

  // Hanya SUPER_ADMIN & ADMIN_GA yang boleh melihat data supplier
  if (user.role === 'SUPER_ADMIN' || user.role === 'ADMIN_GA') {
    result.suppliers = readSheetObjects_(SHEETS.SUPPLIERS, true).map(cleanRow_);
  }

  return result;
}

/* ==================== KATEGORI DINAMIS ==================== */

function handleListCategories_(user) {
  const categories = readSheetObjects_(SHEETS.CATEGORIES, true).map(cleanRow_);
  const items = readSheetObjects_(SHEETS.ITEMS, false);
  const countMap = {};
  items.forEach(function(it) {
    if (it.status === 'Aktif') {
      countMap[it.kategori_id] = (countMap[it.kategori_id] || 0) + 1;
    }
  });
  return categories.map(function(c) {
    c.jumlah_barang = countMap[c.id] || 0;
    return c;
  });
}

function handleSaveCategory_(user, payload) {
  const nama = sanitizeString_(payload.nama_kategori, 80);
  const kode = sanitizeString_(payload.kode_kategori, 10).toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!nama || !kode) {
    throw createAppError_('Nama kategori dan kode singkat wajib diisi.', 'VALIDATION_ERROR');
  }
  if (kode.length < 2 || kode.length > 6) {
    throw createAppError_('Kode kategori harus 2-6 huruf/angka (misal: ATK, APD).', 'VALIDATION_ERROR');
  }

  return withScriptLock_(function() {
    const rows = readSheetObjects_(SHEETS.CATEGORIES, false);
    const now = nowIso_();

    if (payload.id) {
      const existing = rows.find(function(r) { return r.id === payload.id; });
      if (!existing) throw createAppError_('Kategori tidak ditemukan.', 'NOT_FOUND');

      const dup = rows.find(function(r) {
        return r.id !== existing.id && (
          String(r.kode_kategori).toUpperCase() === kode ||
          String(r.nama_kategori).toLowerCase() === nama.toLowerCase()
        );
      });
      if (dup) throw createAppError_('Nama atau kode kategori sudah digunakan.', 'DUPLICATE');

      const oldData = cleanRow_(existing);
      existing.nama_kategori = nama;
      existing.kode_kategori = kode;
      existing.deskripsi = sanitizeString_(payload.deskripsi, 300);
      existing.ikon = sanitizeString_(payload.ikon || 'Package', 40);
      existing.warna = sanitizeString_(payload.warna || '#2563EB', 20);
      existing.status = payload.status === 'Nonaktif' ? 'Nonaktif' : 'Aktif';
      existing.updated_at = now;

      updateRowObject_(SHEETS.CATEGORIES, existing._rowIndex, existing);
      writeAuditLog_(user, 'UPDATE', 'Categories', existing.id, oldData, cleanRow_(existing));
      return cleanRow_(existing);
    } else {
      const dup = rows.find(function(r) {
        return String(r.kode_kategori).toUpperCase() === kode ||
               String(r.nama_kategori).toLowerCase() === nama.toLowerCase();
      });
      if (dup) throw createAppError_('Nama atau kode kategori sudah digunakan.', 'DUPLICATE');

      const newRow = {
        id: generateId_('CAT'),
        nama_kategori: nama,
        kode_kategori: kode,
        deskripsi: sanitizeString_(payload.deskripsi, 300),
        ikon: sanitizeString_(payload.ikon || 'Package', 40),
        warna: sanitizeString_(payload.warna || '#2563EB', 20),
        status: 'Aktif',
        created_at: now,
        updated_at: now,
        created_by: user.id
      };
      appendRowObject_(SHEETS.CATEGORIES, newRow);
      writeAuditLog_(user, 'CREATE', 'Categories', newRow.id, null, newRow);
      return newRow;
    }
  });
}

function handleDeleteCategory_(user, payload) {
  const id = sanitizeString_(payload.id, 60);
  const rows = readSheetObjects_(SHEETS.CATEGORIES, false);
  const target = rows.find(function(r) { return r.id === id; });
  if (!target) throw createAppError_('Kategori tidak ditemukan.', 'NOT_FOUND');

  const items = readSheetObjects_(SHEETS.ITEMS, false);
  const used = items.some(function(it) { return it.kategori_id === id; });
  const oldData = cleanRow_(target);

  if (used) {
    // Soft delete jika sudah dipakai barang
    target.status = 'Nonaktif';
    target.updated_at = nowIso_();
    updateRowObject_(SHEETS.CATEGORIES, target._rowIndex, target);
    writeAuditLog_(user, 'SOFT_DELETE', 'Categories', id, oldData, cleanRow_(target));
    return { id: id, soft_deleted: true, message: 'Kategori dinonaktifkan karena sudah digunakan oleh data barang.' };
  } else {
    deleteRowByIndex_(SHEETS.CATEGORIES, target._rowIndex);
    writeAuditLog_(user, 'DELETE', 'Categories', id, oldData, null);
    return { id: id, soft_deleted: false, message: 'Kategori berhasil dihapus permanen.' };
  }
}

/* ==================== SATUAN (UNITS) ==================== */

function handleSaveUnit_(user, payload) {
  const nama = sanitizeString_(payload.nama_satuan, 40);
  if (!nama) throw createAppError_('Nama satuan wajib diisi.', 'VALIDATION_ERROR');

  const rows = readSheetObjects_(SHEETS.UNITS, false);
  const now = nowIso_();

  if (payload.id) {
    const target = rows.find(function(r) { return r.id === payload.id; });
    if (!target) throw createAppError_('Satuan tidak ditemukan.', 'NOT_FOUND');
    const oldData = cleanRow_(target);
    target.nama_satuan = nama;
    target.status = payload.status === 'Nonaktif' ? 'Nonaktif' : 'Aktif';
    target.updated_at = now;
    updateRowObject_(SHEETS.UNITS, target._rowIndex, target);
    writeAuditLog_(user, 'UPDATE', 'Units', target.id, oldData, cleanRow_(target));
    return cleanRow_(target);
  }

  const dup = rows.find(function(r) { return String(r.nama_satuan).toLowerCase() === nama.toLowerCase(); });
  if (dup) throw createAppError_('Nama satuan sudah ada.', 'DUPLICATE');

  const newRow = {
    id: generateId_('SAT'),
    nama_satuan: nama,
    status: 'Aktif',
    created_at: now,
    updated_at: now,
    created_by: user.id
  };
  appendRowObject_(SHEETS.UNITS, newRow);
  writeAuditLog_(user, 'CREATE', 'Units', newRow.id, null, newRow);
  return newRow;
}

function handleDeleteUnit_(user, payload) {
  const id = sanitizeString_(payload.id, 60);
  const rows = readSheetObjects_(SHEETS.UNITS, false);
  const target = rows.find(function(r) { return r.id === id; });
  if (!target) throw createAppError_('Satuan tidak ditemukan.', 'NOT_FOUND');
  const used = readSheetObjects_(SHEETS.ITEMS, false).some(function(it) { return it.satuan_id === id; });
  const oldData = cleanRow_(target);

  if (used) {
    target.status = 'Nonaktif';
    target.updated_at = nowIso_();
    updateRowObject_(SHEETS.UNITS, target._rowIndex, target);
    writeAuditLog_(user, 'SOFT_DELETE', 'Units', id, oldData, cleanRow_(target));
    return { id: id, soft_deleted: true };
  }
  deleteRowByIndex_(SHEETS.UNITS, target._rowIndex);
  writeAuditLog_(user, 'DELETE', 'Units', id, oldData, null);
  return { id: id, soft_deleted: false };
}

/* ==================== LOKASI / RAK ==================== */

function handleSaveLocation_(user, payload) {
  const nama = sanitizeString_(payload.nama_lokasi, 80);
  if (!nama) throw createAppError_('Nama lokasi/rak wajib diisi.', 'VALIDATION_ERROR');

  const rows = readSheetObjects_(SHEETS.LOCATIONS, false);
  const now = nowIso_();

  if (payload.id) {
    const target = rows.find(function(r) { return r.id === payload.id; });
    if (!target) throw createAppError_('Lokasi tidak ditemukan.', 'NOT_FOUND');
    const oldData = cleanRow_(target);
    target.nama_lokasi = nama;
    target.keterangan = sanitizeString_(payload.keterangan, 250);
    target.status = payload.status === 'Nonaktif' ? 'Nonaktif' : 'Aktif';
    target.updated_at = now;
    updateRowObject_(SHEETS.LOCATIONS, target._rowIndex, target);
    writeAuditLog_(user, 'UPDATE', 'Locations', target.id, oldData, cleanRow_(target));
    return cleanRow_(target);
  }

  const newRow = {
    id: generateId_('LOK'),
    nama_lokasi: nama,
    keterangan: sanitizeString_(payload.keterangan, 250),
    status: 'Aktif',
    created_at: now,
    updated_at: now,
    created_by: user.id
  };
  appendRowObject_(SHEETS.LOCATIONS, newRow);
  writeAuditLog_(user, 'CREATE', 'Locations', newRow.id, null, newRow);
  return newRow;
}

function handleDeleteLocation_(user, payload) {
  const id = sanitizeString_(payload.id, 60);
  const rows = readSheetObjects_(SHEETS.LOCATIONS, false);
  const target = rows.find(function(r) { return r.id === id; });
  if (!target) throw createAppError_('Lokasi tidak ditemukan.', 'NOT_FOUND');
  const used = readSheetObjects_(SHEETS.ITEMS, false).some(function(it) { return it.lokasi_id === id; });
  const oldData = cleanRow_(target);

  if (used) {
    target.status = 'Nonaktif';
    target.updated_at = nowIso_();
    updateRowObject_(SHEETS.LOCATIONS, target._rowIndex, target);
    writeAuditLog_(user, 'SOFT_DELETE', 'Locations', id, oldData, cleanRow_(target));
    return { id: id, soft_deleted: true };
  }
  deleteRowByIndex_(SHEETS.LOCATIONS, target._rowIndex);
  writeAuditLog_(user, 'DELETE', 'Locations', id, oldData, null);
  return { id: id, soft_deleted: false };
}

/* ==================== DEPARTEMEN ==================== */

function handleSaveDepartment_(user, payload) {
  const nama = sanitizeString_(payload.nama_departemen, 80);
  if (!nama) throw createAppError_('Nama departemen wajib diisi.', 'VALIDATION_ERROR');

  const rows = readSheetObjects_(SHEETS.DEPARTMENTS, false);
  const now = nowIso_();

  if (payload.id) {
    const target = rows.find(function(r) { return r.id === payload.id; });
    if (!target) throw createAppError_('Departemen tidak ditemukan.', 'NOT_FOUND');
    const oldData = cleanRow_(target);
    target.nama_departemen = nama;
    target.status = payload.status === 'Nonaktif' ? 'Nonaktif' : 'Aktif';
    target.updated_at = now;
    updateRowObject_(SHEETS.DEPARTMENTS, target._rowIndex, target);
    writeAuditLog_(user, 'UPDATE', 'Departments', target.id, oldData, cleanRow_(target));
    return cleanRow_(target);
  }

  const newRow = {
    id: generateId_('DEP'),
    nama_departemen: nama,
    status: 'Aktif',
    created_at: now,
    updated_at: now,
    created_by: user.id
  };
  appendRowObject_(SHEETS.DEPARTMENTS, newRow);
  writeAuditLog_(user, 'CREATE', 'Departments', newRow.id, null, newRow);
  return newRow;
}

function handleDeleteDepartment_(user, payload) {
  const id = sanitizeString_(payload.id, 60);
  const rows = readSheetObjects_(SHEETS.DEPARTMENTS, false);
  const target = rows.find(function(r) { return r.id === id; });
  if (!target) throw createAppError_('Departemen tidak ditemukan.', 'NOT_FOUND');
  const usedUsers = readSheetObjects_(SHEETS.USERS, false).some(function(u) { return u.departemen_id === id; });
  const usedReq = readSheetObjects_(SHEETS.REQUESTS, false).some(function(r) { return r.departemen_id === id; });
  const oldData = cleanRow_(target);

  if (usedUsers || usedReq) {
    target.status = 'Nonaktif';
    target.updated_at = nowIso_();
    updateRowObject_(SHEETS.DEPARTMENTS, target._rowIndex, target);
    writeAuditLog_(user, 'SOFT_DELETE', 'Departments', id, oldData, cleanRow_(target));
    return { id: id, soft_deleted: true };
  }
  deleteRowByIndex_(SHEETS.DEPARTMENTS, target._rowIndex);
  writeAuditLog_(user, 'DELETE', 'Departments', id, oldData, null);
  return { id: id, soft_deleted: false };
}

/* ==================== SUPPLIER ==================== */

function handleSaveSupplier_(user, payload) {
  const nama = sanitizeString_(payload.nama_supplier, 120);
  if (!nama) throw createAppError_('Nama supplier wajib diisi.', 'VALIDATION_ERROR');

  const rows = readSheetObjects_(SHEETS.SUPPLIERS, false);
  const now = nowIso_();

  if (payload.id) {
    const target = rows.find(function(r) { return r.id === payload.id; });
    if (!target) throw createAppError_('Supplier tidak ditemukan.', 'NOT_FOUND');
    const oldData = cleanRow_(target);
    target.nama_supplier = nama;
    target.kontak = sanitizeString_(payload.kontak, 80);
    target.telepon = sanitizeString_(payload.telepon, 40);
    target.alamat = sanitizeString_(payload.alamat, 300);
    target.keterangan = sanitizeString_(payload.keterangan, 250);
    target.status = payload.status === 'Nonaktif' ? 'Nonaktif' : 'Aktif';
    target.updated_at = now;
    updateRowObject_(SHEETS.SUPPLIERS, target._rowIndex, target);
    writeAuditLog_(user, 'UPDATE', 'Suppliers', target.id, oldData, cleanRow_(target));
    return cleanRow_(target);
  }

  const newRow = {
    id: generateId_('SUP'),
    nama_supplier: nama,
    kontak: sanitizeString_(payload.kontak, 80),
    telepon: sanitizeString_(payload.telepon, 40),
    alamat: sanitizeString_(payload.alamat, 300),
    keterangan: sanitizeString_(payload.keterangan, 250),
    status: 'Aktif',
    created_at: now,
    updated_at: now,
    created_by: user.id
  };
  appendRowObject_(SHEETS.SUPPLIERS, newRow);
  writeAuditLog_(user, 'CREATE', 'Suppliers', newRow.id, null, newRow);
  return newRow;
}

function handleDeleteSupplier_(user, payload) {
  const id = sanitizeString_(payload.id, 60);
  const rows = readSheetObjects_(SHEETS.SUPPLIERS, false);
  const target = rows.find(function(r) { return r.id === id; });
  if (!target) throw createAppError_('Supplier tidak ditemukan.', 'NOT_FOUND');
  const used = readSheetObjects_(SHEETS.STOCK_IN, false).some(function(s) { return s.supplier_id === id; });
  const oldData = cleanRow_(target);

  if (used) {
    target.status = 'Nonaktif';
    target.updated_at = nowIso_();
    updateRowObject_(SHEETS.SUPPLIERS, target._rowIndex, target);
    writeAuditLog_(user, 'SOFT_DELETE', 'Suppliers', id, oldData, cleanRow_(target));
    return { id: id, soft_deleted: true };
  }
  deleteRowByIndex_(SHEETS.SUPPLIERS, target._rowIndex);
  writeAuditLog_(user, 'DELETE', 'Suppliers', id, oldData, null);
  return { id: id, soft_deleted: false };
}

/* ==================== PENGATURAN SISTEM (SUPER_ADMIN) ==================== */

function handleGetSettings_(user) {
  return getSettingsMap_();
}

function handleUpdateSettings_(user, payload) {
  const editableKeys = [
    'nama_perusahaan', 'default_stok_minimum', 'prefix_stock_in',
    'prefix_stock_out', 'prefix_request', 'session_hours',
    'default_theme', 'enable_email_notification'
  ];

  return withScriptLock_(function() {
    const rows = readSheetObjects_(SHEETS.SETTINGS, false);
    const oldMap = getSettingsMap_();
    const now = nowIso_();

    const upsertSetting = function(key, val) {
      const existing = rows.find(function(r) { return r.key === key; });
      if (existing) {
        existing.value = String(val);
        existing.updated_at = now;
        existing.updated_by = user.id;
        updateRowObject_(SHEETS.SETTINGS, existing._rowIndex, existing);
      } else {
        appendRowObject_(SHEETS.SETTINGS, {
          key: key,
          value: String(val),
          updated_at: now,
          updated_by: user.id
        });
      }
    };

    editableKeys.forEach(function(key) {
      if (payload[key] !== undefined && payload[key] !== null) {
        let val = sanitizeString_(payload[key], 150);
        if (key.indexOf('prefix_') === 0) {
          val = val.toUpperCase().replace(/[^A-Z0-9]/g, '') || 'TRX';
        }
        upsertSetting(key, val);
      }
    });

    // Upload logo perusahaan ke Google Drive jika ada
    if (payload.logo_base64) {
      const uploaded = uploadImageToDrive_(
        payload.logo_base64,
        payload.logo_mime || 'image/png',
        'Logo',
        'LOGO_PERUSAHAAN',
        oldMap.logo_file_id || ''
      );
      upsertSetting('logo_url', uploaded.url);
      upsertSetting('logo_file_id', uploaded.file_id);
    }

    invalidateCache_(SHEETS.SETTINGS);
    const newMap = getSettingsMap_();
    writeAuditLog_(user, 'UPDATE_SETTINGS', 'Settings', 'APP', oldMap, newMap);
    return newMap;
  });
}

/* ==================== AUDIT LOG (SUPER_ADMIN) ==================== */

function handleListAuditLogs_(user, params) {
  let rows = readSheetObjects_(SHEETS.AUDIT_LOG, false).map(cleanRow_);
  const q = sanitizeString_(params.search, 100).toLowerCase();
  const filterUser = sanitizeString_(params.user_id, 60);
  const filterAksi = sanitizeString_(params.aksi, 40);
  const startDate = sanitizeString_(params.start_date, 20);
  const endDate = sanitizeString_(params.end_date, 20);

  rows = rows.filter(function(r) {
    if (filterUser && r.user_id !== filterUser) return false;
    if (filterAksi && r.aksi !== filterAksi) return false;
    const tsDate = String(r.timestamp || '').substring(0, 10);
    if (startDate && tsDate < startDate) return false;
    if (endDate && tsDate > endDate) return false;
    if (q) {
      const hay = (r.nama + ' ' + r.aksi + ' ' + r.tabel + ' ' + r.record_id + ' ' + r.data_baru).toLowerCase();
      if (hay.indexOf(q) === -1) return false;
    }
    return true;
  });

  // Urutkan terbaru di atas
  rows.sort(function(a, b) {
    return String(b.timestamp).localeCompare(String(a.timestamp));
  });

  const limit = Math.min(500, Math.max(20, toNumber_(params.limit, 200)));
  return rows.slice(0, limit);
}

/* ==================== NOTIFIKASI IN-APP ==================== */

function handleListNotifications_(user) {
  const rows = readSheetObjects_(SHEETS.NOTIFICATIONS, false)
    .filter(function(n) { return n.user_id === user.id; })
    .map(function(n) {
      const c = cleanRow_(n);
      c.is_read = toBool_(c.is_read);
      return c;
    });

  rows.sort(function(a, b) {
    return String(b.created_at).localeCompare(String(a.created_at));
  });
  return rows.slice(0, 50);
}

function handleMarkNotificationRead_(user, payload) {
  const rows = readSheetObjects_(SHEETS.NOTIFICATIONS, false);
  if (payload.mark_all) {
    rows.forEach(function(n) {
      if (n.user_id === user.id && !toBool_(n.is_read)) {
        n.is_read = true;
        updateRowObject_(SHEETS.NOTIFICATIONS, n._rowIndex, n);
      }
    });
    return { marked_all: true };
  }
  const target = rows.find(function(n) { return n.id === payload.id && n.user_id === user.id; });
  if (target) {
    target.is_read = true;
    updateRowObject_(SHEETS.NOTIFICATIONS, target._rowIndex, target);
  }
  return { id: payload.id, is_read: true };
}
