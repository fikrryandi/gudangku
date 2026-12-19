/**
 * utils/excel.js — Export Excel (.xlsx) / CSV & Parser Import Massal dengan SheetJS
 */
import * as XLSX from 'xlsx';

export function exportToExcel(rows, fileName = 'laporan.xlsx', sheetName = 'Data') {
  if (!rows || rows.length === 0) {
    throw new Error('Tidak ada data untuk di-export.');
  }
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, sheetName.substring(0, 31));
  XLSX.writeFile(workbook, fileName.endsWith('.xlsx') ? fileName : `${fileName}.xlsx`);
}

export function exportToCSV(rows, fileName = 'laporan.csv') {
  if (!rows || rows.length === 0) {
    throw new Error('Tidak ada data untuk di-export.');
  }
  const worksheet = XLSX.utils.json_to_sheet(rows);
  const csv = XLSX.utils.sheet_to_csv(worksheet);
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = fileName.endsWith('.csv') ? fileName : `${fileName}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(link.href);
}

/**
 * Mengunduh template Excel siap pakai untuk fitur Import Massal Barang.
 */
export function downloadImportTemplate() {
  const templateRows = [
    {
      kode_barang: '',
      nama_barang: 'Amplop Coklat A4 Isi 100',
      kategori: 'ATK',
      satuan: 'Pak',
      lokasi: 'Gudang Utama - Rak A1',
      stok_saat_ini: 15,
      stok_minimum: 5,
      harga_satuan: 42000,
      deskripsi: 'Amplop dokumen ukuran A4',
      spesifikasi: 'Tali/polos, 80gsm'
    },
    {
      kode_barang: '',
      nama_barang: 'Masker Medis 3 Ply Earloop',
      kategori: 'APD',
      satuan: 'Box',
      lokasi: 'Gudang Safety - Rak B1',
      stok_saat_ini: 25,
      stok_minimum: 10,
      harga_satuan: 25000,
      deskripsi: 'Masker pelindung area kerja',
      spesifikasi: 'Isi 50 pcs per box'
    }
  ];
  exportToExcel(templateRows, 'Template_Import_Barang_GA.xlsx', 'TemplateBarang');
}

/**
 * Membaca file CSV atau Excel (.xlsx/.xls) menjadi array of objects.
 */
export async function parseSpreadsheetFile(file) {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(firstSheet, { defval: '' });
  return rows;
}
