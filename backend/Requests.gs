/**
 * ============================================================================
 * Requests.gs — Alur Permintaan Barang (Pemohon & Admin GA) + Serah Terima
 * ============================================================================
 */

/**
 * Melengkapi header Requests dengan detail RequestItems, nama pemohon, departemen, & admin pemroses.
 */
function enrichRequests_(reqRows) {
  const allDetails = readSheetObjects_(SHEETS.REQUEST_ITEMS, false);
  const items = readSheetObjects_(SHEETS.ITEMS, false);
  const units = readSheetObjects_(SHEETS.UNITS, true);
  const depts = readSheetObjects_(SHEETS.DEPARTMENTS, true);
  const users = readSheetObjects_(SHEETS.USERS, false);

  const itemMap = {};
  items.forEach(function(i) { itemMap[i.id] = i; });
  const unitMap = {};
  units.forEach(function(u) { unitMap[u.id] = u.nama_satuan; });
  const deptMap = {};
  depts.forEach(function(d) { deptMap[d.id] = d.nama_departemen; });
  const userMap = {};
  users.forEach(function(u) { userMap[u.id] = u; });

  const detailsByReq = {};
  allDetails.forEach(function(d) {
    const it = itemMap[d.item_id] || {};
    const enrichedLine = {
      id: d.id,
      request_id: d.request_id,
      item_id: d.item_id,
      kode_barang: it.kode_barang || '-',
      nama_barang: it.nama_barang || '(Barang terhapus)',
      nama_satuan: unitMap[it.satuan_id] || 'Pcs',
      foto_url: it.foto_url || '',
      stok_saat_ini: toNumber_(it.stok_saat_ini, 0),
      qty_diminta: toNumber_(d.qty_diminta, 0),
      qty_disetujui: toNumber_(d.qty_disetujui, 0),
      catatan: d.catatan || ''
    };
    if (!detailsByReq[d.request_id]) detailsByReq[d.request_id] = [];
    detailsByReq[d.request_id].push(enrichedLine);
  });

  return reqRows.map(function(raw) {
    const r = cleanRow_(raw);
    const pemohon = userMap[r.pemohon_id] || {};
    const admin = userMap[r.diproses_oleh] || {};
    r.nama_pemohon = pemohon.nama_lengkap || '-';
    r.email_pemohon = pemohon.email || '';
    r.no_hp_pemohon = pemohon.no_hp || '';
    r.nama_departemen = deptMap[r.departemen_id] || '-';
    r.nama_pemroses = admin.nama_lengkap || '';
    r.items = detailsByReq[r.id] || [];
    r.total_item = r.items.length;
    r.total_qty_diminta = r.items.reduce(function(acc, l) { return acc + l.qty_diminta; }, 0);
    r.total_qty_disetujui = r.items.reduce(function(acc, l) { return acc + l.qty_disetujui; }, 0);
    return r;
  });
}

/**
 * Daftar permintaan:
 * - PEMOHON hanya boleh melihat permintaannya sendiri (ditegakkan di backend!).
 * - ADMIN_GA / SUPER_ADMIN melihat seluruh permintaan dengan filter.
 */
function handleListRequests_(user, params) {
  let rows = readSheetObjects_(SHEETS.REQUESTS, false);

  if (user.role === 'PEMOHON') {
    rows = rows.filter(function(r) { return r.pemohon_id === user.id; });
  }

  let enriched = enrichRequests_(rows);

  if (params) {
    if (params.status && params.status !== 'ALL') {
      enriched = enriched.filter(function(r) { return r.status === params.status; });
    }
    if (params.departemen_id && user.role !== 'PEMOHON') {
      enriched = enriched.filter(function(r) { return r.departemen_id === params.departemen_id; });
    }
    if (params.start_date) {
      enriched = enriched.filter(function(r) { return String(r.tanggal) >= params.start_date; });
    }
    if (params.end_date) {
      enriched = enriched.filter(function(r) { return String(r.tanggal) <= params.end_date; });
    }
    if (params.search) {
      const q = sanitizeString_(params.search, 100).toLowerCase();
      enriched = enriched.filter(function(r) {
        const itemsText = r.items.map(function(l) { return l.nama_barang + ' ' + l.kode_barang; }).join(' ');
        return (r.no_request + ' ' + r.nama_pemohon + ' ' + r.nama_departemen + ' ' + r.keperluan + ' ' + itemsText)
          .toLowerCase().indexOf(q) !== -1;
      });
    }
  }

  enriched.sort(function(a, b) {
    return String(b.created_at || b.tanggal).localeCompare(String(a.created_at || a.tanggal));
  });
  return enriched;
}

