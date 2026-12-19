/**
 * ============================================================================
 * Items.gs — Manajemen Barang, Kode Otomatis per Kategori, Bulk Import & Privasi Role
 * ============================================================================
 */

/**
 * Menghasilkan kode barang otomatis berdasarkan kode kategori (misal: ATK-0001).
 */
function generateNextItemCode_(categoryId, existingItems) {
  const categories = readSheetObjects_(SHEETS.CATEGORIES, true);
  const cat = categories.find(function(c) { return c.id === categoryId; });
  if (!cat) throw createAppError_('Kategori barang tidak ditemukan.', 'NOT_FOUND');

  const prefix = String(cat.kode_kategori).toUpperCase() + '-';
  const items = existingItems || readSheetObjects_(SHEETS.ITEMS, false);
  let maxNum = 0;

  items.forEach(function(it) {
    const code = String(it.kode_barang || '').toUpperCase();
    if (code.indexOf(prefix) === 0) {
      const n = parseInt(code.substring(prefix.length), 10);
      if (!isNaN(n) && n > maxNum) maxNum = n;
    }
  });

  return prefix + String(maxNum + 1).padStart(4, '0');
}

/**
 * Melengkapi data barang dengan nama kategori, satuan, lokasi, dan status stok.
 * PEMOHON tidak diperbolehkan melihat harga_satuan.
 */
function enrichItems_(items, userRole) {
  const catMap = {};
  readSheetObjects_(SHEETS.CATEGORIES, true).forEach(function(c) { catMap[c.id] = c; });
  const unitMap = {};
  readSheetObjects_(SHEETS.UNITS, true).forEach(function(u) { unitMap[u.id] = u.nama_satuan; });
  const locMap = {};
  readSheetObjects_(SHEETS.LOCATIONS, true).forEach(function(l) { locMap[l.id] = l.nama_lokasi; });

  const hideSensitive = userRole === 'PEMOHON';

  return items.map(function(raw) {
    const it = cleanRow_(raw);
    const cat = catMap[it.kategori_id] || {};
    const stok = toNumber_(it.stok_saat_ini, 0);
    const minStok = toNumber_(it.stok_minimum, 0);

    let stockStatus = 'Aman';
    if (stok <= 0) stockStatus = 'Habis';
    else if (stok <= minStok) stockStatus = 'Menipis';

    it.stok_saat_ini = stok;
    it.stok_minimum = minStok;
    it.nama_kategori = cat.nama_kategori || '-';
    it.kode_kategori = cat.kode_kategori || '';
    it.warna_kategori = cat.warna || '#475569';
    it.ikon_kategori = cat.ikon || 'Package';
    it.nama_satuan = unitMap[it.satuan_id] || 'Pcs';
    it.nama_lokasi = locMap[it.lokasi_id] || '-';
    it.stock_status = stockStatus;

    if (hideSensitive) {
      delete it.harga_satuan;
    } else {
      it.harga_satuan = toNumber_(it.harga_satuan, 0);
    }
    return it;
  });
}

/**
 * Daftar barang dengan filter kategori, lokasi, status stok, status aktif, dan pencarian.
 */
function handleListItems_(user, params) {
  let rows = readSheetObjects_(SHEETS.ITEMS, false);

  // Pemohon hanya melihat barang berstatus Aktif
  if (user.role === 'PEMOHON') {
    rows = rows.filter(function(r) { return r.status === 'Aktif'; });
  } else if (params && params.status && params.status !== 'ALL') {
    rows = rows.filter(function(r) { return r.status === params.status; });
  }

  let enriched = enrichItems_(rows, user.role);

  if (params) {
    if (params.kategori_id) {
      enriched = enriched.filter(function(i) { return i.kategori_id === params.kategori_id; });
    }
    if (params.lokasi_id) {
      enriched = enriched.filter(function(i) { return i.lokasi_id === params.lokasi_id; });
    }
    if (params.stock_status) {
      enriched = enriched.filter(function(i) { return i.stock_status === params.stock_status; });
    }
    if (params.search) {
      const q = sanitizeString_(params.search, 100).toLowerCase();
      enriched = enriched.filter(function(i) {
        return (i.kode_barang + ' ' + i.nama_barang + ' ' + i.nama_kategori + ' ' + i.spesifikasi + ' ' + i.nama_lokasi)
          .toLowerCase().indexOf(q) !== -1;
      });
    }
  }

  enriched.sort(function(a, b) {
    return String(a.kode_barang).localeCompare(String(b.kode_barang));
  });

  return enriched;
}

