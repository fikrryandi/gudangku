/**
 * ============================================================================
 * Reports.gs — Dashboard Analitik per Role & 7 Jenis Laporan Lengkap
 * ============================================================================
 */

/**
 * Mengambil data Dashboard sesuai role:
 * - SUPER_ADMIN / ADMIN_GA: KPI gudang lengkap, 4 grafik, daftar stok kritis, aktivitas terbaru.
 * - PEMOHON: ringkasan permintaan pribadi, permintaan terakhir, katalog populer.
 */
function handleGetDashboard_(user) {
  const items = enrichItems_(readSheetObjects_(SHEETS.ITEMS, false), user.role);
  const activeItems = items.filter(function(i) { return i.status === 'Aktif'; });
  const requests = readSheetObjects_(SHEETS.REQUESTS, false);
  const reqDetails = readSheetObjects_(SHEETS.REQUEST_ITEMS, false);

  if (user.role === 'PEMOHON') {
    const myReqs = requests.filter(function(r) { return r.pemohon_id === user.id; });
    const counts = { Menunggu: 0, Disetujui: 0, Ditolak: 0, Diserahkan: 0, Dibatalkan: 0 };
    myReqs.forEach(function(r) {
      if (r.status === 'Disetujui Sebagian') counts.Disetujui += 1;
      else if (counts[r.status] !== undefined) counts[r.status] += 1;
    });

    // Hitung popularitas barang dari RequestItems (tanpa membocorkan data pemohon lain)
    const popMap = {};
    reqDetails.forEach(function(d) {
      popMap[d.item_id] = (popMap[d.item_id] || 0) + toNumber_(d.qty_diminta, 0);
    });

    const popularItems = activeItems
      .filter(function(i) { return i.stok_saat_ini > 0; })
      .sort(function(a, b) { return (popMap[b.id] || 0) - (popMap[a.id] || 0); })
      .slice(0, 8);

    const recentMyReqs = enrichRequests_(myReqs)
      .sort(function(a, b) { return String(b.created_at).localeCompare(String(a.created_at)); })
      .slice(0, 5);

    return {
      role: 'PEMOHON',
      summary: {
        total_permintaan: myReqs.length,
        menunggu: counts.Menunggu,
        disetujui: counts.Disetujui,
        ditolak: counts.Ditolak,
        diserahkan: counts.Diserahkan,
        katalog_tersedia: activeItems.filter(function(i) { return i.stok_saat_ini > 0; }).length
      },
      recent_requests: recentMyReqs,
      popular_items: popularItems
    };
  }

  // ===== DASHBOARD SUPER_ADMIN / ADMIN_GA =====
  const stockIn = readSheetObjects_(SHEETS.STOCK_IN, false);
  const stockOut = readSheetObjects_(SHEETS.STOCK_OUT, false);
  const categories = readSheetObjects_(SHEETS.CATEGORIES, true);
  const depts = readSheetObjects_(SHEETS.DEPARTMENTS, true);
  const auditLogs = readSheetObjects_(SHEETS.AUDIT_LOG, false);

  const currentMonth = Utilities.formatDate(new Date(), TIMEZONE, 'yyyy-MM');

  let totalStok = 0;
  let nilaiPersediaan = 0;
  const lowStockItems = [];

  activeItems.forEach(function(it) {
    totalStok += it.stok_saat_ini;
    nilaiPersediaan += (it.stok_saat_ini * toNumber_(it.harga_satuan, 0));
    if (it.stock_status === 'Menipis' || it.stock_status === 'Habis') {
      lowStockItems.push(it);
    }
  });

  lowStockItems.sort(function(a, b) { return a.stok_saat_ini - b.stok_saat_ini; });

  const pendingRequests = requests.filter(function(r) { return r.status === 'Menunggu'; }).length;

  let masukBulanIni = 0;
  stockIn.forEach(function(r) {
    if (String(r.tanggal).indexOf(currentMonth) === 0) masukBulanIni += toNumber_(r.qty, 0);
  });

  let keluarBulanIni = 0;
  stockOut.forEach(function(r) {
    if (String(r.tanggal).indexOf(currentMonth) === 0) keluarBulanIni += toNumber_(r.qty, 0);
  });

  // Grafik 1: Barang Masuk vs Keluar 6 Bulan Terakhir
  const monthLabels = [];
  const monthKeys = [];
  const nowDate = new Date();
  for (let m = 5; m >= 0; m--) {
    const d = new Date(nowDate.getFullYear(), nowDate.getMonth() - m, 1);
    const key = Utilities.formatDate(d, TIMEZONE, 'yyyy-MM');
    const lbl = Utilities.formatDate(d, TIMEZONE, 'MMM yyyy');
    monthKeys.push(key);
    monthLabels.push(lbl);
  }
  const inByMonth = monthKeys.map(function(k) {
    return stockIn.reduce(function(sum, r) {
      return String(r.tanggal).indexOf(k) === 0 ? sum + toNumber_(r.qty, 0) : sum;
    }, 0);
  });
  const outByMonth = monthKeys.map(function(k) {
    return stockOut.reduce(function(sum, r) {
      return String(r.tanggal).indexOf(k) === 0 ? sum + toNumber_(r.qty, 0) : sum;
    }, 0);
  });

  // Grafik 2: Komposisi Stok per Kategori
  const catStockMap = {};
  activeItems.forEach(function(it) {
    catStockMap[it.kategori_id] = (catStockMap[it.kategori_id] || 0) + it.stok_saat_ini;
  });
  const stockByCategory = categories
    .filter(function(c) { return c.status === 'Aktif' || (catStockMap[c.id] || 0) > 0; })
    .map(function(c) {
      return {
        nama: c.nama_kategori,
        kode: c.kode_kategori,
        warna: c.warna || '#2563EB',
        total_stok: catStockMap[c.id] || 0
      };
    });

  // Grafik 3: Top 10 Barang Paling Sering Diminta
  const itemNameMap = {};
  items.forEach(function(i) { itemNameMap[i.id] = i.nama_barang; });
  const reqQtyByItem = {};
  reqDetails.forEach(function(d) {
    reqQtyByItem[d.item_id] = (reqQtyByItem[d.item_id] || 0) + toNumber_(d.qty_diminta, 0);
  });
  const topRequestedItems = Object.keys(reqQtyByItem)
    .map(function(id) { return { nama: itemNameMap[id] || id, qty: reqQtyByItem[id] }; })
    .sort(function(a, b) { return b.qty - a.qty; })
    .slice(0, 10);

  // Grafik 4: Permintaan per Departemen
  const deptNameMap = {};
  depts.forEach(function(d) { deptNameMap[d.id] = d.nama_departemen; });
  const reqByDeptMap = {};
  requests.forEach(function(r) {
    if (r.status !== 'Dibatalkan') {
      const k = r.departemen_id || 'OTHER';
      reqByDeptMap[k] = (reqByDeptMap[k] || 0) + 1;
    }
  });
  const requestsByDepartment = Object.keys(reqByDeptMap)
    .map(function(id) { return { nama: deptNameMap[id] || 'Lainnya', total: reqByDeptMap[id] }; })
    .sort(function(a, b) { return b.total - a.total; });

  // Aktivitas terbaru (10 entri terakhir dari AuditLog)
  const recentActivities = auditLogs
    .map(cleanRow_)
    .sort(function(a, b) { return String(b.timestamp).localeCompare(String(a.timestamp)); })
    .slice(0, 10);

  return {
    role: user.role,
    summary: {
      total_jenis_barang: activeItems.length,
      total_stok: totalStok,
      barang_menipis: lowStockItems.length,
      barang_habis: activeItems.filter(function(i) { return i.stock_status === 'Habis'; }).length,
      permintaan_menunggu: pendingRequests,
      masuk_bulan_ini: masukBulanIni,
      keluar_bulan_ini: keluarBulanIni,
      nilai_persediaan: nilaiPersediaan
    },
    charts: {
      monthly_flow: { labels: monthLabels, stock_in: inByMonth, stock_out: outByMonth },
      stock_by_category: stockByCategory,
      top_requested_items: topRequestedItems,
      requests_by_department: requestsByDepartment
    },
    low_stock_items: lowStockItems.slice(0, 12),
    recent_activities: recentActivities
  };
}

