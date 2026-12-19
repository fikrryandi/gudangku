/**
 * ============================================================================
 * Auth.gs — Autentikasi, Hashing SHA-256 + Salt, Sesi Token, Lockout, RBAC & User CRUD
 * ============================================================================
 */

const MAX_FAILED_LOGIN = 5;
const LOCKOUT_MINUTES = 15;

/**
 * Menghasilkan salt acak unik per pengguna.
 */
function generateSalt_() {
  return Utilities.getUuid().replace(/-/g, '') + String(new Date().getTime());
}

/**
 * Menghasilkan hash SHA-256 hex dari (salt + ':' + password).
 */
function hashPassword_(password, salt) {
  const digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    String(salt) + ':' + String(password),
    Utilities.Charset.UTF_8
  );
  return digest.map(function(b) {
    const v = b < 0 ? b + 256 : b;
    return ('0' + v.toString(16)).slice(-2);
  }).join('');
}

/**
 * Validasi kompleksitas password minimal 8 karakter dengan huruf dan angka.
 */
function validatePasswordStrength_(password) {
  const pwd = String(password || '');
  if (pwd.length < 8) {
    throw createAppError_('Password minimal 8 karakter.', 'WEAK_PASSWORD');
  }
  if (!/[A-Za-z]/.test(pwd) || !/[0-9]/.test(pwd)) {
    throw createAppError_('Password harus mengandung minimal 1 huruf dan 1 angka.', 'WEAK_PASSWORD');
  }
}

/**
 * Menghapus field sensitif dari objek user sebelum dikembalikan ke frontend.
 */
function sanitizeUserPublic_(user, deptMap) {
  if (!user) return null;
  const depName = deptMap && deptMap[user.departemen_id] ? deptMap[user.departemen_id] : '';
  return {
    id: user.id,
    nama_lengkap: user.nama_lengkap,
    username: user.username,
    email: user.email,
    role: user.role,
    departemen_id: user.departemen_id || '',
    nama_departemen: depName,
    no_hp: user.no_hp || '',
    foto_url: user.foto_url || '',
    status: user.status,
    must_change_password: toBool_(user.must_change_password),
    failed_login: toNumber_(user.failed_login, 0),
    locked_until: user.locked_until || '',
    last_login: user.last_login || '',
    created_at: user.created_at || '',
    updated_at: user.updated_at || ''
  };
}

/**
 * Membangun map departemen_id -> nama_departemen.
 */
function getDepartmentNameMap_() {
  const depts = readSheetObjects_(SHEETS.DEPARTMENTS, true);
  const map = {};
  depts.forEach(function(d) { map[d.id] = d.nama_departemen; });
  return map;
}

/**
 * Login dengan username atau email + password.
 * Menerapkan rate limit / kunci akun 15 menit setelah 5x gagal login.
 */