/**
 * Membuat permintaan barang baru (multi-item dari keranjang).
 */
function handleCreateRequest_(user, payload) {
  const keperluan = sanitizeString_(payload.keperluan, 400);
  const itemsInput = payload.items;

  if (!keperluan) {
    throw createAppError_('Keperluan / alasan permintaan wajib diisi.', 'VALIDATION_ERROR');
  }
  if (!Array.isArray(itemsInput) || itemsInput.length === 0) {
    throw createAppError_('Keranjang permintaan masih kosong.', 'VALIDATION_ERROR');
  }

  return withScriptLock_(function() {
    const allItems = readSheetObjects_(SHEETS.ITEMS, false);
    const itemById = {};
    allItems.forEach(function(it) { itemById[it.id] = it; });

    // Validasi setiap item di keranjang terhadap stok tersedia
    const qtyByItem = {};
    itemsInput.forEach(function(line, idx) {
      const it = itemById[line.item_id];
      if (!it || it.status !== 'Aktif') {
        throw createAppError_('Barang #' + (idx + 1) + ' tidak tersedia.', 'VALIDATION_ERROR');
      }
      const qty = toNumber_(line.qty_diminta || line.qty, 0);
      if (qty <= 0) {
        throw createAppError_('Jumlah permintaan "' + it.nama_barang + '" harus lebih dari 0.', 'VALIDATION_ERROR');
      }
      qtyByItem[it.id] = (qtyByItem[it.id] || 0) + qty;
    });

    Object.keys(qtyByItem).forEach(function(itemId) {
      const it = itemById[itemId];
      const tersedia = toNumber_(it.stok_saat_ini, 0);
      if (qtyByItem[itemId] > tersedia) {
        throw createAppError_(
          'Permintaan "' + it.nama_barang + '" (' + qtyByItem[itemId] + ') melebihi stok tersedia (' + tersedia + ').',
          'INSUFFICIENT_STOCK'
        );
      }
    });

    const settings = getSettingsMap_();
    const prefix = settings.prefix_request || 'REQ';
    const noRequest = generateDailyNumber_(SHEETS.REQUESTS, 'no_request', prefix);
    const reqId = generateId_('REQ');
    const now = nowIso_();

    const deptId = sanitizeString_(payload.departemen_id, 60) || user.departemen_id || '';

    const header = {
      id: reqId,
      no_request: noRequest,
      tanggal: todayDateStr_(),
      pemohon_id: user.id,
      departemen_id: deptId,
      keperluan: keperluan,
      status: 'Menunggu',
      catatan_admin: '',
      diproses_oleh: '',
      tanggal_proses: '',
      tanggal_serah: '',
      bukti_serah_url: '',
      created_at: now,
      updated_at: now
    };

    const detailRows = itemsInput.map(function(line) {
      return {
        id: generateId_('RQI'),
        request_id: reqId,
        item_id: line.item_id,
        qty_diminta: toNumber_(line.qty_diminta || line.qty, 0),
        qty_disetujui: 0,
        catatan: sanitizeString_(line.catatan, 250)
      };
    });

    appendRowObject_(SHEETS.REQUESTS, header);
    appendRowObjectsBatch_(SHEETS.REQUEST_ITEMS, detailRows);
    writeAuditLog_(user, 'CREATE_REQUEST', 'Requests', reqId, null, { no_request: noRequest, items: detailRows.length });

    // Notifikasi ke semua Admin GA & Super Admin
    notifyRoles_(
      ['SUPER_ADMIN', 'ADMIN_GA'],
      'Permintaan Baru: ' + noRequest,
      user.nama_lengkap + ' mengajukan permintaan ' + detailRows.length + ' jenis barang (' + keperluan + ').'
    );

    return enrichRequests_([header])[0];
  });
}

/**
 * Pemohon membatalkan permintaannya sendiri (hanya jika status masih "Menunggu").
 */