/**
 * Laporan Kartu Stok per Barang (kronologis Masuk, Keluar, dan Opname beserta saldo berjalan).
 */
function handleStockCardReport_(user, params) {
  const itemId = sanitizeString_(params.item_id, 60);
  if (!itemId) throw createAppError_('Pilih barang terlebih dahulu.', 'VALIDATION_ERROR');

  const startDate = sanitizeString_(params.start_date, 20);
  const endDate = sanitizeString_(params.end_date, 20);

  const items = enrichItems_(readSheetObjects_(SHEETS.ITEMS, false), user.role);
  const item = items.find(function(i) { return i.id === itemId; });
  if (!item) throw createAppError_('Barang tidak ditemukan.', 'NOT_FOUND');

  const maps = buildLookupMaps_();
  const movements = [];

  readSheetObjects_(SHEETS.STOCK_IN, false)
    .filter(function(r) { return r.item_id === itemId; })
    .forEach(function(r) {
      movements.push({
        tanggal: String(r.tanggal),
        timestamp: String(r.created_at || r.tanggal),
        jenis: 'Barang Masuk',
        no_referensi: r.no_transaksi,
        keterangan: (maps.supMap[r.supplier_id] ? 'Supplier: ' + maps.supMap[r.supplier_id] + ' — ' : '') + (r.keterangan || r.no_dokumen || '-'),
        masuk: toNumber_(r.qty, 0),
        keluar: 0,
        petugas: maps.userMap[r.created_by] || r.created_by
      });
    });

  readSheetObjects_(SHEETS.STOCK_OUT, false)
    .filter(function(r) { return r.item_id === itemId; })
    .forEach(function(r) {
      movements.push({
        tanggal: String(r.tanggal),
        timestamp: String(r.created_at || r.tanggal),
        jenis: 'Barang Keluar',
        no_referensi: r.no_transaksi,
        keterangan: 'Penerima: ' + r.penerima + (maps.deptMap[r.departemen_id] ? ' (' + maps.deptMap[r.departemen_id] + ')' : '') + (r.keterangan ? ' — ' + r.keterangan : ''),
        masuk: 0,
        keluar: toNumber_(r.qty, 0),
        petugas: maps.userMap[r.created_by] || r.created_by
      });
    });

  readSheetObjects_(SHEETS.STOCK_ADJUSTMENTS, false)
    .filter(function(r) { return r.item_id === itemId; })
    .forEach(function(r) {
      const sel = toNumber_(r.selisih, 0);
      movements.push({
        tanggal: String(r.tanggal),
        timestamp: String(r.created_at || r.tanggal),
        jenis: 'Stock Opname',
        no_referensi: r.id,
        keterangan: 'Penyesuaian (' + r.stok_sistem + ' → ' + r.stok_fisik + '): ' + r.alasan,
        masuk: sel > 0 ? sel : 0,
        keluar: sel < 0 ? Math.abs(sel) : 0,
        petugas: maps.userMap[r.created_by] || r.created_by
      });
    });

  // Urutkan kronologis dari terlama ke terbaru
  movements.sort(function(a, b) {
    return String(a.timestamp).localeCompare(String(b.timestamp));
  });

  // Hitung saldo berjalan dari saldo awal yang diturunkan mundur dari stok_saat_ini
  const netAll = movements.reduce(function(acc, m) { return acc + m.masuk - m.keluar; }, 0);
  let runningBalance = item.stok_saat_ini - netAll;
  const saldoAwalGlobal = runningBalance;

  const withSaldo = movements.map(function(m) {
    runningBalance += (m.masuk - m.keluar);
    return Object.assign({}, m, { saldo: runningBalance });
  });

  // Terapkan filter periode setelah saldo berjalan dihitung akurat
  const filtered = withSaldo.filter(function(m) {
    if (startDate && m.tanggal < startDate) return false;
    if (endDate && m.tanggal > endDate) return false;
    return true;
  });

  return {
    item: item,
    saldo_awal_terhitung: saldoAwalGlobal,
    saldo_akhir: item.stok_saat_ini,
    movements: filtered
  };
}

