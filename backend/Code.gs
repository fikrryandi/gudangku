/**
 * ============================================================================
 * Code.gs — Web App Entry Point & Router (doGet & doPost)
 * Sistem Inventory Gudang GA (General Affairs)
 * ============================================================================
 *
 * Catatan CORS Apps Script:
 * Frontend mengirim request POST dengan header:
 *   Content-Type: text/plain;charset=utf-8
 * dan body berupa JSON string:
 *   { "action": "...", "token": "...", "payload": { ... } }
 * Pendekatan ini menghindari preflight OPTIONS yang tidak didukung Web App Apps Script.
 */

const ROLE_ALL = ['SUPER_ADMIN', 'ADMIN_GA', 'PEMOHON'];
const ROLE_ADMIN = ['SUPER_ADMIN', 'ADMIN_GA'];
const ROLE_SUPER = ['SUPER_ADMIN'];

/**
 * Handler GET untuk pengecekan status server (healthcheck) & query publik ringan (branding login).
 */
function doGet(e) {
  try {
    const params = (e && e.parameter) ? e.parameter : {};
    const action = params.action || 'health';

    if (action === 'health') {
      return jsonResponse_(true, {
        service: 'Sistem Inventory Gudang GA API',
        version: '1.0.0',
        timestamp: nowIso_()
      }, 'API berjalan normal', 'OK');
    }

    if (action === 'public_branding') {
      const settings = getSettingsMap_();
      return jsonResponse_(true, {
        nama_perusahaan: settings.nama_perusahaan || 'Sistem Inventory Gudang GA',
        logo_url: settings.logo_url || '',
        default_theme: settings.default_theme || 'light'
      }, 'OK', 'OK');
    }

    // Dukung GET terautentikasi untuk query sederhana jika dipanggil langsung
    return dispatchAction_(action, params.token || '', params);
  } catch (err) {
    return handleException_(err);
  }
}

/**
 * Handler POST utama untuk seluruh aksi aplikasi.
 */
function doPost(e) {
  try {
    if (!e || !e.postData || !e.postData.contents) {
      throw createAppError_('Body request kosong.', 'EMPTY_BODY');
    }

    let body;
    try {
      body = JSON.parse(e.postData.contents);
    } catch (parseErr) {
      throw createAppError_('Format JSON request tidak valid.', 'INVALID_JSON');
    }

    const action = sanitizeString_(body.action, 60);
    const token = sanitizeString_(body.token, 120);
    const payload = body.payload || {};

    if (!action) {
      throw createAppError_('Parameter "action" wajib diisi.', 'MISSING_ACTION');
    }

    return dispatchAction_(action, token, payload);
  } catch (err) {
    return handleException_(err);
  }
}

/**
 * Router terpusat dengan penegakan autentikasi & RBAC (Role-Based Access Control) di BACKEND.
 */