function handleCancelRequest_(user, payload) {
  const reqId = sanitizeString_(payload.id, 60);
  return withScriptLock_(function() {
    const rows = readSheetObjects_(SHEETS.REQUESTS, false);
    const target = rows.find(function(r) { return r.id === reqId; });
    if (!target) throw createAppError_('Permintaan tidak ditemukan.', 'NOT_FOUND');

    if (user.role === 'PEMOHON' && target.pemohon_id !== user.id) {
      throw createAppError_('Anda tidak berhak membatalkan permintaan milik orang lain.', 'FORBIDDEN');
    }
    if (target.status !== 'Menunggu') {
      throw createAppError_('Hanya permintaan berstatus "Menunggu" yang dapat dibatalkan.', 'INVALID_STATUS');
    }

    const oldData = cleanRow_(target);
    target.status = 'Dibatalkan';
    target.catatan_admin = sanitizeString_(payload.alasan || 'Dibatalkan oleh pemohon', 300);
    target.updated_at = nowIso_();
    updateRowObject_(SHEETS.REQUESTS, target._rowIndex, target);

    writeAuditLog_(user, 'CANCEL_REQUEST', 'Requests', target.id, oldData, cleanRow_(target));
    return enrichRequests_([target])[0];
  });
}

/**
 * [ADMIN_GA / SUPER_ADMIN] Memproses permintaan: Setujui penuh, Setujui Sebagian, atau Tolak.
 */
function handleProcessRequest_(user, payload) {
  const reqId = sanitizeString_(payload.id, 60);
  const decision = sanitizeString_(payload.decision, 30); // APPROVE | PARTIAL | REJECT
  const catatanAdmin = sanitizeString_(payload.catatan_admin, 400);

  if (['APPROVE', 'PARTIAL', 'REJECT'].indexOf(decision) === -1) {
    throw createAppError_('Keputusan tidak valid (APPROVE/PARTIAL/REJECT).', 'VALIDATION_ERROR');
  }
  if (decision === 'REJECT' && !catatanAdmin) {
    throw createAppError_('Alasan penolakan wajib diisi pada catatan admin.', 'VALIDATION_ERROR');
  }

  return withScriptLock_(function() {
    const reqRows = readSheetObjects_(SHEETS.REQUESTS, false);
    const target = reqRows.find(function(r) { return r.id === reqId; });
    if (!target) throw createAppError_('Permintaan tidak ditemukan.', 'NOT_FOUND');

    if (target.status !== 'Menunggu') {
      throw createAppError_('Permintaan sudah diproses sebelumnya (Status: ' + target.status + ').', 'INVALID_STATUS');
    }

    const allDetails = readSheetObjects_(SHEETS.REQUEST_ITEMS, false);
    const reqDetails = allDetails.filter(function(d) { return d.request_id === reqId; });
    const allItems = readSheetObjects_(SHEETS.ITEMS, false);
    const itemById = {};
    allItems.forEach(function(i) { itemById[i.id] = i; });

    const oldData = cleanRow_(target);
    const now = nowIso_();
    let finalStatus = 'Ditolak';

    if (decision === 'REJECT') {
      reqDetails.forEach(function(det) {
        det.qty_disetujui = 0;
        updateRowObject_(SHEETS.REQUEST_ITEMS, det._rowIndex, det);
      });
      finalStatus = 'Ditolak';
    } else {
      // Peta input qty_disetujui dari payload (jika ada)
      const approvedMap = {};
      if (Array.isArray(payload.items)) {
        payload.items.forEach(function(l) {
          approvedMap[l.id] = toNumber_(l.qty_disetujui, 0);
        });
      }

      let allFull = true;
      let totalApproved = 0;

      reqDetails.forEach(function(det) {
        const it = itemById[det.item_id];
        const stok = it ? toNumber_(it.stok_saat_ini, 0) : 0;
        const diminta = toNumber_(det.qty_diminta, 0);

        let disetujui = decision === 'APPROVE'
          ? (approvedMap[det.id] !== undefined ? approvedMap[det.id] : diminta)
          : (approvedMap[det.id] !== undefined ? approvedMap[det.id] : diminta);

        if (disetujui < 0) disetujui = 0;
        if (disetujui > diminta) {
          throw createAppError_('Qty disetujui tidak boleh melebihi qty diminta (' + diminta + ').', 'VALIDATION_ERROR');
        }
        if (disetujui > stok) {
          throw createAppError_(
            'Stok "' + (it ? it.nama_barang : det.item_id) + '" tidak cukup! Tersedia: ' + stok + ', disetujui: ' + disetujui + '.',
            'INSUFFICIENT_STOCK'
          );
        }

        if (disetujui < diminta) allFull = false;
        totalApproved += disetujui;
        det.qty_disetujui = disetujui;
      });

      if (totalApproved <= 0) {
        throw createAppError_('Total qty disetujui harus lebih dari 0. Gunakan aksi Tolak jika menolak semua item.', 'VALIDATION_ERROR');
      }

      reqDetails.forEach(function(det) {
        updateRowObject_(SHEETS.REQUEST_ITEMS, det._rowIndex, det);
      });

      finalStatus = allFull ? 'Disetujui' : 'Disetujui Sebagian';
    }

    target.status = finalStatus;
    target.catatan_admin = catatanAdmin;
    target.diproses_oleh = user.id;
    target.tanggal_proses = now;
    target.updated_at = now;
    updateRowObject_(SHEETS.REQUESTS, target._rowIndex, target);

    writeAuditLog_(user, 'PROCESS_REQUEST_' + decision, 'Requests', target.id, oldData, cleanRow_(target));

    // Notifikasi ke pemohon
    createNotification_(
      target.pemohon_id,
      'Permintaan ' + target.no_request + ' ' + finalStatus,
      'Permintaan Anda telah ' + finalStatus.toLowerCase() + ' oleh ' + user.nama_lengkap +
      (catatanAdmin ? '. Catatan: ' + catatanAdmin : '.')
    );

    // Email opsional ke pemohon
    const users = readSheetObjects_(SHEETS.USERS, false);
    const pemohon = users.find(function(u) { return u.id === target.pemohon_id; });
    if (pemohon && pemohon.email) {
      sendOptionalEmail_(
        pemohon.email,
        'Status Permintaan ' + target.no_request + ': ' + finalStatus,
        '<p>Halo ' + pemohon.nama_lengkap + ',</p>' +
        '<p>Permintaan barang <b>' + target.no_request + '</b> Anda kini berstatus <b>' + finalStatus + '</b>.</p>' +
        (catatanAdmin ? '<p>Catatan Admin GA: ' + catatanAdmin + '</p>' : '') +
        '<p>Silakan cek aplikasi Inventory Gudang GA untuk detail lebih lanjut.</p>'
      );
    }

    return enrichRequests_([target])[0];
  });
}