function handleLogin_(payload) {
  const identifier = sanitizeString_(payload.username || payload.identifier, 120).toLowerCase();
  const password = String(payload.password || '');

  if (!identifier || !password) {
    throw createAppError_('Username/Email dan password wajib diisi.', 'VALIDATION_ERROR');
  }

  return withScriptLock_(function() {
    const users = readSheetObjects_(SHEETS.USERS, false);
    const user = users.find(function(u) {
      return String(u.username).toLowerCase() === identifier ||
             String(u.email).toLowerCase() === identifier;
    });

    if (!user) {
      throw createAppError_('Username/email atau password salah.', 'INVALID_CREDENTIALS');
    }

    if (user.status !== 'Aktif') {
      throw createAppError_('Akun Anda dinonaktifkan. Hubungi Super Admin.', 'ACCOUNT_INACTIVE');
    }

    // Cek apakah akun sedang terkunci
    const nowMs = new Date().getTime();
    if (user.locked_until) {
      const lockMs = new Date(user.locked_until).getTime();
      if (!isNaN(lockMs) && lockMs > nowMs) {
        const sisaMenit = Math.ceil((lockMs - nowMs) / 60000);
        throw createAppError_(
          'Akun terkunci sementara karena terlalu banyak percobaan login gagal. Coba lagi dalam ' + sisaMenit + ' menit.',
          'ACCOUNT_LOCKED'
        );
      }
    }

    const computedHash = hashPassword_(password, user.salt);
    if (computedHash !== user.password_hash) {
      const failed = toNumber_(user.failed_login, 0) + 1;
      user.failed_login = failed;
      if (failed >= MAX_FAILED_LOGIN) {
        const unlockDate = new Date(nowMs + LOCKOUT_MINUTES * 60 * 1000);
        user.locked_until = Utilities.formatDate(unlockDate, TIMEZONE, "yyyy-MM-dd'T'HH:mm:ss'+07:00'");
      }
      user.updated_at = nowIso_();
      updateRowObject_(SHEETS.USERS, user._rowIndex, user);

      if (failed >= MAX_FAILED_LOGIN) {
        throw createAppError_(
          'Terlalu banyak percobaan gagal (' + MAX_FAILED_LOGIN + 'x). Akun dikunci selama ' + LOCKOUT_MINUTES + ' menit.',
          'ACCOUNT_LOCKED'
        );
      }
      throw createAppError_(
        'Username/email atau password salah. Sisa percobaan: ' + (MAX_FAILED_LOGIN - failed) + '.',
        'INVALID_CREDENTIALS'
      );
    }

    // Login berhasil: reset failed_login & locked_until, catat last_login
    const nowStr = nowIso_();
    user.failed_login = 0;
    user.locked_until = '';
    user.last_login = nowStr;
    user.updated_at = nowStr;
    updateRowObject_(SHEETS.USERS, user._rowIndex, user);

    // Bersihkan sesi lama yang sudah kadaluarsa (housekeeping ringan)
    cleanupExpiredSessions_();

    // Terbitkan token sesi baru
    const settings = getSettingsMap_();
    const sessionHours = Math.max(1, toNumber_(settings.session_hours, 8));
    const expiresDate = new Date(nowMs + sessionHours * 3600 * 1000);
    const expiresIso = Utilities.formatDate(expiresDate, TIMEZONE, "yyyy-MM-dd'T'HH:mm:ss'+07:00'");
    const token = Utilities.getUuid() + '-' + Utilities.getUuid().substring(0, 8);

    appendRowObject_(SHEETS.SESSIONS, {
      token: token,
      user_id: user.id,
      role: user.role,
      expires_at: expiresIso,
      created_at: nowStr
    });

    writeAuditLog_(user, 'LOGIN', 'Users', user.id, null, { username: user.username, role: user.role });

    const deptMap = getDepartmentNameMap_();
    return {
      token: token,
      expires_at: expiresIso,
      user: sanitizeUserPublic_(user, deptMap),
      settings: {
        nama_perusahaan: settings.nama_perusahaan || 'Inventory Gudang GA',
        logo_url: settings.logo_url || '',
        default_stok_minimum: toNumber_(settings.default_stok_minimum, 5),
        default_theme: settings.default_theme || 'light'
      }
    };
  });
}

/**
 * Menghapus sesi-sesi yang sudah melewati expires_at.
 */
function cleanupExpiredSessions_() {
  try {
    const sessions = readSheetObjects_(SHEETS.SESSIONS, false);
    const nowMs = new Date().getTime();
    // Hapus dari baris paling bawah agar index tidak bergeser
    for (let i = sessions.length - 1; i >= 0; i--) {
      const expMs = new Date(sessions[i].expires_at).getTime();
      if (isNaN(expMs) || expMs < nowMs) {
        deleteRowByIndex_(SHEETS.SESSIONS, sessions[i]._rowIndex);
      }
    }
  } catch (e) {
    console.error('cleanupExpiredSessions_ error:', e);
  }
}

/**
 * Middleware verifikasi token & otorisasi role di BACKEND.
 * @param {string} token
 * @param {string[]|null} allowedRoles - jika diisi, hanya role dalam array yang diizinkan
 * @returns {Object} objek user lengkap (termasuk _rowIndex)
 */
