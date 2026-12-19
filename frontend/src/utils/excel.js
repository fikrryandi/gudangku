/**
 * utils/excel.js — Export Excel (.xlsx) Berdesain Profesional (ExcelJS),
 * Export CSV Rapi (UTF-8 BOM), Template Import Berdesain + Panduan, & Smart Parser
 */
import ExcelJS from 'exceljs';
import * as XLSX from 'xlsx';

const COLORS = {
  bannerBg: '1E1B4B',     // Deep Indigo
  bannerText: 'FFFFFF',
  subtitleBg: 'EEF2FF',   // Soft Indigo
  subtitleText: '3730A3',
  headerBg: '4338CA',     // Brand Indigo
  headerText: 'FFFFFF',
  zebraBg: 'F8FAFC',      // Slate 50
  white: 'FFFFFF',
  totalBg: 'E0E7FF',      // Indigo 100
  totalText: '1E1B4B',
  border: 'CBD5E1',       // Slate 300
  borderSoft: 'E2E8F0',   // Slate 200
  textDark: '0F172A'
};

const CURRENCY_KEYS = /harga|nilai|total nilai|estimasi|rupiah/i;
const NUMBER_KEYS = /^(stok|stok saat ini|stok minimum|minimum|qty|qty diminta|qty disetujui|masuk|keluar|saldo|jumlah|total unit|jumlah transaksi|jumlah jenis)$/i;
const STATUS_KEYS = /status/i;

function triggerDownload(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function nowFormattedID() {
  const now = new Date();
  const tgl = now.toLocaleDateString('id-ID', { day: '2-digit', month: 'long', year: 'numeric' });
  const jam = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false });
  return `${tgl}, ${jam} WIB`;
}

/**
 * Export data array of objects ke file Excel (.xlsx) dengan desain profesional:
 * - Kop judul perusahaan & subjudul laporan
 * - Header tabel indigo berdesain + AutoFilter + Freeze Header
 * - Border tipis rapi, warna baris selang-seling (zebra), format angka & Rupiah asli Excel
 * - Pewarnaan otomatis sel Status (Aman/Menipis/Habis/Diserahkan/Ditolak)
 * - Auto-fit lebar kolom + baris ringkasan Total otomatis
 */