function dispatchAction_(action, token, payload) {
  // === ENDPOINT PUBLIK (TANPA TOKEN) ===
  if (action === 'login') {
    const data = handleLogin_(payload);
    return jsonResponse_(true, data, 'Login berhasil.', 'OK');
  }
  if (action === 'public_branding') {
    const settings = getSettingsMap_();
    return jsonResponse_(true, {
      nama_perusahaan: settings.nama_perusahaan || 'Sistem Inventory Gudang GA',
      logo_url: settings.logo_url || '',
      default_theme: settings.default_theme || 'light'
    }, 'OK', 'OK');
  }
  if (action === 'logout') {
    const data = handleLogout_(token);
    return jsonResponse_(true, data, 'Logout berhasil.', 'OK');
  }

  // === ENDPOINT SEMUA ROLE TERAUTENTIKASI ===
  if (action === 'me') {
    const user = requireAuth_(token, ROLE_ALL);
    return jsonResponse_(true, handleGetMe_(user), 'OK', 'OK');
  }
  if (action === 'change_password') {
    const user = requireAuth_(token, ROLE_ALL);
    return jsonResponse_(true, handleChangePassword_(user, payload), 'Password berhasil diperbarui.', 'OK');
  }
  if (action === 'update_profile') {
    const user = requireAuth_(token, ROLE_ALL);
    return jsonResponse_(true, handleUpdateProfile_(user, payload), 'Profil berhasil diperbarui.', 'OK');
  }
  if (action === 'bootstrap_master') {
    const user = requireAuth_(token, ROLE_ALL);
    return jsonResponse_(true, handleGetBootstrapMaster_(user), 'OK', 'OK');
  }
  if (action === 'dashboard') {
    const user = requireAuth_(token, ROLE_ALL);
    return jsonResponse_(true, handleGetDashboard_(user), 'OK', 'OK');
  }
  if (action === 'list_categories') {
    const user = requireAuth_(token, ROLE_ALL);
    return jsonResponse_(true, handleListCategories_(user), 'OK', 'OK');
  }
  if (action === 'list_items') {
    const user = requireAuth_(token, ROLE_ALL);
    return jsonResponse_(true, handleListItems_(user, payload), 'OK', 'OK');
  }
  if (action === 'list_requests') {
    const user = requireAuth_(token, ROLE_ALL);
    return jsonResponse_(true, handleListRequests_(user, payload), 'OK', 'OK');
  }
  if (action === 'create_request') {
    const user = requireAuth_(token, ROLE_ALL);
    return jsonResponse_(true, handleCreateRequest_(user, payload), 'Permintaan berhasil diajukan.', 'CREATED');
  }
  if (action === 'cancel_request') {
    const user = requireAuth_(token, ROLE_ALL);
    return jsonResponse_(true, handleCancelRequest_(user, payload), 'Permintaan berhasil dibatalkan.', 'OK');
  }
  if (action === 'list_notifications') {
    const user = requireAuth_(token, ROLE_ALL);
    return jsonResponse_(true, handleListNotifications_(user), 'OK', 'OK');
  }
  if (action === 'mark_notification_read') {
    const user = requireAuth_(token, ROLE_ALL);
    return jsonResponse_(true, handleMarkNotificationRead_(user, payload), 'Notifikasi ditandai dibaca.', 'OK');
  }

  // === ENDPOINT ADMIN GA & SUPER ADMIN ===
  if (action === 'save_category') {
    const user = requireAuth_(token, ROLE_ADMIN);
    return jsonResponse_(true, handleSaveCategory_(user, payload), 'Kategori berhasil disimpan.', 'OK');
  }
  if (action === 'delete_category') {
    const user = requireAuth_(token, ROLE_ADMIN);
    const res = handleDeleteCategory_(user, payload);
    return jsonResponse_(true, res, res.message || 'Kategori diperbarui.', 'OK');
  }
  if (action === 'save_unit') {
    const user = requireAuth_(token, ROLE_ADMIN);
    return jsonResponse_(true, handleSaveUnit_(user, payload), 'Satuan berhasil disimpan.', 'OK');
  }
  if (action === 'delete_unit') {
    const user = requireAuth_(token, ROLE_ADMIN);
    return jsonResponse_(true, handleDeleteUnit_(user, payload), 'Satuan berhasil dihapus/dinonaktifkan.', 'OK');
  }
  if (action === 'save_supplier') {
    const user = requireAuth_(token, ROLE_ADMIN);
    return jsonResponse_(true, handleSaveSupplier_(user, payload), 'Supplier berhasil disimpan.', 'OK');
  }
  if (action === 'delete_supplier') {
    const user = requireAuth_(token, ROLE_ADMIN);
    return jsonResponse_(true, handleDeleteSupplier_(user, payload), 'Supplier berhasil dihapus/dinonaktifkan.', 'OK');
  }
  if (action === 'create_item') {
    const user = requireAuth_(token, ROLE_ADMIN);
    return jsonResponse_(true, handleCreateItem_(user, payload), 'Barang berhasil ditambahkan.', 'CREATED');
  }
  if (action === 'update_item') {
    const user = requireAuth_(token, ROLE_ADMIN);
    return jsonResponse_(true, handleUpdateItem_(user, payload), 'Data barang berhasil diperbarui.', 'OK');
  }
  if (action === 'delete_item') {
    const user = requireAuth_(token, ROLE_ADMIN);
    const res = handleDeleteItem_(user, payload);
    return jsonResponse_(true, res, res.message || 'Barang diperbarui.', 'OK');
  }
  if (action === 'bulk_import_items') {
    const user = requireAuth_(token, ROLE_ADMIN);
    const res = handleBulkImportItems_(user, payload);
    return jsonResponse_(true, res, 'Import selesai: ' + res.imported + ' berhasil, ' + res.failed + ' gagal.', 'OK');
  }
  if (action === 'list_stock_in') {
    const user = requireAuth_(token, ROLE_ADMIN);
    return jsonResponse_(true, handleListStockIn_(user, payload), 'OK', 'OK');
  }
  if (action === 'create_stock_in') {
    const user = requireAuth_(token, ROLE_ADMIN);
    return jsonResponse_(true, handleCreateStockIn_(user, payload), 'Barang masuk berhasil dicatat.', 'CREATED');
  }
  if (action === 'list_stock_out') {
    const user = requireAuth_(token, ROLE_ADMIN);
    return jsonResponse_(true, handleListStockOut_(user, payload), 'OK', 'OK');
  }
  if (action === 'create_stock_out') {
    const user = requireAuth_(token, ROLE_ADMIN);
    return jsonResponse_(true, handleCreateStockOut_(user, payload), 'Barang keluar berhasil dicatat.', 'CREATED');
  }
  if (action === 'list_adjustments') {
    const user = requireAuth_(token, ROLE_ADMIN);
    return jsonResponse_(true, handleListAdjustments_(user, payload), 'OK', 'OK');
  }
  if (action === 'create_adjustment') {
    const user = requireAuth_(token, ROLE_ADMIN);
    return jsonResponse_(true, handleCreateAdjustment_(user, payload), 'Stock opname berhasil disimpan.', 'CREATED');
  }
  if (action === 'process_request') {
    const user = requireAuth_(token, ROLE_ADMIN);
    return jsonResponse_(true, handleProcessRequest_(user, payload), 'Permintaan berhasil diproses.', 'OK');
  }
  if (action === 'deliver_request') {
    const user = requireAuth_(token, ROLE_ADMIN);
    return jsonResponse_(true, handleDeliverRequest_(user, payload), 'Barang berhasil ditandai diserahkan.', 'OK');
  }
  if (action === 'report_stock_card') {
    const user = requireAuth_(token, ROLE_ADMIN);
    return jsonResponse_(true, handleStockCardReport_(user, payload), 'OK', 'OK');
  }
  if (action === 'report_usage') {
    const user = requireAuth_(token, ROLE_ADMIN);
    return jsonResponse_(true, handleUsageReports_(user, payload), 'OK', 'OK');
  }

  // === ENDPOINT KHUSUS SUPER ADMIN ===
  if (action === 'save_location') {
    const user = requireAuth_(token, ROLE_SUPER);
    return jsonResponse_(true, handleSaveLocation_(user, payload), 'Lokasi berhasil disimpan.', 'OK');
  }
  if (action === 'delete_location') {
    const user = requireAuth_(token, ROLE_SUPER);
    return jsonResponse_(true, handleDeleteLocation_(user, payload), 'Lokasi berhasil dihapus/dinonaktifkan.', 'OK');
  }
  if (action === 'save_department') {
    const user = requireAuth_(token, ROLE_SUPER);
    return jsonResponse_(true, handleSaveDepartment_(user, payload), 'Departemen berhasil disimpan.', 'OK');
  }
  if (action === 'delete_department') {
    const user = requireAuth_(token, ROLE_SUPER);
    return jsonResponse_(true, handleDeleteDepartment_(user, payload), 'Departemen berhasil dihapus/dinonaktifkan.', 'OK');
  }
  if (action === 'list_users') {
    const user = requireAuth_(token, ROLE_SUPER);
    return jsonResponse_(true, handleListUsers_(user), 'OK', 'OK');
  }
  if (action === 'create_user') {
    const user = requireAuth_(token, ROLE_SUPER);
    return jsonResponse_(true, handleCreateUser_(user, payload), 'Pengguna baru berhasil ditambahkan.', 'CREATED');
  }
  if (action === 'update_user') {
    const user = requireAuth_(token, ROLE_SUPER);
    return jsonResponse_(true, handleUpdateUser_(user, payload), 'Data pengguna berhasil diperbarui.', 'OK');
  }
  if (action === 'reset_user_password') {
    const user = requireAuth_(token, ROLE_SUPER);
    return jsonResponse_(true, handleResetUserPassword_(user, payload), 'Password pengguna berhasil direset.', 'OK');
  }
  if (action === 'delete_user') {
    const user = requireAuth_(token, ROLE_SUPER);
    return jsonResponse_(true, handleDeleteUser_(user, payload), 'Pengguna berhasil dinonaktifkan.', 'OK');
  }
  if (action === 'get_settings') {
    const user = requireAuth_(token, ROLE_SUPER);
    return jsonResponse_(true, handleGetSettings_(user), 'OK', 'OK');
  }
  if (action === 'update_settings') {
    const user = requireAuth_(token, ROLE_SUPER);
    return jsonResponse_(true, handleUpdateSettings_(user, payload), 'Pengaturan sistem berhasil disimpan.', 'OK');
  }
  if (action === 'list_audit_logs') {
    const user = requireAuth_(token, ROLE_SUPER);
    return jsonResponse_(true, handleListAuditLogs_(user, payload), 'OK', 'OK');
  }

  throw createAppError_('Aksi tidak dikenali: ' + action, 'UNKNOWN_ACTION');
}

/**
 * Penanganan error terpusat agar respons selalu berformat JSON seragam.
 */
function handleException_(err) {
  const code = (err && err.appCode) ? err.appCode : 'INTERNAL_ERROR';
  const msg = (err && err.message) ? err.message : 'Terjadi kesalahan pada server.';
  console.error('API Error [' + code + ']:', err);
  return jsonResponse_(false, null, msg, code);
}