function requireAuth_(token, allowedRoles) {
  if (!token) {
    throw createAppError_('Sesi tidak ditemukan. Silakan login terlebih dahulu.', 'UNAUTHORIZED');
  }

  const sessions = readSheetObjects_(SHEETS.SESSIONS, false);
  const session = sessions.find(function(s) { return String(s.token) === String(token); });
  if (!session) {
    throw createAppError_('Sesi tidak valid atau sudah berakhir. Silakan login kembali.', 'SESSION_INVALID');
  }

  const expMs = new Date(session.expires_at).getTime();
  if (isNaN(expMs) || expMs < new Date().getTime()) {
    try { deleteRowByIndex_(SHEETS.SESSIONS, session._rowIndex); } catch (e) {}
    throw createAppError_('Sesi Anda telah kadaluarsa. Silakan login kembali.', 'SESSION_EXPIRED');
  }

  const users = readSheetObjects_(SHEETS.USERS, false);
  const user = users.find(function(u) { return u.id === session.user_id; });
  if (!user || user.status !== 'Aktif') {
    throw createAppError_('Akun pengguna tidak aktif atau tidak ditemukan.', 'ACCOUNT_INACTIVE');
  }

  if (allowedRoles && allowedRoles.length > 0 && allowedRoles.indexOf(user.role) === -1) {
    throw createAppError_('Anda tidak memiliki hak akses untuk fitur ini.', 'FORBIDDEN');
  }

  return user;
}

/**
 * Logout — menghapus token sesi dari sheet Sessions.
 */
function handleLogout_(token) {
  if (!token) return { logged_out: true };
  const sessions = readSheetObjects_(SHEETS.SESSIONS, false);
  const session = sessions.find(function(s) { return String(s.token) === String(token); });
  if (session) {
    deleteRowByIndex_(SHEETS.SESSIONS, session._rowIndex);
  }
  return { logged_out: true };
}

/**
 * Mengambil profil & pengaturan publik untuk sesi aktif.
 */
function handleGetMe_(user) {
  const settings = getSettingsMap_();
  const deptMap = getDepartmentNameMap_();
  return {
    user: sanitizeUserPublic_(user, deptMap),
    settings: {
      nama_perusahaan: settings.nama_perusahaan || 'Inventory Gudang GA',
      logo_url: settings.logo_url || '',
      default_stok_minimum: toNumber_(settings.default_stok_minimum, 5),
      default_theme: settings.default_theme || 'light'
    }
  };
}

/**
 * Ganti password sendiri (semua role, termasuk paksa ganti password pertama kali).
 */
function handleChangePassword_(user, payload) {
  const oldPassword = String(payload.old_password || '');
  const newPassword = String(payload.new_password || '');

  if (!oldPassword || !newPassword) {
    throw createAppError_('Password lama dan password baru wajib diisi.', 'VALIDATION_ERROR');
  }

  const computedOld = hashPassword_(oldPassword, user.salt);
  if (computedOld !== user.password_hash) {
    throw createAppError_('Password lama tidak sesuai.', 'INVALID_PASSWORD');
  }

  if (oldPassword === newPassword) {
    throw createAppError_('Password baru tidak boleh sama dengan password lama.', 'VALIDATION_ERROR');
  }

  validatePasswordStrength_(newPassword);

  const newSalt = generateSalt_();
  user.salt = newSalt;
  user.password_hash = hashPassword_(newPassword, newSalt);
  user.must_change_password = false;
  user.updated_at = nowIso_();
  updateRowObject_(SHEETS.USERS, user._rowIndex, user);

  writeAuditLog_(user, 'CHANGE_PASSWORD', 'Users', user.id, null, { changed: true });
  return { updated: true, must_change_password: false };
}

/**
 * Update profil sendiri (nama lengkap, no HP, foto profil).
 */
function handleUpdateProfile_(user, payload) {
  const oldData = cleanRow_(user);
  const nama = sanitizeString_(payload.nama_lengkap, 100);
  if (!nama) {
    throw createAppError_('Nama lengkap wajib diisi.', 'VALIDATION_ERROR');
  }

  user.nama_lengkap = nama;
  user.no_hp = sanitizeString_(payload.no_hp, 30);

  if (payload.foto_base64) {
    // Hapus foto lama jika ada di Drive
    const oldFileId = extractDriveFileId_(user.foto_url);
    const uploaded = uploadImageToDrive_(
      payload.foto_base64,
      payload.foto_mime || 'image/jpeg',
      'Foto Profil',
      'USR-' + user.username,
      oldFileId
    );
    user.foto_url = uploaded.url;
  }

  user.updated_at = nowIso_();
  updateRowObject_(SHEETS.USERS, user._rowIndex, user);
  writeAuditLog_(user, 'UPDATE_PROFILE', 'Users', user.id, oldData, cleanRow_(user));

  const deptMap = getDepartmentNameMap_();
  return sanitizeUserPublic_(user, deptMap);
}