/**
 * Laporan Pemakaian per Departemen & Pemakaian per Kategori dalam periode tertentu.
 */
function handleUsageReports_(user, params) {
  const startDate = sanitizeString_(params.start_date, 20);
  const endDate = sanitizeString_(params.end_date, 20);

  let stockOut = readSheetObjects_(SHEETS.STOCK_OUT, false);
  if (startDate) stockOut = stockOut.filter(function(r) { return String(r.tanggal) >= startDate; });
  if (endDate) stockOut = stockOut.filter(function(r) { return String(r.tanggal) <= endDate; });

  const items = readSheetObjects_(SHEETS.ITEMS, false);
  const itemMap = {};
  items.forEach(function(i) { itemMap[i.id] = i; });

  const cats = readSheetObjects_(SHEETS.CATEGORIES, true);
  const catMap = {};
  cats.forEach(function(c) { catMap[c.id] = c; });

  const depts = readSheetObjects_(SHEETS.DEPARTMENTS, true);
  const deptMap = {};
  depts.forEach(function(d) { deptMap[d.id] = d.nama_departemen; });

  const byDept = {};
  const byCat = {};

  stockOut.forEach(function(r) {
    const qty = toNumber_(r.qty, 0);
    const it = itemMap[r.item_id] || {};
    const harga = toNumber_(it.harga_satuan, 0);
    const nilai = qty * harga;

    // Agregasi Departemen
    const dId = r.departemen_id || 'UMUM';
    if (!byDept[dId]) {
      byDept[dId] = {
        departemen_id: dId,
        nama_departemen: deptMap[dId] || 'Umum / Tanpa Departemen',
        jumlah_transaksi: 0,
        total_qty: 0,
        estimasi_nilai: 0
      };
    }
    byDept[dId].jumlah_transaksi += 1;
    byDept[dId].total_qty += qty;
    byDept[dId].estimasi_nilai += nilai;

    // Agregasi Kategori
    const cId = it.kategori_id || 'OTHER';
    const cat = catMap[cId] || {};
    if (!byCat[cId]) {
      byCat[cId] = {
        kategori_id: cId,
        kode_kategori: cat.kode_kategori || '-',
        nama_kategori: cat.nama_kategori || 'Lainnya',
        warna: cat.warna || '#475569',
        jumlah_transaksi: 0,
        total_qty: 0,
        estimasi_nilai: 0
      };
    }
    byCat[cId].jumlah_transaksi += 1;
    byCat[cId].total_qty += qty;
    byCat[cId].estimasi_nilai += nilai;
  });

  const deptList = Object.keys(byDept).map(function(k) { return byDept[k]; })
    .sort(function(a, b) { return b.total_qty - a.total_qty; });
  const catList = Object.keys(byCat).map(function(k) { return byCat[k]; })
    .sort(function(a, b) { return b.total_qty - a.total_qty; });

  return {
    by_department: deptList,
    by_category: catList
  };
}
