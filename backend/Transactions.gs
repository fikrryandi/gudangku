/**
 * ============================================================================
 * Transactions.gs — Barang Masuk (Multi-item), Barang Keluar & Stock Opname
 * Semua mutasi stok dilindungi LockService agar bebas race condition dan tidak negatif.
 * ============================================================================
 */

/**
 * Helper internal: membuat peta item berdasarkan id untuk akses O(1).
 */
function buildLookupMaps_() {
  const items = readSheetObjects_(SHEETS.ITEMS, false);
  const itemMap = {};
  items.forEach(function(i) { itemMap[i.id] = i; });

  const units = readSheetObjects_(SHEETS.UNITS, true);
  const unitMap = {};
  units.forEach(function(u) { unitMap[u.id] = u.nama_satuan; });

  const suppliers = readSheetObjects_(SHEETS.SUPPLIERS, true);
  const supMap = {};
  suppliers.forEach(function(s) { supMap[s.id] = s.nama_supplier; });

  const depts = readSheetObjects_(SHEETS.DEPARTMENTS, true);
  const deptMap = {};
  depts.forEach(function(d) { deptMap[d.id] = d.nama_departemen; });

  const users = readSheetObjects_(SHEETS.USERS, false);
  const userMap = {};
  users.forEach(function(u) { userMap[u.id] = u.nama_lengkap; });

  return { itemMap: itemMap, unitMap: unitMap, supMap: supMap, deptMap: deptMap, userMap: userMap };
}

/* ==================== BARANG MASUK (STOCK IN) ==================== */

function handleListStockIn_(user, params) {
  const maps = buildLookupMaps_();
  let rows = readSheetObjects_(SHEETS.STOCK_IN, false).map(function(r) {
    const c = cleanRow_(r);
    const it = maps.itemMap[c.item_id] || {};
    c.qty = toNumber_(c.qty, 0);
    c.harga_satuan = toNumber_(c.harga_satuan, 0);
    c.total_nilai = c.qty * c.harga_satuan;
    c.kode_barang = it.kode_barang || '-';
    c.nama_barang = it.nama_barang || '(Barang terhapus)';
    c.nama_satuan = maps.unitMap[it.satuan_id] || 'Pcs';
    c.nama_supplier = maps.supMap[c.supplier_id] || '-';
    c.created_by_name = maps.userMap[c.created_by] || c.created_by;
    return c;
  });

  if (params) {
    if (params.start_date) rows = rows.filter(function(r) { return String(r.tanggal) >= params.start_date; });
    if (params.end_date) rows = rows.filter(function(r) { return String(r.tanggal) <= params.end_date; });
    if (params.supplier_id) rows = rows.filter(function(r) { return r.supplier_id === params.supplier_id; });
    if (params.search) {
      const q = sanitizeString_(params.search, 100).toLowerCase();
      rows = rows.filter(function(r) {
        return (r.no_transaksi + ' ' + r.kode_barang + ' ' + r.nama_barang + ' ' + r.no_dokumen + ' ' + r.nama_supplier)
          .toLowerCase().indexOf(q) !== -1;
      });
    }
  }

  rows.sort(function(a, b) {
    return String(b.created_at || b.tanggal).localeCompare(String(a.created_at || a.tanggal));
  });
  return rows;
}

/**
 * Mencatat transaksi barang masuk (mendukung 1 atau banyak item dalam 1 nomor transaksi).
 */