/**
 * Tambah barang baru (SUPER_ADMIN / ADMIN_GA).
 */
function handleCreateItem_(user, payload) {
  const nama = sanitizeString_(payload.nama_barang, 150);
  const kategoriId = sanitizeString_(payload.kategori_id, 60);
  const satuanId = sanitizeString_(payload.satuan_id, 60);
  const lokasiId = sanitizeString_(payload.lokasi_id, 60);

  if (!nama || !kategoriId || !satuanId) {
    throw createAppError_('Nama barang, kategori, dan satuan wajib diisi.', 'VALIDATION_ERROR');
  }

  const stokAwal = toNumber_(payload.stok_saat_ini, 0);
  const settings = getSettingsMap_();
  const stokMin = payload.stok_minimum !== undefined && payload.stok_minimum !== ''
    ? toNumber_(payload.stok_minimum, 5)
    : toNumber_(settings.default_stok_minimum, 5);
  const harga = Math.max(0, toNumber_(payload.harga_satuan, 0));

  if (stokAwal < 0 || stokMin < 0) {
    throw createAppError_('Stok awal dan stok minimum tidak boleh negatif.', 'VALIDATION_ERROR');
  }

  return withScriptLock_(function() {
    const items = readSheetObjects_(SHEETS.ITEMS, false);
    let kodeBarang = sanitizeString_(payload.kode_barang, 30).toUpperCase();
    if (!kodeBarang) {
      kodeBarang = generateNextItemCode_(kategoriId, items);
    }

    const dupCode = items.find(function(i) {
      return String(i.kode_barang).toUpperCase() === kodeBarang;
    });
    if (dupCode) {
      throw createAppError_('Kode barang "' + kodeBarang + '" sudah digunakan.', 'DUPLICATE_CODE');
    }

    let fotoFileId = '';
    let fotoUrl = '';
    if (payload.foto_base64) {
      const uploaded = uploadImageToDrive_(
        payload.foto_base64,
        payload.foto_mime || 'image/jpeg',
        'Foto Barang',
        kodeBarang,
        ''
      );
      fotoFileId = uploaded.file_id;
      fotoUrl = uploaded.url;
    }

    const now = nowIso_();
    const newItem = {
      id: generateId_('ITM'),
      kode_barang: kodeBarang,
      nama_barang: nama,
      kategori_id: kategoriId,
      satuan_id: satuanId,
      lokasi_id: lokasiId,
      deskripsi: sanitizeString_(payload.deskripsi, 500),
      spesifikasi: sanitizeString_(payload.spesifikasi, 500),
      stok_saat_ini: stokAwal,
      stok_minimum: stokMin,
      harga_satuan: harga,
      foto_file_id: fotoFileId,
      foto_url: fotoUrl,
      status: 'Aktif',
      created_at: now,
      updated_at: now,
      created_by: user.id
    };

    appendRowObject_(SHEETS.ITEMS, newItem);
    writeAuditLog_(user, 'CREATE', 'Items', newItem.id, null, newItem);

    return enrichItems_([newItem], user.role)[0];
  });
}

/**
 * Ubah data barang (SUPER_ADMIN / ADMIN_GA).
 * Catatan: stok_saat_ini diubah melalui transaksi (Barang Masuk/Keluar/Opname), bukan edit langsung.
 */