/**
 * [SUPER_ADMIN] Daftar seluruh pengguna.
 */
function handleListUsers_(currentUser) {
  const users = readSheetObjects_(SHEETS.USERS, false);
  const deptMap = getDepartmentNameMap_();
  return users.map(function(u) { return sanitizeUserPublic_(u, deptMap); });
}

/**
 * [SUPER_ADMIN] Tambah pengguna baru.
 */
function handleCreateUser_(currentUser, payload) {
  const nama = sanitizeString_(payload.nama_lengkap, 100);
  const username = sanitizeString_(payload.username, 50).toLowerCase();
  const email = sanitizeString_(payload.email, 120).toLowerCase();
  const role = sanitizeString_(payload.role, 20);
  const password = String(payload.password || '');

  if (!nama || !username || !email || !password) {
    throw createAppError_('Nama, username, email, dan password wajib diisi.', 'VALIDATION_ERROR');
  }
  if (!/^[a-z0-9._-]{3,30}$/.test(username)) {
    throw createAppError_('Username hanya boleh huruf kecil, angka, titik, garis bawah, atau strip (3-30 karakter).', 'VALIDATION_ERROR');
  }
  if (['SUPER_ADMIN', 'ADMIN_GA', 'PEMOHON'].indexOf(role) === -1) {
    throw createAppError_('Role tidak valid.', 'VALIDATION_ERROR');
  }
  validatePasswordStrength_(password);

  return withScriptLock_(function() {
    const users = readSheetObjects_(SHEETS.USERS, false);
    const dup = users.find(function(u) {
      return String(u.username).toLowerCase() === username || String(u.email).toLowerCase() === email;
    });
    if (dup) {
      throw createAppError_('Username atau email sudah digunakan oleh pengguna lain.', 'DUPLICATE_USER');
    }

    const salt = generateSalt_();
    const now = nowIso_();
    const newUser = {
      id: generateId_('USR'),
      nama_lengkap: nama,
      username: username,
      email: email,
      password_hash: hashPassword_(password, salt),
      salt: salt,
      role: role,
      departemen_id: sanitizeString_(payload.departemen_id, 40),
      no_hp: sanitizeString_(payload.no_hp, 30),
      foto_url: '',
      status: payload.status === 'Nonaktif' ? 'Nonaktif' : 'Aktif',
      must_change_password: payload.must_change_password !== false,
      failed_login: 0,
      locked_until: '',
      last_login: '',
      created_at: now,
      updated_at: now
    };

    appendRowObject_(SHEETS.USERS, newUser);
    writeAuditLog_(currentUser, 'CREATE', 'Users', newUser.id, null, newUser);

    const deptMap = getDepartmentNameMap_();
    return sanitizeUserPublic_(newUser, deptMap);
  });
}

/**
 * [SUPER_ADMIN] Ubah data pengguna (nama, email, role, departemen, status, buka kunci akun).
 */