function handleCreateStockIn_(user, payload) {
  const itemsList = Array.isArray(payload.items) && payload.items.length > 0
    ? payload.items
    : [{ item_id: payload.item_id, qty: payload.qty, harga_satuan: payload.harga_satuan, keterangan: payload.keterangan }];

  const tanggal = sanitizeString_(payload.tanggal, 20) || todayDateStr_();
  const supplierId = sanitizeString_(payload.supplier_id, 60);
  const noDokumen = sanitizeString_(payload.no_dokumen, 80);
  const keteranganUmum = sanitizeString_(payload.keterangan, 300);

  if (itemsList.length === 0) {
    throw createAppError_('Minimal 1 barang harus dipilih.', 'VALIDATION_ERROR');
  }

  return withScriptLock_(function() {
    const allItems = readSheetObjects_(SHEETS.ITEMS, false);
    const itemById = {};
    allItems.forEach(function(it) { itemById[it.id] = it; });

    // Validasi seluruh item terlebih dahulu sebelum menulis apapun
    itemsList.forEach(function(line, idx) {
      const it = itemById[line.item_id];
      if (!it || it.status !== 'Aktif') {
        throw createAppError_('Barang pada baris #' + (idx + 1) + ' tidak valid atau nonaktif.', 'VALIDATION_ERROR');
      }
      const qty = toNumber_(line.qty, 0);
      if (qty <= 0) {
        throw createAppError_('Qty barang "' + it.nama_barang + '" harus lebih dari 0.', 'VALIDATION_ERROR');
      }
    });

    const settings = getSettingsMap_();
    const prefix = settings.prefix_stock_in || 'IN';
    const noTransaksi = generateDailyNumber_(SHEETS.STOCK_IN, 'no_transaksi', prefix);

    let buktiFileId = '';
    let buktiUrl = '';
    if (payload.bukti_base64) {
      const uploaded = uploadImageToDrive_(
        payload.bukti_base64,
        payload.bukti_mime || 'image/jpeg',
        'Bukti Barang Masuk',
        noTransaksi,
        ''
      );
      buktiFileId = uploaded.file_id;
      buktiUrl = uploaded.url;
    }

    const now = nowIso_();
    const stockInRows = [];
    const updatedItemIds = {};

    itemsList.forEach(function(line) {
      const it = itemById[line.item_id];
      const qty = toNumber_(line.qty, 0);
      const harga = line.harga_satuan !== undefined && line.harga_satuan !== ''
        ? Math.max(0, toNumber_(line.harga_satuan, 0))
        : toNumber_(it.harga_satuan, 0);

      // Update stok & harga terakhir barang
      it.stok_saat_ini = toNumber_(it.stok_saat_ini, 0) + qty;
      if (harga > 0) {
        it.harga_satuan = harga;
      }
      it.updated_at = now;
      updatedItemIds[it.id] = it;

      stockInRows.push({
        id: generateId_('SIN'),
        no_transaksi: noTransaksi,
        tanggal: tanggal,
        item_id: it.id,
        qty: qty,
        supplier_id: supplierId,
        no_dokumen: noDokumen,
        harga_satuan: harga,
        keterangan: sanitizeString_(line.keterangan || keteranganUmum, 300),
        bukti_file_id: buktiFileId,
        bukti_url: buktiUrl,
        created_by: user.id,
        created_at: now
      });
    });

    // Simpan perubahan stok ke sheet Items
    Object.keys(updatedItemIds).forEach(function(id) {
      const it = updatedItemIds[id];
      updateRowObject_(SHEETS.ITEMS, it._rowIndex, it);
    });

    // Simpan batch transaksi ke StockIn
    appendRowObjectsBatch_(SHEETS.STOCK_IN, stockInRows);

    writeAuditLog_(user, 'STOCK_IN', 'StockIn', noTransaksi, null, {
      no_transaksi: noTransaksi,
      jumlah_baris: stockInRows.length,
      items: stockInRows.map(function(r) { return { item_id: r.item_id, qty: r.qty }; })
    });

    return {
      no_transaksi: noTransaksi,
      count: stockInRows.length,
      bukti_url: buktiUrl
    };
  });
}

/* ==================== BARANG KELUAR (STOCK OUT) ==================== */

function handleListStockOut_(user, params) {
  const maps = buildLookupMaps_();
  let rows = readSheetObjects_(SHEETS.STOCK_OUT, false).map(function(r) {
    const c = cleanRow_(r);
    const it = maps.itemMap[c.item_id] || {};
    c.qty = toNumber_(c.qty, 0);
    c.kode_barang = it.kode_barang || '-';
    c.nama_barang = it.nama_barang || '(Barang terhapus)';
    c.nama_satuan = maps.unitMap[it.satuan_id] || 'Pcs';
    c.nama_departemen = maps.deptMap[c.departemen_id] || '-';
    c.created_by_name = maps.userMap[c.created_by] || c.created_by;
    c.sumber = c.request_id ? 'Permintaan' : 'Langsung';
    return c;
  });

  if (params) {
    if (params.start_date) rows = rows.filter(function(r) { return String(r.tanggal) >= params.start_date; });
    if (params.end_date) rows = rows.filter(function(r) { return String(r.tanggal) <= params.end_date; });
    if (params.departemen_id) rows = rows.filter(function(r) { return r.departemen_id === params.departemen_id; });
    if (params.search) {
      const q = sanitizeString_(params.search, 100).toLowerCase();
      rows = rows.filter(function(r) {
        return (r.no_transaksi + ' ' + r.kode_barang + ' ' + r.nama_barang + ' ' + r.penerima + ' ' + r.nama_departemen)
          .toLowerCase().indexOf(q) !== -1;
      });
    }
  }

  rows.sort(function(a, b) {
    return String(b.created_at || b.tanggal).localeCompare(String(a.created_at || a.tanggal));
  });
  return rows;
}

/**
 * Mencatat barang keluar langsung (multi-item tanpa melalui permintaan).
 * Menolak transaksi jika stok tidak mencukupi (mencegah stok negatif).
 */
