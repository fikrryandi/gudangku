/**
 * ============================================================================
 * Drive.gs — Integrasi Google Drive untuk Penyimpanan Gambar & Bukti Transaksi
 * ============================================================================
 *
 * CATATAN FORMAT URL GAMBAR GOOGLE DRIVE:
 * Kita menggunakan format thumbnail resmi:
 *   https://drive.google.com/thumbnail?id=FILE_ID&sz=w800
 * Alasan:
 *   Format lama `https://drive.google.com/uc?export=view&id=FILE_ID` sejak 2024
 *   sering diblokir browser modern karena third-party cookie / CORS redirect.
 *   Endpoint `/thumbnail?id=FILE_ID&sz=w800` tetap bekerja stabil langsung di tag <img>
 *   dengan resolusi tajam 800px dan waktu muat cepat.
 */

const ALLOWED_IMAGE_MIMES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const MAX_UPLOAD_BYTES = 2.5 * 1024 * 1024; // toleransi 2.5 MB setelah kompresi klien (target 2 MB)

const DRIVE_SUBFOLDERS = {
  'Foto Barang': 'drive_foto_barang_id',
  'Bukti Barang Masuk': 'drive_bukti_masuk_id',
  'Bukti Serah Terima': 'drive_bukti_serah_id',
  'Foto Profil': 'drive_foto_profil_id',
  'Logo': 'drive_logo_id'
};

/**
 * Memastikan folder induk "Inventory GA" dan 5 subfolder tersedia di Google Drive.
 */
function ensureDriveFolders_() {
  const rootName = 'Inventory GA';
  let rootFolder = null;
  const iter = DriveApp.getFoldersByName(rootName);
  if (iter.hasNext()) {
    rootFolder = iter.next();
  } else {
    rootFolder = DriveApp.createFolder(rootName);
  }

  const getOrCreateSub = function(name) {
    const subIter = rootFolder.getFoldersByName(name);
    if (subIter.hasNext()) return subIter.next();
    return rootFolder.createFolder(name);
  };

  return {
    root: rootFolder.getId(),
    fotoBarang: getOrCreateSub('Foto Barang').getId(),
    buktiMasuk: getOrCreateSub('Bukti Barang Masuk').getId(),
    buktiSerah: getOrCreateSub('Bukti Serah Terima').getId(),
    fotoProfil: getOrCreateSub('Foto Profil').getId(),
    logo: getOrCreateSub('Logo').getId()
  };
}

/**
 * Mengambil objek Folder Drive berdasarkan nama subfolder.
 */
function getTargetDriveFolder_(subfolderName) {
  const settingsKey = DRIVE_SUBFOLDERS[subfolderName];
  if (!settingsKey) {
    throw createAppError_('Subfolder Drive tidak valid: ' + subfolderName, 'INVALID_FOLDER');
  }
  const settings = getSettingsMap_();
  let folderId = settings[settingsKey];

  if (folderId) {
    try {
      return DriveApp.getFolderById(folderId);
    } catch (e) {
      // Folder mungkin terhapus manual, buat ulang otomatis
    }
  }

  const recreated = ensureDriveFolders_();
  const mapKey = {
    'Foto Barang': recreated.fotoBarang,
    'Bukti Barang Masuk': recreated.buktiMasuk,
    'Bukti Serah Terima': recreated.buktiSerah,
    'Foto Profil': recreated.fotoProfil,
    'Logo': recreated.logo
  };
  return DriveApp.getFolderById(mapKey[subfolderName]);
}

/**
 * Ekstrak File ID dari URL Drive thumbnail atau URL Drive standar.
 */
function extractDriveFileId_(url) {
  if (!url) return '';
  const match = String(url).match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (match && match[1]) return match[1];
  const matchPath = String(url).match(/\/d\/([a-zA-Z0-9_-]+)/);
  return matchPath && matchPath[1] ? matchPath[1] : '';
}

/**
 * Menghasilkan URL tampilan publik untuk tag <img>.
 */
function buildDriveImageUrl_(fileId) {
  return 'https://drive.google.com/thumbnail?id=' + fileId + '&sz=w800';
}

/**
 * Memindahkan file gambar lama ke Trash saat diganti.
 */
function trashDriveFileSafe_(fileId) {
  if (!fileId) return;
  try {
    const file = DriveApp.getFileById(String(fileId));
    file.setTrashed(true);
  } catch (e) {
    console.warn('Gagal memindahkan file lama ke trash:', fileId, e);
  }
}

/**
 * Decode gambar Base64 dari frontend, validasi tipe & ukuran, simpan ke Google Drive,
 * atur izin ANYONE_WITH_LINK + VIEW, dan hapus file lama jika disediakan.
 *
 * @param {string} base64Input - string base64 (boleh dengan prefix data:image/...;base64,)
 * @param {string} mimeType - tipe MIME (image/jpeg, image/png, image/webp)
 * @param {string} subfolderName - salah satu key DRIVE_SUBFOLDERS
 * @param {string} filePrefix - awalan nama file (misal kode barang)
 * @param {string} oldFileId - opsional File ID lama untuk di-trash
 * @returns {{ file_id: string, url: string, file_name: string }}
 */
function uploadImageToDrive_(base64Input, mimeType, subfolderName, filePrefix, oldFileId) {
  if (!base64Input) {
    throw createAppError_('Data gambar kosong.', 'VALIDATION_ERROR');
  }

  let cleanBase64 = String(base64Input);
  let detectedMime = mimeType || 'image/jpeg';

  // Pisahkan data URI header jika dikirim utuh dari FileReader/Canvas
  const dataUriMatch = cleanBase64.match(/^data:([^;]+);base64,(.+)$/);
  if (dataUriMatch) {
    detectedMime = dataUriMatch[1].toLowerCase();
    cleanBase64 = dataUriMatch[2];
  } else {
    detectedMime = String(detectedMime).toLowerCase();
  }

  if (ALLOWED_IMAGE_MIMES.indexOf(detectedMime) === -1) {
    throw createAppError_('Format gambar harus JPG, PNG, atau WEBP.', 'INVALID_FILE_TYPE');
  }

  const bytes = Utilities.base64Decode(cleanBase64);
  if (bytes.length > MAX_UPLOAD_BYTES) {
    throw createAppError_('Ukuran gambar terlalu besar (maksimal 2 MB).', 'FILE_TOO_LARGE');
  }

  const extMap = {
    'image/jpeg': 'jpg',
    'image/jpg': 'jpg',
    'image/png': 'png',
    'image/webp': 'webp'
  };
  const ext = extMap[detectedMime] || 'jpg';
  const safePrefix = sanitizeString_(filePrefix || 'IMG', 40).replace(/[^a-zA-Z0-9_-]/g, '_');
  const stamp = Utilities.formatDate(new Date(), TIMEZONE, 'yyyyMMdd_HHmmss');
  const fileName = safePrefix + '_' + stamp + '.' + ext;

  const folder = getTargetDriveFolder_(subfolderName);
  const blob = Utilities.newBlob(bytes, detectedMime, fileName);
  const file = folder.createFile(blob);

  // Set akses publik baca-saja agar bisa ditampilkan di aplikasi web
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  if (oldFileId) {
    trashDriveFileSafe_(oldFileId);
  }

  const fileId = file.getId();
  return {
    file_id: fileId,
    url: buildDriveImageUrl_(fileId),
    file_name: fileName
  };
}