function handleUpdateItem_(user, payload) {
  const id = sanitizeString_(payload.id, 60);
  if (!id) throw createAppError_('ID barang wajib diisi.', 'VALIDATION_ERROR');

  return withScriptLock_(function() {
    const items = readSheetObjects_(SHEETS.ITEMS, false);
    const target = items.find(function(i) { return i.id === id; });
    if (!target) throw createAppError_('Barang tidak ditemukan.', 'NOT_FOUND');

    const oldData = cleanRow_(target);
    const nama = sanitizeString_(payload.nama_barang, 150);
    const kodeBarang = sanitizeString_(payload.kode_barang || target.kode_barang, 30).toUpperCase();
    if (!nama) throw createAppError_('Nama barang wajib diisi.', 'VALIDATION_ERROR');

    const dupCode = items.find(function(i) {
      return i.id !== target.id && String(i.kode_barang).toUpperCase() === kodeBarang;
    });
    if (dupCode) {
      throw createAppError_('Kode barang "' + kodeBarang + '" sudah dipakai barang lain.', 'DUPLICATE_CODE');
    }

    target.kode_barang = kodeBarang;
    target.nama_barang = nama;
    target.kategori_id = sanitizeString_(payload.kategori_id || target.kategori_id, 60);
    target.satuan_id = sanitizeString_(payload.satuan_id || target.satuan_id, 60);
    target.lokasi_id = sanitizeString_(payload.lokasi_id, 60);
    target.deskripsi = sanitizeString_(payload.deskripsi, 500);
    target.spesifikasi = sanitizeString_(payload.spesifikasi, 500);
    target.stok_minimum = Math.max(0, toNumber_(payload.stok_minimum, target.stok_minimum));
    target.harga_satuan = Math.max(0, toNumber_(payload.harga_satuan, target.harga_satuan));
    if (payload.status === 'Aktif' || payload.status === 'Nonaktif') {
      target.status = payload.status;
    }

    if (payload.foto_base64) {
      const uploaded = uploadImageToDrive_(
        payload.foto_base64,
        payload.foto_mime || 'image/jpeg',
        'Foto Barang',
        target.kode_barang,
        target.foto_file_id || ''
      );
      target.foto_file_id = uploaded.file_id;
      target.foto_url = uploaded.url;
    }

    target.updated_at = nowIso_();
    updateRowObject_(SHEETS.ITEMS, target._rowIndex, target);
    writeAuditLog_(user, 'UPDATE', 'Items', target.id, oldData, cleanRow_(target));

    return enrichItems_([target], user.role)[0];
  });
}

/**
 * Hapus / Nonaktifkan barang (soft delete otomatis jika pernah dipakai transaksi).
 */
function handleDeleteItem_(user, payload) {
  const id = sanitizeString_(payload.id, 60);
  return withScriptLock_(function() {
    const items = readSheetObjects_(SHEETS.ITEMS, false);
    const target = items.find(function(i) { return i.id === id; });
    if (!target) throw createAppError_('Barang tidak ditemukan.', 'NOT_FOUND');

    const usedIn = readSheetObjects_(SHEETS.STOCK_IN, false).some(function(r) { return r.item_id === id; });
    const usedOut = readSheetObjects_(SHEETS.STOCK_OUT, false).some(function(r) { return r.item_id === id; });
    const usedReq = readSheetObjects_(SHEETS.REQUEST_ITEMS, false).some(function(r) { return r.item_id === id; });
    const usedAdj = readSheetObjects_(SHEETS.STOCK_ADJUSTMENTS, false).some(function(r) { return r.item_id === id; });
    const oldData = cleanRow_(target);

    if (usedIn || usedOut || usedReq || usedAdj) {
      target.status = 'Nonaktif';
      target.updated_at = nowIso_();
      updateRowObject_(SHEETS.ITEMS, target._rowIndex, target);
      writeAuditLog_(user, 'SOFT_DELETE', 'Items', id, oldData, cleanRow_(target));
      return { id: id, soft_deleted: true, message: 'Barang dinonaktifkan karena sudah memiliki riwayat transaksi.' };
    }

    if (target.foto_file_id) {
      trashDriveFileSafe_(target.foto_file_id);
    }
    deleteRowByIndex_(SHEETS.ITEMS, target._rowIndex);
    writeAuditLog_(user, 'DELETE', 'Items', id, oldData, null);
    return { id: id, soft_deleted: false, message: 'Barang berhasil dihapus permanen.' };
  });
}

/**
 * Import massal barang dari CSV/Excel yang telah di-parse di frontend.
 */