function handleCreateStockOut_(user, payload) {
  const itemsList = Array.isArray(payload.items) && payload.items.length > 0
    ? payload.items
    : [{ item_id: payload.item_id, qty: payload.qty, keterangan: payload.keterangan }];

  const tanggal = sanitizeString_(payload.tanggal, 20) || todayDateStr_();
  const departemenId = sanitizeString_(payload.departemen_id, 60);
  const penerima = sanitizeString_(payload.penerima, 100);
  const keteranganUmum = sanitizeString_(payload.keterangan, 300);

  if (!penerima) {
    throw createAppError_('Nama penerima wajib diisi.', 'VALIDATION_ERROR');
  }
  if (itemsList.length === 0) {
    throw createAppError_('Minimal 1 barang harus dipilih.', 'VALIDATION_ERROR');
  }

  return withScriptLock_(function() {
    const allItems = readSheetObjects_(SHEETS.ITEMS, false);
    const itemById = {};
    allItems.forEach(function(it) { itemById[it.id] = it; });

    // Agregasi kebutuhan qty per item_id untuk mencegah lolos saat item sama dipilih 2 baris
    const totalReqByItem = {};
    itemsList.forEach(function(line, idx) {
      const it = itemById[line.item_id];
      if (!it || it.status !== 'Aktif') {
        throw createAppError_('Barang pada baris #' + (idx + 1) + ' tidak valid atau nonaktif.', 'VALIDATION_ERROR');
      }
      const qty = toNumber_(line.qty, 0);
      if (qty <= 0) {
        throw createAppError_('Qty barang "' + it.nama_barang + '" harus lebih dari 0.', 'VALIDATION_ERROR');
      }
      totalReqByItem[it.id] = (totalReqByItem[it.id] || 0) + qty;
    });

    // Cek ketersediaan stok (dilarang negatif)
    Object.keys(totalReqByItem).forEach(function(itemId) {
      const it = itemById[itemId];
      const tersedia = toNumber_(it.stok_saat_ini, 0);
      if (totalReqByItem[itemId] > tersedia) {
        throw createAppError_(
          'Stok "' + it.nama_barang + '" tidak mencukupi! Tersedia: ' + tersedia + ', diminta: ' + totalReqByItem[itemId] + '.',
          'INSUFFICIENT_STOCK'
        );
      }
    });

    const settings = getSettingsMap_();
    const prefix = settings.prefix_stock_out || 'OUT';
    const noTransaksi = generateDailyNumber_(SHEETS.STOCK_OUT, 'no_transaksi', prefix);

    let buktiFileId = '';
    let buktiUrl = '';
    if (payload.bukti_base64) {
      const uploaded = uploadImageToDrive_(
        payload.bukti_base64,
        payload.bukti_mime || 'image/jpeg',
        'Bukti Serah Terima',
        noTransaksi,
        ''
      );
      buktiFileId = uploaded.file_id;
      buktiUrl = uploaded.url;
    }

    const now = nowIso_();
    const stockOutRows = [];
    const lowStockAlerts = [];

    itemsList.forEach(function(line) {
      const it = itemById[line.item_id];
      const qty = toNumber_(line.qty, 0);
      it.stok_saat_ini = toNumber_(it.stok_saat_ini, 0) - qty;
      it.updated_at = now;

      stockOutRows.push({
        id: generateId_('SOT'),
        no_transaksi: noTransaksi,
        tanggal: tanggal,
        item_id: it.id,
        qty: qty,
        request_id: '',
        departemen_id: departemenId,
        penerima: penerima,
        keterangan: sanitizeString_(line.keterangan || keteranganUmum, 300),
        bukti_file_id: buktiFileId,
        bukti_url: buktiUrl,
        created_by: user.id,
        created_at: now
      });
    });

    Object.keys(totalReqByItem).forEach(function(itemId) {
      const it = itemById[itemId];
      updateRowObject_(SHEETS.ITEMS, it._rowIndex, it);
      if (toNumber_(it.stok_saat_ini, 0) <= toNumber_(it.stok_minimum, 0)) {
        lowStockAlerts.push(it.nama_barang + ' (sisa ' + it.stok_saat_ini + ')');
      }
    });

    appendRowObjectsBatch_(SHEETS.STOCK_OUT, stockOutRows);
    writeAuditLog_(user, 'STOCK_OUT', 'StockOut', noTransaksi, null, {
      no_transaksi: noTransaksi,
      penerima: penerima,
      items: stockOutRows.map(function(r) { return { item_id: r.item_id, qty: r.qty }; })
    });

    if (lowStockAlerts.length > 0) {
      notifyRoles_(
        ['SUPER_ADMIN', 'ADMIN_GA'],
        'Peringatan Stok Menipis',
        'Barang berikut mencapai batas minimum setelah barang keluar (' + noTransaksi + '): ' + lowStockAlerts.join(', ')
      );
    }

    return {
      no_transaksi: noTransaksi,
      count: stockOutRows.length,
      bukti_url: buktiUrl
    };
  });
}