export async function exportToExcel(rows, fileName = 'laporan.xlsx', sheetName = 'Laporan', meta = {}) {
  if (!rows || rows.length === 0) {
    throw new Error('Tidak ada data untuk di-export.');
  }

  const headers = Object.keys(rows[0]);
  const colCount = headers.length;
  const companyName = (meta.companyName || 'SISTEM INVENTORY GUDANG GA').toUpperCase();
  const reportTitle = meta.title || sheetName || 'Laporan Data Gudang';
  const periodText = meta.period ? `Periode: ${meta.period}  |  ` : '';

  const workbook = new ExcelJS.Workbook();
  workbook.creator = companyName;
  workbook.created = new Date();

  const ws = workbook.addWorksheet(String(sheetName || 'Data').substring(0, 31), {
    views: [{ state: 'frozen', ySplit: 4 }],
    pageSetup: { orientation: colCount > 6 ? 'landscape' : 'portrait', fitToPage: true, fitToWidth: 1 }
  });

  // Baris 1: Kop Judul Perusahaan
  ws.mergeCells(1, 1, 1, colCount);
  const titleCell = ws.getCell(1, 1);
  titleCell.value = `${companyName} — ${reportTitle.toUpperCase()}`;
  titleCell.font = { name: 'Calibri', size: 13, bold: true, color: { argb: COLORS.bannerText } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.bannerBg } };
  ws.getRow(1).height = 30;

  // Baris 2: Subjudul Periode & Waktu Export
  ws.mergeCells(2, 1, 2, colCount);
  const subCell = ws.getCell(2, 1);
  subCell.value = `${periodText}Total Data: ${rows.length} baris  |  Diekspor pada: ${nowFormattedID()}`;
  subCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: COLORS.subtitleText } };
  subCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.subtitleBg } };
  ws.getRow(2).height = 22;

  // Baris 3: Spacer
  ws.getRow(3).height = 8;

  // Baris 4: Header Tabel Berdesain
  const headerRow = ws.getRow(4);
  headerRow.height = 28;
  headers.forEach((h, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = h;
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: COLORS.headerText } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.headerBg } };
    cell.alignment = {
      vertical: 'middle',
      horizontal: CURRENCY_KEYS.test(h) || NUMBER_KEYS.test(h) ? 'right' : STATUS_KEYS.test(h) ? 'center' : 'left',
      wrapText: true
    };
    cell.border = {
      top: { style: 'thin', color: { argb: COLORS.bannerBg } },
      bottom: { style: 'medium', color: { argb: COLORS.bannerBg } },
      left: { style: 'thin', color: { argb: '6366F1' } },
      right: { style: 'thin', color: { argb: '6366F1' } }
    };
  });

  // Aktifkan AutoFilter di header tabel
  ws.autoFilter = {
    from: { row: 4, column: 1 },
    to: { row: 4 + rows.length, column: colCount }
  };

  // Hitung lebar kolom maksimal & akumulasi total untuk kolom numerik
  const colMaxWidths = headers.map((h) => Math.max(String(h).length + 4, 12));
  const numericTotals = new Array(colCount).fill(null);

  // Baris Data
  rows.forEach((rowObj, rIdx) => {
    const excelRow = ws.getRow(5 + rIdx);
    excelRow.height = 22;
    const isEven = rIdx % 2 === 1;

    headers.forEach((h, cIdx) => {
      const cell = excelRow.getCell(cIdx + 1);
      const rawVal = rowObj[h];
      const isCurrency = CURRENCY_KEYS.test(h);
      const isNumber = NUMBER_KEYS.test(h);
      const isStatus = STATUS_KEYS.test(h);

      let displayStr = String(rawVal ?? '');
      if ((isCurrency || isNumber) && rawVal !== '' && rawVal !== null && rawVal !== undefined && !isNaN(Number(rawVal))) {
        const numVal = Number(rawVal);
        cell.value = numVal;
        cell.numFmt = isCurrency ? '"Rp "#,##0' : '#,##0';
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
        numericTotals[cIdx] = (numericTotals[cIdx] || 0) + numVal;
        displayStr = isCurrency ? `Rp ${numVal.toLocaleString('id-ID')}` : String(numVal);
      } else {
        cell.value = rawVal ?? '';
        cell.alignment = { vertical: 'middle', horizontal: isStatus ? 'center' : 'left', wrapText: true };
      }

      cell.font = { name: 'Calibri', size: 10.5, color: { argb: COLORS.textDark } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: isEven ? COLORS.zebraBg : COLORS.white }
      };
      cell.border = {
        top: { style: 'thin', color: { argb: COLORS.borderSoft } },
        bottom: { style: 'thin', color: { argb: COLORS.borderSoft } },
        left: { style: 'thin', color: { argb: COLORS.borderSoft } },
        right: { style: 'thin', color: { argb: COLORS.borderSoft } }
      };

      // Pewarnaan khusus untuk sel Status
      if (isStatus && typeof rawVal === 'string') {
        const st = rawVal.toLowerCase();
        if (st === 'aman' || st === 'aktif' || st === 'diserahkan') {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'DCFCE7' } };
          cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: '166534' } };
        } else if (st === 'menipis' || st === 'menunggu') {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FEF3C7' } };
          cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: '92400E' } };
        } else if (st === 'habis' || st === 'ditolak' || st === 'nonaktif') {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FEE2E2' } };
          cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: '991B1B' } };
        } else if (st.includes('disetujui')) {
          cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'E0F2FE' } };
          cell.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: '075985' } };
        }
      }

      colMaxWidths[cIdx] = Math.min(48, Math.max(colMaxWidths[cIdx], displayStr.length + 4));
    });
  });

  // Baris Ringkasan TOTAL (jika ada kolom angka/rupiah yang layak dijumlahkan)
  const hasAnyTotal = numericTotals.some((v, idx) => v !== null && !/harga satuan|minimum|saldo/i.test(headers[idx]));
  if (hasAnyTotal) {
    const totalRow = ws.getRow(5 + rows.length);
    totalRow.height = 26;
    headers.forEach((h, cIdx) => {
      const cell = totalRow.getCell(cIdx + 1);
      const isCurrency = CURRENCY_KEYS.test(h);
      const allowSum = numericTotals[cIdx] !== null && !/harga satuan|minimum|saldo/i.test(h);

      if (cIdx === 0) {
        cell.value = 'TOTAL';
        cell.alignment = { vertical: 'middle', horizontal: 'left' };
      } else if (allowSum) {
        cell.value = numericTotals[cIdx];
        cell.numFmt = isCurrency ? '"Rp "#,##0' : '#,##0';
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
      } else {
        cell.value = '';
      }

      cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: COLORS.totalText } };
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.totalBg } };
      cell.border = {
        top: { style: 'medium', color: { argb: COLORS.headerBg } },
        bottom: { style: 'double', color: { argb: COLORS.headerBg } },
        left: { style: 'thin', color: { argb: COLORS.border } },
        right: { style: 'thin', color: { argb: COLORS.border } }
      };
    });
  }

  // Terapkan auto-fit lebar kolom
  colMaxWidths.forEach((w, idx) => {
    ws.getColumn(idx + 1).width = w;
  });

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
  triggerDownload(blob, fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`);
}

/**
 * Export CSV rapi (UTF-8 BOM agar Excel Windows membaca karakter & kolom secara sempurna).
 */
export function exportToCSV(rows, fileName = 'laporan.csv') {
  if (!rows || rows.length === 0) {
    throw new Error('Tidak ada data untuk di-export.');
  }
  const headers = Object.keys(rows[0]);
  const escapeCsv = (val) => {
    const str = String(val ?? '').replace(/\r?\n/g, ' ');
    if (/[",;\n]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const lines = [
    headers.map(escapeCsv).join(','),
    ...rows.map((r) => headers.map((h) => escapeCsv(r[h])).join(','))
  ];
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, fileName.endsWith('.csv') ? fileName : `${fileName}.csv`);
}

/**
 * Mengunduh Template Import Barang (.xlsx) berdesain profesional + Sheet 2 Panduan Pengisian.
 */
export async function downloadImportTemplate(categories = [], units = [], locations = []) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Sistem Inventory Gudang GA';
  workbook.created = new Date();

  // === SHEET 1: DATA IMPORT ===
  const ws = workbook.addWorksheet('TemplateBarang', {
    views: [{ state: 'frozen', ySplit: 1 }]
  });

  const columns = [
    { key: 'kode_barang', label: 'kode_barang', width: 16 },
    { key: 'nama_barang', label: 'nama_barang', width: 34 },
    { key: 'kategori', label: 'kategori', width: 14 },
    { key: 'satuan', label: 'satuan', width: 12 },
    { key: 'lokasi', label: 'lokasi', width: 26 },
    { key: 'stok_saat_ini', label: 'stok_saat_ini', width: 15 },
    { key: 'stok_minimum', label: 'stok_minimum', width: 15 },
    { key: 'harga_satuan', label: 'harga_satuan', width: 16 },
    { key: 'deskripsi', label: 'deskripsi', width: 30 },
    { key: 'spesifikasi', label: 'spesifikasi', width: 28 }
  ];

  const headerRow = ws.getRow(1);
  headerRow.height = 28;
  columns.forEach((col, idx) => {
    const cell = headerRow.getCell(idx + 1);
    cell.value = col.label;
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: COLORS.headerText } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.headerBg } };
    cell.alignment = { vertical: 'middle', horizontal: 'center' };
    cell.border = {
      top: { style: 'thin', color: { argb: COLORS.bannerBg } },
      bottom: { style: 'medium', color: { argb: COLORS.bannerBg } },
      left: { style: 'thin', color: { argb: '6366F1' } },
      right: { style: 'thin', color: { argb: '6366F1' } }
    };
    ws.getColumn(idx + 1).width = col.width;
  });

  const sampleRows = [
    {
      kode_barang: '',
      nama_barang: 'Amplop Coklat A4 Isi 100',
      kategori: categories[0]?.kode_kategori || 'ATK',
      satuan: 'Pak',
      lokasi: locations[0]?.nama_lokasi || 'Gudang Utama - Rak A1',
      stok_saat_ini: 15,
      stok_minimum: 5,
      harga_satuan: 42000,
      deskripsi: 'Amplop dokumen ukuran A4',
      spesifikasi: 'Tali/polos, 80gsm'
    },
    {
      kode_barang: '',
      nama_barang: 'Masker Medis 3 Ply Earloop',
      kategori: categories[1]?.kode_kategori || 'APD',
      satuan: 'Box',
      lokasi: locations[2]?.nama_lokasi || 'Gudang Safety - Rak B1',
      stok_saat_ini: 25,
      stok_minimum: 10,
      harga_satuan: 25000,
      deskripsi: 'Masker pelindung area kerja',
      spesifikasi: 'Isi 50 pcs per box'
    }
  ];

  sampleRows.forEach((rowObj, rIdx) => {
    const r = ws.getRow(2 + rIdx);
    r.height = 22;
    columns.forEach((col, cIdx) => {
      const cell = r.getCell(cIdx + 1);
      cell.value = rowObj[col.key];
      cell.font = { name: 'Calibri', size: 10.5, color: { argb: COLORS.textDark } };
      cell.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: rIdx % 2 === 1 ? COLORS.zebraBg : COLORS.white }
      };
      if (col.key === 'harga_satuan') {
        cell.numFmt = '"Rp "#,##0';
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
      } else if (col.key === 'stok_saat_ini' || col.key === 'stok_minimum') {
        cell.numFmt = '#,##0';
        cell.alignment = { vertical: 'middle', horizontal: 'right' };
      } else {
        cell.alignment = { vertical: 'middle', horizontal: 'left' };
      }
      cell.border = {
        top: { style: 'thin', color: { argb: COLORS.borderSoft } },
        bottom: { style: 'thin', color: { argb: COLORS.borderSoft } },
        left: { style: 'thin', color: { argb: COLORS.borderSoft } },
        right: { style: 'thin', color: { argb: COLORS.borderSoft } }
      };
    });
  });

  // === SHEET 2: PANDUAN PENGISIAN ===
  const guide = workbook.addWorksheet('Panduan Pengisian');
  guide.mergeCells('A1:C1');
  const gTitle = guide.getCell('A1');
  gTitle.value = 'PANDUAN PENGISIAN TEMPLATE IMPORT BARANG — INVENTORY GUDANG GA';
  gTitle.font = { name: 'Calibri', size: 12, bold: true, color: { argb: COLORS.bannerText } };
  gTitle.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.bannerBg } };
  gTitle.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  guide.getRow(1).height = 28;

  const guideHeaders = ['Nama Kolom', 'Wajib?', 'Aturan & Contoh Pengisian'];
  const gH = guide.getRow(3);
  gH.height = 24;
  guideHeaders.forEach((h, i) => {
    const c = gH.getCell(i + 1);
    c.value = h;
    c.font = { name: 'Calibri', size: 10.5, bold: true, color: { argb: COLORS.headerText } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.headerBg } };
    c.alignment = { vertical: 'middle', horizontal: i === 1 ? 'center' : 'left' };
  });

  const validCats = categories.length > 0
    ? categories.map((c) => `${c.kode_kategori} (${c.nama_kategori})`).join(', ')
    : 'ATK, APD, KBR, ELK, LNL';
  const validUnits = units.length > 0
    ? units.map((u) => u.nama_satuan).join(', ')
    : 'Pcs, Box, Rim, Pak, Lusin, Unit, Set, Pasang, Botol';

  const rules = [
    ['kode_barang', 'Opsional', 'Kosongkan agar sistem membuat kode otomatis berdasarkan kategori (misal: ATK-0006).'],
    ['nama_barang', 'WAJIB', 'Nama barang lengkap & jelas (maksimal 150 karakter).'],
    ['kategori', 'WAJIB', `Isi kode singkat atau nama kategori terdaftar: ${validCats}`],
    ['satuan', 'Opsional', `Default "Pcs". Pilihan terdaftar: ${validUnits}`],
    ['lokasi', 'Opsional', 'Nama lokasi/rak sesuai Master Lokasi (misal: Gudang Utama - Rak A1).'],
    ['stok_saat_ini', 'Opsional', 'Angka stok awal (bilangan >= 0).'],
    ['stok_minimum', 'Opsional', 'Batas peringatan stok menipis (default mengikuti Pengaturan Sistem).'],
    ['harga_satuan', 'Opsional', 'Angka harga satuan dalam Rupiah tanpa titik/simbol (contoh: 42000).'],
    ['deskripsi', 'Opsional', 'Deskripsi singkat kegunaan barang.'],
    ['spesifikasi', 'Opsional', 'Merk, ukuran, warna, atau isi per kemasan.']
  ];

  rules.forEach((r, idx) => {
    const row = guide.getRow(4 + idx);
    row.height = 22;
    r.forEach((val, ci) => {
      const c = row.getCell(ci + 1);
      c.value = val;
      c.font = { name: 'Calibri', size: 10, bold: ci === 0 || (ci === 1 && val === 'WAJIB'), color: { argb: ci === 1 && val === 'WAJIB' ? 'B91C1C' : COLORS.textDark } };
      c.alignment = { vertical: 'middle', horizontal: ci === 1 ? 'center' : 'left', wrapText: true };
      c.border = {
        top: { style: 'thin', color: { argb: COLORS.borderSoft } },
        bottom: { style: 'thin', color: { argb: COLORS.borderSoft } },
        left: { style: 'thin', color: { argb: COLORS.borderSoft } },
        right: { style: 'thin', color: { argb: COLORS.borderSoft } }
      };
    });
  });

  guide.getColumn(1).width = 18;
  guide.getColumn(2).width = 12;
  guide.getColumn(3).width = 75;

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  });
  triggerDownload(blob, 'Template_Import_Barang_GA.xlsx');
}

/**
 * Membaca file Excel (.xlsx/.xls) atau CSV menjadi array objek ter-normalisasi.
 * Otomatis mengenali baik nama kolom teknis (nama_barang) maupun ramah baca (Nama Barang)
 * dan melewati baris kosong.
 */
export async function parseSpreadsheetFile(file) {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  const rawRows = XLSX.utils.sheet_to_json(firstSheet, { defval: '' });

  const normalizeKey = (k) => String(k || '').trim().toLowerCase().replace(/[^a-z0-9]+/g, '_');

  const keyAliasMap = {
    kode_barang: 'kode_barang',
    kode: 'kode_barang',
    nama_barang: 'nama_barang',
    nama: 'nama_barang',
    barang: 'nama_barang',
    kategori: 'kategori',
    kode_kategori: 'kategori',
    kategori_id: 'kategori',
    satuan: 'satuan',
    satuan_id: 'satuan',
    lokasi: 'lokasi',
    rak: 'lokasi',
    lokasi_id: 'lokasi',
    stok_saat_ini: 'stok_saat_ini',
    stok_awal: 'stok_saat_ini',
    stok: 'stok_saat_ini',
    stok_minimum: 'stok_minimum',
    minimum: 'stok_minimum',
    min_stok: 'stok_minimum',
    harga_satuan: 'harga_satuan',
    harga: 'harga_satuan',
    deskripsi: 'deskripsi',
    spesifikasi: 'spesifikasi'
  };

  return rawRows
    .map((row) => {
      const normalized = {};
      Object.keys(row).forEach((rawKey) => {
        const nk = normalizeKey(rawKey);
        const targetKey = keyAliasMap[nk] || nk;
        normalized[targetKey] = typeof row[rawKey] === 'string' ? row[rawKey].trim() : row[rawKey];
      });
      return normalized;
    })
    .filter((r) => String(r.nama_barang || '').trim() !== '');
}