function handleUpdateUser_(currentUser, payload) {
  const userId = sanitizeString_(payload.id, 60);
  if (!userId) throw createAppError_('ID pengguna wajib diisi.', 'VALIDATION_ERROR');

  return withScriptLock_(function() {
    const users = readSheetObjects_(SHEETS.USERS, false);
    const target = users.find(function(u) { return u.id === userId; });
    if (!target) throw createAppError_('Pengguna tidak ditemukan.', 'NOT_FOUND');

    const oldData = cleanRow_(target);
    const nama = sanitizeString_(payload.nama_lengkap, 100);
    const email = sanitizeString_(payload.email, 120).toLowerCase();
    const role = sanitizeString_(payload.role, 20);

    if (!nama || !email) throw createAppError_('Nama dan email wajib diisi.', 'VALIDATION_ERROR');
    if (['SUPER_ADMIN', 'ADMIN_GA', 'PEMOHON'].indexOf(role) === -1) {
      throw createAppError_('Role tidak valid.', 'VALIDATION_ERROR');
    }

    // Cegah Super Admin menonaktifkan atau menurunkan role dirinya sendiri
    if (target.id === currentUser.id) {
      if (payload.status === 'Nonaktif') {
        throw createAppError_('Anda tidak dapat menonaktifkan akun Anda sendiri.', 'SELF_ACTION_DENIED');
      }
      if (role !== 'SUPER_ADMIN') {
        throw createAppError_('Anda tidak dapat mengubah role akun Anda sendiri.', 'SELF_ACTION_DENIED');
      }
    }

    const dupEmail = users.find(function(u) {
      return u.id !== target.id && String(u.email).toLowerCase() === email;
    });
    if (dupEmail) throw createAppError_('Email sudah digunakan oleh pengguna lain.', 'DUPLICATE_USER');

    target.nama_lengkap = nama;
    target.email = email;
    target.role = role;
    target.departemen_id = sanitizeString_(payload.departemen_id, 40);
    target.no_hp = sanitizeString_(payload.no_hp, 30);
    target.status = payload.status === 'Nonaktif' ? 'Nonaktif' : 'Aktif';
    if (payload.unlock_account) {
      target.failed_login = 0;
      target.locked_until = '';
    }
    target.updated_at = nowIso_();

    updateRowObject_(SHEETS.USERS, target._rowIndex, target);
    writeAuditLog_(currentUser, 'UPDATE', 'Users', target.id, oldData, cleanRow_(target));

    const deptMap = getDepartmentNameMap_();
    return sanitizeUserPublic_(target, deptMap);
  });
}

/**
 * [SUPER_ADMIN] Reset password pengguna lain dan paksa ganti saat login berikutnya.
 */
function handleResetUserPassword_(currentUser, payload) {
  const userId = sanitizeString_(payload.id, 60);
  const newPassword = String(payload.new_password || '');
  if (!userId || !newPassword) {
    throw createAppError_('ID pengguna dan password baru wajib diisi.', 'VALIDATION_ERROR');
  }
  validatePasswordStrength_(newPassword);

  const users = readSheetObjects_(SHEETS.USERS, false);
  const target = users.find(function(u) { return u.id === userId; });
  if (!target) throw createAppError_('Pengguna tidak ditemukan.', 'NOT_FOUND');

  const newSalt = generateSalt_();
  target.salt = newSalt;
  target.password_hash = hashPassword_(newPassword, newSalt);
  target.must_change_password = true;
  target.failed_login = 0;
  target.locked_until = '';
  target.updated_at = nowIso_();

  updateRowObject_(SHEETS.USERS, target._rowIndex, target);
  writeAuditLog_(currentUser, 'RESET_PASSWORD', 'Users', target.id, null, { reset_by: currentUser.username });
  createNotification_(target.id, 'Password Direset', 'Password akun Anda telah direset oleh Super Admin. Silakan ganti password saat login.');
  return { reset: true };
}

/**
 * [SUPER_ADMIN] Soft delete / nonaktifkan pengguna.
 */
function handleDeleteUser_(currentUser, payload) {
  const userId = sanitizeString_(payload.id, 60);
  if (userId === currentUser.id) {
    throw createAppError_('Anda tidak dapat menghapus akun Anda sendiri.', 'SELF_ACTION_DENIED');
  }
  const users = readSheetObjects_(SHEETS.USERS, false);
  const target = users.find(function(u) { return u.id === userId; });
  if (!target) throw createAppError_('Pengguna tidak ditemukan.', 'NOT_FOUND');

  const oldData = cleanRow_(target);
  target.status = 'Nonaktif';
  target.updated_at = nowIso_();
  updateRowObject_(SHEETS.USERS, target._rowIndex, target);
  writeAuditLog_(currentUser, 'DEACTIVATE', 'Users', target.id, oldData, cleanRow_(target));
  return { id: target.id, status: 'Nonaktif' };
}