/* ==================== STOCK OPNAME / PENYESUAIAN ==================== */

function handleListAdjustments_(user, params) {
  const maps = buildLookupMaps_();
  let rows = readSheetObjects_(SHEETS.STOCK_ADJUSTMENTS, false).map(function(r) {
    const c = cleanRow_(r);
    const it = maps.itemMap[c.item_id] || {};
    c.stok_sistem = toNumber_(c.stok_sistem, 0);
    c.stok_fisik = toNumber_(c.stok_fisik, 0);
    c.selisih = toNumber_(c.selisih, 0);
    c.kode_barang = it.kode_barang || '-';
    c.nama_barang = it.nama_barang || '(Barang terhapus)';
    c.nama_satuan = maps.unitMap[it.satuan_id] || 'Pcs';
    c.created_by_name = maps.userMap[c.created_by] || c.created_by;
    return c;
  });

  if (params) {
    if (params.start_date) rows = rows.filter(function(r) { return String(r.tanggal) >= params.start_date; });
    if (params.end_date) rows = rows.filter(function(r) { return String(r.tanggal) <= params.end_date; });
    if (params.search) {
      const q = sanitizeString_(params.search, 100).toLowerCase();
      rows = rows.filter(function(r) {
        return (r.kode_barang + ' ' + r.nama_barang + ' ' + r.alasan + ' ' + r.created_by_name).toLowerCase().indexOf(q) !== -1;
      });
    }
  }

  rows.sort(function(a, b) {
    return String(b.created_at || b.tanggal).localeCompare(String(a.created_at || a.tanggal));
  });
  return rows;
}

/**
 * Menyimpan hasil stock opname (bisa 1 barang atau batch banyak barang sekaligus).
 */
function handleCreateAdjustment_(user, payload) {
  const entries = Array.isArray(payload.items) && payload.items.length > 0
    ? payload.items
    : [{ item_id: payload.item_id, stok_fisik: payload.stok_fisik, alasan: payload.alasan }];

  const tanggal = sanitizeString_(payload.tanggal, 20) || todayDateStr_();

  if (entries.length === 0) {
    throw createAppError_('Minimal 1 barang harus diisi untuk penyesuaian stok.', 'VALIDATION_ERROR');
  }

  return withScriptLock_(function() {
    const allItems = readSheetObjects_(SHEETS.ITEMS, false);
    const itemById = {};
    allItems.forEach(function(it) { itemById[it.id] = it; });

    const now = nowIso_();
    const adjRows = [];

    entries.forEach(function(entry, idx) {
      const it = itemById[entry.item_id];
      if (!it) throw createAppError_('Barang pada baris #' + (idx + 1) + ' tidak ditemukan.', 'NOT_FOUND');

      const stokFisik = toNumber_(entry.stok_fisik, -1);
      if (stokFisik < 0) {
        throw createAppError_('Stok fisik "' + it.nama_barang + '" tidak boleh negatif.', 'VALIDATION_ERROR');
      }
      const alasan = sanitizeString_(entry.alasan || payload.alasan, 300);
      if (!alasan) {
        throw createAppError_('Alasan penyesuaian untuk "' + it.nama_barang + '" wajib diisi.', 'VALIDATION_ERROR');
      }

      const stokSistem = toNumber_(it.stok_saat_ini, 0);
      const selisih = stokFisik - stokSistem;
      const oldData = cleanRow_(it);

      it.stok_saat_ini = stokFisik;
      it.updated_at = now;
      updateRowObject_(SHEETS.ITEMS, it._rowIndex, it);

      const adj = {
        id: generateId_('ADJ'),
        tanggal: tanggal,
        item_id: it.id,
        stok_sistem: stokSistem,
        stok_fisik: stokFisik,
        selisih: selisih,
        alasan: alasan,
        created_by: user.id,
        created_at: now
      };
      adjRows.push(adj);

      writeAuditLog_(user, 'STOCK_OPNAME', 'StockAdjustments', adj.id, {
        kode_barang: oldData.kode_barang,
        stok_saat_ini: stokSistem
      }, {
        kode_barang: it.kode_barang,
        stok_fisik: stokFisik,
        selisih: selisih,
        alasan: alasan
      });
    });

    appendRowObjectsBatch_(SHEETS.STOCK_ADJUSTMENTS, adjRows);
    return { count: adjRows.length, adjustments: adjRows };
  });
}
