import React, { useEffect, useState } from 'react';
import { Printer, FileText } from 'lucide-react';
import { Modal } from '../ui/Modal';

/**
 * Format tanggal yyyy-MM-dd -> dd-MM-yyyy sesuai format fisik Form Permintaan Barang PT HIM.
 */
function formatDateDash(dateStr) {
  if (!dateStr) return '';
  const s = String(dateStr).substring(0, 10);
  const p = s.split('-');
  if (p.length === 3) return `${p[2]}-${p[1]}-${p[0]}`;
  return s;
}

function formatDateShort(dateStr) {
  if (!dateStr) return '';
  const s = String(dateStr).substring(0, 10);
  const p = s.split('-');
  if (p.length === 3) return `${p[2]}-${p[1]}-${p[0].slice(-2)}`;
  return s;
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Menghasilkan HTML lengkap dokumen A5 Landscape (210mm x 148mm)
 * yang 100% identik dengan Form Permintaan Barang resmi PT HANDAL INDONESIA MOTOR.
 */
function buildPrintHtml({ req, noDokumen, revisi, divisi, tglDiperlukan, logoAbsUrl }) {
  const rawItems = req.items || [];
  const totalRows = Math.max(10, rawItems.length);
  const rowsHtml = Array.from({ length: totalRows })
    .map((_, idx) => {
      const it = rawItems[idx];
      if (!it) {
        return `
          <tr>
            <td class="c-no">&nbsp;</td>
            <td class="c-code">&nbsp;</td>
            <td class="c-name">&nbsp;</td>
            <td class="c-qty">&nbsp;</td>
            <td class="c-ket">&nbsp;</td>
          </tr>`;
      }
      const qty = Number(it.qty_disetujui || 0) > 0 ? it.qty_disetujui : it.qty_diminta;
      const ket = it.catatan ? `${it.nama_satuan} (${it.catatan})` : (it.nama_satuan || '');
      return `
        <tr>
          <td class="c-no">${idx + 1}.</td>
          <td class="c-code">${escapeHtml(it.kode_barang)}</td>
          <td class="c-name">${escapeHtml(it.nama_barang)}</td>
          <td class="c-qty">${escapeHtml(qty)}</td>
          <td class="c-ket">${escapeHtml(ket)}</td>
        </tr>`;
    })
    .join('');

  const tglPermohonan = formatDateDash(req.tanggal);
  const tglDokumen = formatDateDash(req.tanggal);
  const tglPerlu = formatDateDash(tglDiperlukan);
  const tglPemohonShort = formatDateShort(req.tanggal);
  const tglProsesShort = req.tanggal_proses ? formatDateShort(req.tanggal_proses) : '';
  const tglSerahShort = req.tanggal_serah ? formatDateShort(req.tanggal_serah) : '';

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Form Permintaan Barang - ${escapeHtml(req.no_request)}</title>
  <style>
    @page {
      size: A5 landscape;
      margin: 6mm 7mm;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #ffffff;
      color: #000000;
      font-family: Arial, Helvetica, sans-serif;
      font-size: 9pt;
      line-height: 1.25;
    }
    .sheet {
      width: 196mm;
      min-height: 134mm;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }

    /* === KOP ISO HEADER === */
    table.hdr {
      width: 100%;
      border-collapse: collapse;
      border: 1.4px solid #000;
      table-layout: fixed;
    }
    table.hdr td {
      border: 1px solid #000;
      padding: 2px 5px;
      vertical-align: middle;
    }
    .hdr-logo {
      width: 21%;
      text-align: center;
      padding: 4px 6px !important;
    }
    .hdr-logo img {
      max-width: 100%;
      max-height: 44px;
      object-fit: contain;
      display: block;
      margin: 0 auto;
    }
    .hdr-company {
      width: 51%;
      text-align: center;
      font-weight: 700;
      font-size: 9.5pt;
      letter-spacing: 0.3px;
      height: 18px;
    }
    .hdr-title {
      text-align: center;
      font-weight: 800;
      font-size: 13pt;
      letter-spacing: 0.4px;
    }
    .hdr-meta-lbl {
      width: 13%;
      font-size: 8pt;
      white-space: nowrap;
      height: 15px;
    }
    .hdr-meta-val {
      width: 15%;
      font-size: 8pt;
      font-weight: 600;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    /* === INFO PEMOHON === */
    .meta-wrap {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
      margin: 7px 2px 6px 2px;
      font-size: 8.8pt;
    }
    .meta-left { width: 57%; }
    .meta-right { width: 41%; }
    .meta-row {
      display: flex;
      align-items: baseline;
      margin-bottom: 3px;
    }
    .meta-lbl {
      width: 96px;
      flex-shrink: 0;
    }
    .meta-colon {
      width: 10px;
      flex-shrink: 0;
    }
    .meta-val {
      flex: 1;
      border-bottom: 0.8px solid #000;
      min-height: 14px;
      padding: 0 3px 1px 3px;
      font-weight: 600;
    }

    /* === TABEL ITEM === */
    table.items {
      width: 100%;
      border-collapse: collapse;
      border: 1.4px solid #000;
      table-layout: fixed;
      margin-bottom: 6px;
    }
    table.items th {
      border: 1px solid #000;
      border-bottom: 2px double #000;
      padding: 3.5px 4px;
      text-align: center;
      font-weight: 700;
      font-size: 8.5pt;
      background: #ffffff;
    }
    table.items td {
      border: 0.9px solid #000;
      padding: 2.5px 5px;
      height: 19px;
      font-size: 8.5pt;
      vertical-align: middle;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .c-no { width: 6%; text-align: center; }
    .c-code { width: 17%; text-align: center; font-size: 8pt; }
    .c-name { width: 45%; text-align: left; }
    .c-qty { width: 11%; text-align: center; font-weight: 700; }
    .c-ket { width: 21%; text-align: left; }

    /* === TANDA TANGAN === */
    table.sig {
      width: 100%;
      border-collapse: collapse;
      border: 1.4px solid #000;
      table-layout: fixed;
    }
    table.sig th {
      border: 1px solid #000;
      padding: 2.5px 4px;
      text-align: center;
      font-weight: 600;
      font-size: 8.5pt;
    }
    table.sig td {
      border: 1px solid #000;
      height: 58px;
      vertical-align: bottom;
      padding: 3px 5px;
      font-size: 7.8pt;
    }
    .sig-foot {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 4px;
    }
    .sig-name {
      font-weight: 700;
      font-size: 7.5pt;
      max-width: 55%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div>
      <!-- Header ISO -->
      <table class="hdr">
        <tr>
          <td rowspan="4" class="hdr-logo">
            <img src="${logoAbsUrl}" alt="HIM - PT Handal Indonesia Motor" />
          </td>
          <td class="hdr-company">PT HANDAL INDONESIA MOTOR</td>
          <td class="hdr-meta-lbl">No. Dokumen</td>
          <td class="hdr-meta-val">${escapeHtml(noDokumen)}</td>
        </tr>
        <tr>
          <td rowspan="3" class="hdr-title">FORM PERMINTAAN BARANG</td>
          <td class="hdr-meta-lbl">Revisi</td>
          <td class="hdr-meta-val">${escapeHtml(revisi)}</td>
        </tr>
        <tr>
          <td class="hdr-meta-lbl">Tanggal</td>
          <td class="hdr-meta-val">${escapeHtml(tglDokumen)}</td>
        </tr>
        <tr>
          <td class="hdr-meta-lbl">Halaman</td>
          <td class="hdr-meta-val">1 dari 1</td>
        </tr>
      </table>

      <!-- Identitas Pemohon -->
      <div class="meta-wrap">
        <div class="meta-left">
          <div class="meta-row">
            <span class="meta-lbl">Nama Pemohon</span>
            <span class="meta-colon">:</span>
            <span class="meta-val">${escapeHtml(req.nama_pemohon)}</span>
          </div>
          <div class="meta-row">
            <span class="meta-lbl">Departemen</span>
            <span class="meta-colon">:</span>
            <span class="meta-val">${escapeHtml(req.nama_departemen)}</span>
          </div>
          <div class="meta-row">
            <span class="meta-lbl">Divisi</span>
            <span class="meta-colon">:</span>
            <span class="meta-val">${escapeHtml(divisi)}</span>
          </div>
        </div>
        <div class="meta-right">
          <div class="meta-row">
            <span class="meta-lbl">Tgl Permohonan</span>
            <span class="meta-colon">:</span>
            <span class="meta-val">${escapeHtml(tglPermohonan)}</span>
          </div>
          <div class="meta-row">
            <span class="meta-lbl">Tgl Diperlukan</span>
            <span class="meta-colon">:</span>
            <span class="meta-val">${escapeHtml(tglPerlu)}</span>
          </div>
        </div>
      </div>

      <!-- Tabel Barang -->
      <table class="items">
        <thead>
          <tr>
            <th class="c-no">No.</th>
            <th class="c-code">Kode Barang</th>
            <th class="c-name">Nama Barang</th>
            <th class="c-qty">Jumlah</th>
            <th class="c-ket">Keterangan</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
        </tbody>
      </table>
    </div>

    <!-- Blok Tanda Tangan -->
    <table class="sig">
      <thead>
        <tr>
          <th rowspan="2" style="width:20%;">Pemohon</th>
          <th rowspan="2" style="width:20%;">Ka. Dept Ybs</th>
          <th colspan="2" style="width:40%;">GA Dept</th>
          <th rowspan="2" style="width:20%;">Diterima</th>
        </tr>
        <tr>
          <th style="width:20%;">Diproses</th>
          <th style="width:20%;">Diperiksa</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>
            <div class="sig-foot">
              <span>Tgl : ${escapeHtml(tglPemohonShort)}</span>
              <span class="sig-name">${escapeHtml((req.nama_pemohon || '').split(' ')[0])}</span>
            </div>
          </td>
          <td><div class="sig-foot"><span>Tgl :</span></div></td>
          <td><div class="sig-foot"><span>Tgl : ${escapeHtml(tglProsesShort)}</span></div></td>
          <td><div class="sig-foot"><span>Tgl :</span></div></td>
          <td><div class="sig-foot"><span>Tgl : ${escapeHtml(tglSerahShort)}</span></div></td>
        </tr>
      </tbody>
    </table>
  </div>
</body>
</html>`;
}

export function FormPermintaanPrintModal({ req, onClose }) {
  const [noDokumen, setNoDokumen] = useState('');
  const [revisi, setRevisi] = useState('00');
  const [divisi, setDivisi] = useState('');
  const [tglDiperlukan, setTglDiperlukan] = useState('');

  useEffect(() => {
    if (!req) return;
    setNoDokumen(req.no_request || 'HIM-GA-FPB-01');
    setRevisi('00');
    setDivisi('');
    setTglDiperlukan(String(req.tanggal || '').substring(0, 10));
  }, [req]);

  if (!req) return null;

  const rawItems = req.items || [];
  const totalRows = Math.max(10, rawItems.length);

  /**
   * Cetak / Simpan PDF persis A5 Landscape melalui iframe terisolasi
   * (anti popup-blocker, tanpa gangguan elemen navbar/modal).
   */
  const handlePrintA5 = () => {
    const logoAbsUrl = `${window.location.origin}/logo-him.png`;
    const html = buildPrintHtml({
      req,
      noDokumen,
      revisi,
      divisi,
      tglDiperlukan,
      logoAbsUrl
    });

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow.document;
    doc.open();
    doc.write(html);
    doc.close();

    let printed = false;
    const triggerPrint = () => {
      if (printed) return;
      printed = true;
      iframe.contentWindow.focus();
      iframe.contentWindow.print();
      setTimeout(() => {
        if (document.body.contains(iframe)) document.body.removeChild(iframe);
      }, 2000);
    };

    const img = doc.querySelector('img');
    if (img && !img.complete) {
      img.onload = triggerPrint;
      img.onerror = triggerPrint;
      setTimeout(triggerPrint, 800);
    } else {
      setTimeout(triggerPrint, 150);
    }
  };

  return (
    <Modal
      open={Boolean(req)}
      onClose={onClose}
      title="Cetak Form Tanda Terima / Permintaan Barang (A5)"
      subtitle="Format resmi PT HANDAL INDONESIA MOTOR — ukuran kertas A5 Landscape (210 × 148 mm)."
      size="xl"
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-secondary">
            Tutup
          </button>
          <button type="button" onClick={handlePrintA5} className="btn-primary">
            <Printer className="w-4 h-4" /> Cetak / Simpan PDF (A5)
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Field Tambahan Opsional sebelum Cetak */}
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
          <div>
            <label className="label">No. Dokumen</label>
            <input
              type="text"
              value={noDokumen}
              onChange={(e) => setNoDokumen(e.target.value)}
              className="input min-h-[38px] text-xs"
            />
          </div>
          <div>
            <label className="label">Revisi</label>
            <input
              type="text"
              value={revisi}
              onChange={(e) => setRevisi(e.target.value)}
              placeholder="00"
              className="input min-h-[38px] text-xs"
            />
          </div>
          <div>
            <label className="label">Divisi (Opsional)</label>
            <input
              type="text"
              value={divisi}
              onChange={(e) => setDivisi(e.target.value)}
              placeholder="Contoh: T&D / Produksi"
              className="input min-h-[38px] text-xs"
            />
          </div>
          <div>
            <label className="label">Tgl Diperlukan</label>
            <input
              type="date"
              value={tglDiperlukan}
              onChange={(e) => setTglDiperlukan(e.target.value)}
              className="input min-h-[38px] text-xs"
            />
          </div>
        </div>

        {/* Live Preview Proporsional A5 Landscape */}
        <div className="overflow-x-auto pb-2">
          <div className="mx-auto bg-white text-black border border-slate-300 shadow-md p-5 min-w-[680px] max-w-[780px] font-sans">
            {/* Kop Header */}
            <table className="w-full border-collapse border-[1.5px] border-black table-fixed">
              <tbody>
                <tr>
                  <td rowSpan={4} className="w-[21%] border border-black p-2 text-center align-middle bg-white">
                    <img
                      src="/logo-him.png"
                      alt="HIM PT Handal Indonesia Motor"
                      className="max-h-11 max-w-full mx-auto object-contain"
                    />
                  </td>
                  <td className="w-[51%] border border-black py-1 px-2 text-center font-bold text-xs tracking-wide bg-white">
                    PT HANDAL INDONESIA MOTOR
                  </td>
                  <td className="w-[13%] border border-black py-0.5 px-1.5 text-[10px] bg-white">No. Dokumen</td>
                  <td className="w-[15%] border border-black py-0.5 px-1.5 text-[10px] font-semibold truncate bg-white">{noDokumen}</td>
                </tr>
                <tr>
                  <td rowSpan={3} className="border border-black py-1 px-2 text-center font-extrabold text-base tracking-wide bg-white">
                    FORM PERMINTAAN BARANG
                  </td>
                  <td className="border border-black py-0.5 px-1.5 text-[10px] bg-white">Revisi</td>
                  <td className="border border-black py-0.5 px-1.5 text-[10px] font-semibold bg-white">{revisi}</td>
                </tr>
                <tr>
                  <td className="border border-black py-0.5 px-1.5 text-[10px] bg-white">Tanggal</td>
                  <td className="border border-black py-0.5 px-1.5 text-[10px] font-semibold bg-white">{formatDateDash(req.tanggal)}</td>
                </tr>
                <tr>
                  <td className="border border-black py-0.5 px-1.5 text-[10px] bg-white">Halaman</td>
                  <td className="border border-black py-0.5 px-1.5 text-[10px] font-semibold bg-white">1 dari 1</td>
                </tr>
              </tbody>
            </table>

            {/* Identitas Pemohon */}
            <div className="flex justify-between gap-4 my-2.5 px-0.5 text-[11px]">
              <div className="w-[57%] space-y-1">
                <div className="flex items-baseline">
                  <span className="w-24 shrink-0">Nama Pemohon</span>
                  <span className="w-3 shrink-0">:</span>
                  <span className="flex-1 border-b border-black px-1 font-semibold">{req.nama_pemohon}</span>
                </div>
                <div className="flex items-baseline">
                  <span className="w-24 shrink-0">Departemen</span>
                  <span className="w-3 shrink-0">:</span>
                  <span className="flex-1 border-b border-black px-1 font-semibold">{req.nama_departemen}</span>
                </div>
                <div className="flex items-baseline">
                  <span className="w-24 shrink-0">Divisi</span>
                  <span className="w-3 shrink-0">:</span>
                  <span className="flex-1 border-b border-black px-1 font-semibold min-h-[16px]">{divisi}</span>
                </div>
              </div>
              <div className="w-[41%] space-y-1">
                <div className="flex items-baseline">
                  <span className="w-24 shrink-0">Tgl Permohonan</span>
                  <span className="w-3 shrink-0">:</span>
                  <span className="flex-1 border-b border-black px-1 font-semibold">{formatDateDash(req.tanggal)}</span>
                </div>
                <div className="flex items-baseline">
                  <span className="w-24 shrink-0">Tgl Diperlukan</span>
                  <span className="w-3 shrink-0">:</span>
                  <span className="flex-1 border-b border-black px-1 font-semibold min-h-[16px]">{formatDateDash(tglDiperlukan)}</span>
                </div>
              </div>
            </div>

            {/* Tabel Item */}
            <table className="w-full border-collapse border-[1.5px] border-black table-fixed mb-2.5 text-[11px]">
              <thead>
                <tr style={{ background: '#ffffff' }}>
                  <th className="w-[6%] border border-black border-b-2 py-1 px-1 text-center font-bold text-black normal-case">No.</th>
                  <th className="w-[17%] border border-black border-b-2 py-1 px-1 text-center font-bold text-black normal-case">Kode Barang</th>
                  <th className="w-[45%] border border-black border-b-2 py-1 px-1 text-center font-bold text-black normal-case">Nama Barang</th>
                  <th className="w-[11%] border border-black border-b-2 py-1 px-1 text-center font-bold text-black normal-case">Jumlah</th>
                  <th className="w-[21%] border border-black border-b-2 py-1 px-1 text-center font-bold text-black normal-case">Keterangan</th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: totalRows }).map((_, idx) => {
                  const it = rawItems[idx];
                  const qty = it ? (Number(it.qty_disetujui || 0) > 0 ? it.qty_disetujui : it.qty_diminta) : '';
                  const ket = it ? (it.catatan ? `${it.nama_satuan} (${it.catatan})` : (it.nama_satuan || '')) : '';
                  return (
                    <tr key={idx} style={{ background: '#ffffff' }}>
                      <td className="border border-black py-0.5 px-1.5 text-center h-6 text-black">{it ? `${idx + 1}.` : ''}</td>
                      <td className="border border-black py-0.5 px-1.5 text-center h-6 text-[10px] text-black">{it?.kode_barang || ''}</td>
                      <td className="border border-black py-0.5 px-1.5 text-left h-6 truncate text-black">{it?.nama_barang || ''}</td>
                      <td className="border border-black py-0.5 px-1.5 text-center h-6 font-bold text-black">{qty}</td>
                      <td className="border border-black py-0.5 px-1.5 text-left h-6 truncate text-black">{ket}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Blok Tanda Tangan */}
            <table className="w-full border-collapse border-[1.5px] border-black table-fixed text-[11px]">
              <thead>
                <tr style={{ background: '#ffffff' }}>
                  <th rowSpan={2} className="w-[20%] border border-black py-1 text-center font-semibold text-black normal-case">Pemohon</th>
                  <th rowSpan={2} className="w-[20%] border border-black py-1 text-center font-semibold text-black normal-case">Ka. Dept Ybs</th>
                  <th colSpan={2} className="w-[40%] border border-black py-0.5 text-center font-semibold text-black normal-case">GA Dept</th>
                  <th rowSpan={2} className="w-[20%] border border-black py-1 text-center font-semibold text-black normal-case">Diterima</th>
                </tr>
                <tr style={{ background: '#ffffff' }}>
                  <th className="w-[20%] border border-black py-0.5 text-center font-semibold text-black normal-case">Diproses</th>
                  <th className="w-[20%] border border-black py-0.5 text-center font-semibold text-black normal-case">Diperiksa</th>
                </tr>
              </thead>
              <tbody>
                <tr style={{ background: '#ffffff' }}>
                  <td className="border border-black h-16 align-bottom p-1.5 text-[10px] text-black">
                    <div className="flex justify-between items-baseline">
                      <span>Tgl : {formatDateShort(req.tanggal)}</span>
                      <span className="font-bold truncate max-w-[55%]">{(req.nama_pemohon || '').split(' ')[0]}</span>
                    </div>
                  </td>
                  <td className="border border-black h-16 align-bottom p-1.5 text-[10px] text-black">Tgl :</td>
                  <td className="border border-black h-16 align-bottom p-1.5 text-[10px] text-black">
                    Tgl : {req.tanggal_proses ? formatDateShort(req.tanggal_proses) : ''}
                  </td>
                  <td className="border border-black h-16 align-bottom p-1.5 text-[10px] text-black">Tgl :</td>
                  <td className="border border-black h-16 align-bottom p-1.5 text-[10px] text-black">
                    Tgl : {req.tanggal_serah ? formatDateShort(req.tanggal_serah) : ''}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <p className="text-[11px] text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
          <FileText className="w-3.5 h-3.5 text-indigo-500 shrink-0" />
          Tips cetak: Pada jendela print browser, pastikan pilihan <b>Paper size: A5</b> & <b>Layout: Landscape</b> (sudah diatur otomatis lewat CSS <code>@page</code>).
        </p>
      </div>
    </Modal>
  );
}