function handleBulkImportItems_(user, payload) {
  const rowsInput = payload.items;
  if (!Array.isArray(rowsInput) || rowsInput.length === 0) {
    throw createAppError_('Data import kosong.', 'VALIDATION_ERROR');
  }
  if (rowsInput.length > 200) {
    throw createAppError_('Maksimal 200 barang per sekali import.', 'VALIDATION_ERROR');
  }

  return withScriptLock_(function() {
    const existingItems = readSheetObjects_(SHEETS.ITEMS, false);
    const categories = readSheetObjects_(SHEETS.CATEGORIES, true);
    const units = readSheetObjects_(SHEETS.UNITS, true);
    const locations = readSheetObjects_(SHEETS.LOCATIONS, true);
    const settings = getSettingsMap_();
    const defaultMin = toNumber_(settings.default_stok_minimum, 5);

    const codeSet = {};
    existingItems.forEach(function(i) { codeSet[String(i.kode_barang).toUpperCase()] = true; });

    const toInsert = [];
    const errors = [];
    const now = nowIso_();

    // Simpan working list agar generator kode otomatis tidak bentrok di dalam batch yang sama
    const workingItems = existingItems.slice();

    rowsInput.forEach(function(raw, idx) {
      const lineNum = idx + 2;
      const nama = sanitizeString_(raw.nama_barang, 150);
      if (!nama) {
        errors.push('Baris ' + lineNum + ': Nama barang kosong.');
        return;
      }

      // Cocokkan kategori berdasarkan kode_kategori atau nama_kategori atau id
      const catKey = sanitizeString_(raw.kategori || raw.kode_kategori || raw.kategori_id, 80).toLowerCase();
      const cat = categories.find(function(c) {
        return c.id.toLowerCase() === catKey ||
               String(c.kode_kategori).toLowerCase() === catKey ||
               String(c.nama_kategori).toLowerCase() === catKey;
      });
      if (!cat) {
        errors.push('Baris ' + lineNum + ' (' + nama + '): Kategori "' + catKey + '" tidak ditemukan.');
        return;
      }

      // Cocokkan satuan (default Pcs bila kosong)
      const unitKey = sanitizeString_(raw.satuan || raw.satuan_id || 'Pcs', 40).toLowerCase();
      const unit = units.find(function(u) {
        return u.id.toLowerCase() === unitKey || String(u.nama_satuan).toLowerCase() === unitKey;
      }) || units[0];

      // Cocokkan lokasi (opsional)
      const locKey = sanitizeString_(raw.lokasi || raw.lokasi_id, 80).toLowerCase();
      const loc = locations.find(function(l) {
        return l.id.toLowerCase() === locKey || String(l.nama_lokasi).toLowerCase() === locKey;
      });

      let kodeBarang = sanitizeString_(raw.kode_barang, 30).toUpperCase();
      if (!kodeBarang) {
        kodeBarang = generateNextItemCode_(cat.id, workingItems);
      }
      if (codeSet[kodeBarang]) {
        errors.push('Baris ' + lineNum + ': Kode barang "' + kodeBarang + '" duplikat.');
        return;
      }
      codeSet[kodeBarang] = true;

      const obj = {
        id: generateId_('ITM'),
        kode_barang: kodeBarang,
        nama_barang: nama,
        kategori_id: cat.id,
        satuan_id: unit ? unit.id : '',
        lokasi_id: loc ? loc.id : '',
        deskripsi: sanitizeString_(raw.deskripsi, 500),
        spesifikasi: sanitizeString_(raw.spesifikasi, 500),
        stok_saat_ini: Math.max(0, toNumber_(raw.stok_saat_ini, 0)),
        stok_minimum: raw.stok_minimum !== undefined && raw.stok_minimum !== ''
          ? Math.max(0, toNumber_(raw.stok_minimum, defaultMin))
          : defaultMin,
        harga_satuan: Math.max(0, toNumber_(raw.harga_satuan, 0)),
        foto_file_id: '',
        foto_url: '',
        status: 'Aktif',
        created_at: now,
        updated_at: now,
        created_by: user.id
      };

      toInsert.push(obj);
      workingItems.push(obj);
    });

    if (toInsert.length > 0) {
      appendRowObjectsBatch_(SHEETS.ITEMS, toInsert);
      writeAuditLog_(user, 'BULK_IMPORT', 'Items', 'BATCH', null, { imported_count: toInsert.length, error_count: errors.length });
    }

    return {
      imported: toInsert.length,
      failed: errors.length,
      errors: errors
    };
  });
}