/**
 * [ADMIN_GA / SUPER_ADMIN] Menandai permintaan sebagai "Diserahkan":
 * - Otomatis membuat transaksi StockOut
 * - Mengurangi Items.stok_saat_ini di dalam LockService (cegah stok negatif)
 * - Opsional upload foto bukti serah terima ke Drive
 */
function handleDeliverRequest_(user, payload) {
  const reqId = sanitizeString_(payload.id, 60);
  const penerima = sanitizeString_(payload.penerima, 100);

  return withScriptLock_(function() {
    const reqRows = readSheetObjects_(SHEETS.REQUESTS, false);
    const target = reqRows.find(function(r) { return r.id === reqId; });
    if (!target) throw createAppError_('Permintaan tidak ditemukan.', 'NOT_FOUND');

    if (target.status !== 'Disetujui' && target.status !== 'Disetujui Sebagian') {
      throw createAppError_('Hanya permintaan berstatus Disetujui / Disetujui Sebagian yang dapat diserahkan.', 'INVALID_STATUS');
    }

    const allDetails = readSheetObjects_(SHEETS.REQUEST_ITEMS, false);
    const reqDetails = allDetails.filter(function(d) {
      return d.request_id === reqId && toNumber_(d.qty_disetujui, 0) > 0;
    });
    if (reqDetails.length === 0) {
      throw createAppError_('Tidak ada item yang disetujui untuk diserahkan.', 'VALIDATION_ERROR');
    }

    const allItems = readSheetObjects_(SHEETS.ITEMS, false);
    const itemById = {};
    allItems.forEach(function(it) { itemById[it.id] = it; });

    // Validasi stok akhir tepat sebelum serah terima (mencegah race condition!)
    const totalNeeded = {};
    reqDetails.forEach(function(det) {
      const q = toNumber_(det.qty_disetujui, 0);
      totalNeeded[det.item_id] = (totalNeeded[det.item_id] || 0) + q;
    });

    Object.keys(totalNeeded).forEach(function(itemId) {
      const it = itemById[itemId];
      if (!it) throw createAppError_('Barang tidak ditemukan di database.', 'NOT_FOUND');
      const stok = toNumber_(it.stok_saat_ini, 0);
      if (totalNeeded[itemId] > stok) {
        throw createAppError_(
          'Stok "' + it.nama_barang + '" tidak cukup untuk diserahkan! Tersedia: ' + stok + ', dibutuhkan: ' + totalNeeded[itemId] + '.',
          'INSUFFICIENT_STOCK'
        );
      }
    });

    const settings = getSettingsMap_();
    const outPrefix = settings.prefix_stock_out || 'OUT';
    const noTransaksi = generateDailyNumber_(SHEETS.STOCK_OUT, 'no_transaksi', outPrefix);

    let buktiFileId = '';
    let buktiUrl = '';
    if (payload.bukti_base64) {
      const uploaded = uploadImageToDrive_(
        payload.bukti_base64,
        payload.bukti_mime || 'image/jpeg',
        'Bukti Serah Terima',
        target.no_request,
        ''
      );
      buktiFileId = uploaded.file_id;
      buktiUrl = uploaded.url;
    }

    // Cari nama pemohon sebagai penerima default jika tidak diisi
    const users = readSheetObjects_(SHEETS.USERS, false);
    const pemohon = users.find(function(u) { return u.id === target.pemohon_id; });
    const finalPenerima = penerima || (pemohon ? pemohon.nama_lengkap : 'Pemohon');

    const now = nowIso_();
    const today = todayDateStr_();
    const stockOutRows = [];
    const lowStockAlerts = [];

    reqDetails.forEach(function(det) {
      const it = itemById[det.item_id];
      const qty = toNumber_(det.qty_disetujui, 0);
      it.stok_saat_ini = toNumber_(it.stok_saat_ini, 0) - qty;
      it.updated_at = now;

      stockOutRows.push({
        id: generateId_('SOT'),
        no_transaksi: noTransaksi,
        tanggal: today,
        item_id: it.id,
        qty: qty,
        request_id: target.id,
        departemen_id: target.departemen_id,
        penerima: finalPenerima,
        keterangan: 'Serah terima permintaan ' + target.no_request + (payload.catatan_serah ? ' — ' + sanitizeString_(payload.catatan_serah, 200) : ''),
        bukti_file_id: buktiFileId,
        bukti_url: buktiUrl,
        created_by: user.id,
        created_at: now
      });
    });

    // Simpan perubahan stok
    Object.keys(totalNeeded).forEach(function(itemId) {
      const it = itemById[itemId];
      updateRowObject_(SHEETS.ITEMS, it._rowIndex, it);
      if (toNumber_(it.stok_saat_ini, 0) <= toNumber_(it.stok_minimum, 0)) {
        lowStockAlerts.push(it.nama_barang + ' (sisa ' + it.stok_saat_ini + ')');
      }
    });

    appendRowObjectsBatch_(SHEETS.STOCK_OUT, stockOutRows);

    const oldData = cleanRow_(target);
    target.status = 'Diserahkan';
    target.tanggal_serah = now;
    target.bukti_serah_url = buktiUrl;
    if (payload.catatan_serah) {
      target.catatan_admin = (target.catatan_admin ? target.catatan_admin + ' | ' : '') +
        'Serah terima: ' + sanitizeString_(payload.catatan_serah, 200);
    }
    target.updated_at = now;
    updateRowObject_(SHEETS.REQUESTS, target._rowIndex, target);

    writeAuditLog_(user, 'DELIVER_REQUEST', 'Requests', target.id, oldData, {
      status: 'Diserahkan',
      no_transaksi_out: noTransaksi,
      penerima: finalPenerima
    });

    createNotification_(
      target.pemohon_id,
      'Barang Diserahkan: ' + target.no_request,
      'Permintaan ' + target.no_request + ' telah diserahkan kepada ' + finalPenerima + ' (No. Keluar: ' + noTransaksi + ').'
    );

    if (lowStockAlerts.length > 0) {
      notifyRoles_(
        ['SUPER_ADMIN', 'ADMIN_GA'],
        'Peringatan Stok Menipis',
        'Barang berikut mencapai batas minimum setelah serah terima ' + target.no_request + ': ' + lowStockAlerts.join(', ')
      );
    }

    return enrichRequests_([target])[0];
  });
}
