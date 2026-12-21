import React, { useEffect, useState } from 'react';
import { Printer, FileText, Scissors } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useApp } from '../../context/AppContext';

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
 * Isi kolom Jumlah (angka + satuan) & Keterangan (keperluan/alasan permintaan).
 */
function getItemColumns(it, reqKeperluan) {
  const qtyNum = Number(it.qty_disetujui || 0) > 0 ? it.qty_disetujui : it.qty_diminta;
  const satuan = it.nama_satuan || '';
  const jumlahText = satuan ? `${qtyNum} ${satuan}` : String(qtyNum);

  const itemNote = String(it.catatan || '').trim();
  const headerNote = String(reqKeperluan || '').trim();
  let keteranganText = headerNote;
  if (itemNote && headerNote && itemNote.toLowerCase() !== headerNote.toLowerCase()) {
    keteranganText = `${headerNote} — ${itemNote}`;
  } else if (itemNote) {
    keteranganText = itemNote;
  }

  return { jumlahText, keteranganText };
}

/**
 * Menghasilkan 1 blok Form Permintaan Barang berukuran FISIK TEPAT A5 (210mm x 148mm).
 */
function buildSingleA5Markup({ req, noDokumen, revisi, tanggalDokumen, halaman, divisi, tglDiperlukan, logoAbsUrl }) {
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
      const { jumlahText, keteranganText } = getItemColumns(it, req.keperluan);
      return `
        <tr>
          <td class="c-no">${idx + 1}.</td>
          <td class="c-code">${escapeHtml(it.kode_barang)}</td>
          <td class="c-name">${escapeHtml(it.nama_barang)}</td>
          <td class="c-qty">${escapeHtml(jumlahText)}</td>
          <td class="c-ket">${escapeHtml(keteranganText)}</td>
        </tr>`;
    })
    .join('');

  const tglPermohonan = formatDateDash(req.tanggal);
  const tglDokumen = tanggalDokumen || formatDateDash(req.tanggal);
  const halamanText = halaman || '1 dari 1';
  const tglPerlu = formatDateDash(tglDiperlukan);
  const tglPemohonShort = formatDateShort(req.tanggal);
  const tglProsesShort = req.tanggal_proses ? formatDateShort(req.tanggal_proses) : '';
  const tglSerahShort = req.tanggal_serah ? formatDateShort(req.tanggal_serah) : '';

  return `
  <div class="a5-slot">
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
            <td class="hdr-meta-val">${escapeHtml(halamanText)}</td>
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
  </div>`;
}

/**
 * Menghasilkan HTML cetak sesuai mode kertas:
 * - 'a4_single': Kertas A4 Portrait (210x297mm), form terkunci PAS ukuran A5 (210x148mm) di setengah atas + garis potong tengah.
 * - 'a4_double': Kertas A4 Portrait (210x297mm), 2 rangkap ukuran A5 (atas & bawah) dipisah garis potong tengah.
 * - 'a5_direct': Kertas A5 Landscape (210x148mm) langsung.
 */
function buildPrintHtml(params) {
  const { paperMode, req } = params;
  const singleMarkup = buildSingleA5Markup(params);
  const isA4 = paperMode === 'a4_single' || paperMode === 'a4_double';

  const bodyContent =
    paperMode === 'a4_double'
      ? `<div class="a4-page">${singleMarkup}<div class="cut-line"><span>✂ Potong di sini (A4 ÷ 2 = A5)</span></div>${singleMarkup}</div>`
      : paperMode === 'a4_single'
      ? `<div class="a4-page">${singleMarkup}<div class="cut-line"><span>✂ Potong di sini — Batas Ukuran A5 (210 × 148 mm)</span></div></div>`
      : singleMarkup;

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Form Tanda Terima (A5) - ${escapeHtml(req.no_request)}</title>
  <style>
    @page {
      size: ${isA4 ? 'A4 portrait' : '210mm 148mm'};
      margin: 0;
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
      font-size: 8.5pt;
      line-height: 1.2;
    }

    /* Wadah Kertas A4 Portrait (210mm x 297mm = tepat 2 lembar A5 Landscape) */
    .a4-page {
      width: 210mm;
      height: 296mm;
      overflow: hidden;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
    }

    /* Slot Fisik TEPAT Ukuran A5 Landscape (210mm x 147.5mm) — tidak membesar walau diprint di A4! */
    .a5-slot {
      width: 210mm;
      height: 147.5mm;
      padding: 6mm 7mm 5.5mm 7mm;
      overflow: hidden;
      flex-shrink: 0;
    }

    .cut-line {
      width: 210mm;
      height: 0;
      border-top: 0.7pt dashed #94a3b8;
      position: relative;
      text-align: center;
      flex-shrink: 0;
    }
    .cut-line span {
      position: relative;
      top: -6px;
      background: #ffffff;
      padding: 0 6px;
      font-size: 6.8pt;
      color: #64748b;
    }

    .sheet {
      width: 196mm;
      height: 136mm;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }

    /* === KOP ISO HEADER === */
    table.hdr {
      width: 100%;
      border-collapse: collapse;
      border: 1.3px solid #000;
      table-layout: fixed;
    }
    table.hdr td {
      border: 0.9px solid #000;
      padding: 1.5px 4px;
      vertical-align: middle;
    }
    .hdr-logo {
      width: 21%;
      text-align: center;
      padding: 3px 5px !important;
    }
    .hdr-logo img {
      max-width: 100%;
      max-height: 13.5mm;
      object-fit: contain;
      display: block;
      margin: 0 auto;
    }
    .hdr-company {
      width: 51%;
      text-align: center;
      font-weight: 700;
      font-size: 9pt;
      letter-spacing: 0.25px;
      height: 4.8mm;
    }
    .hdr-title {
      text-align: center;
      font-weight: 800;
      font-size: 12.5pt;
      letter-spacing: 0.35px;
    }
    .hdr-meta-lbl {
      width: 13%;
      font-size: 7.5pt;
      white-space: nowrap;
      height: 4mm;
    }
    .hdr-meta-val {
      width: 15%;
      font-size: 7.5pt;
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
      gap: 10px;
      margin: 2mm 1px 1.6mm 1px;
      font-size: 8.2pt;
    }
    .meta-left { width: 57%; }
    .meta-right { width: 41%; }
    .meta-row {
      display: flex;
      align-items: baseline;
      margin-bottom: 0.9mm;
    }
    .meta-lbl {
      width: 24mm;
      flex-shrink: 0;
    }
    .meta-colon {
      width: 2.5mm;
      flex-shrink: 0;
    }
    .meta-val {
      flex: 1;
      border-bottom: 0.8px solid #000;
      min-height: 3.7mm;
      padding: 0 2px 0.3mm 2px;
      font-weight: 600;
    }

    /* === TABEL ITEM === */
    table.items {
      width: 100%;
      border-collapse: collapse;
      border: 1.3px solid #000;
      table-layout: fixed;
      margin-bottom: 1.8mm;
    }
    table.items th {
      border: 0.9px solid #000;
      border-bottom: 2px double #000;
      padding: 1.3mm 3px;
      text-align: center;
      font-weight: 700;
      font-size: 8.1pt;
      background: #ffffff;
    }
    table.items td {
      border: 0.8px solid #000;
      padding: 0.7mm 4px;
      height: 6mm;
      font-size: 8pt;
      vertical-align: middle;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .c-no { width: 5%; text-align: center; }
    .c-code { width: 14%; text-align: center; font-size: 7.5pt; }
    .c-name { width: 37%; text-align: left; }
    .c-qty { width: 14%; text-align: center; font-weight: 700; }
    .c-ket { width: 30%; text-align: left; font-size: 7.6pt; }

    /* === BLOK TANDA TANGAN === */
    table.sig {
      width: 100%;
      border-collapse: collapse;
      border: 1.3px solid #000;
      table-layout: fixed;
    }
    table.sig th {
      border: 0.9px solid #000;
      padding: 0.9mm 3px;
      text-align: center;
      font-weight: 600;
      font-size: 8pt;
    }
    table.sig td {
      border: 0.9px solid #000;
      height: 17mm;
      vertical-align: bottom;
      padding: 1mm 4px;
      font-size: 7.4pt;
    }
    .sig-foot {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 4px;
    }
    .sig-name {
      font-weight: 700;
      font-size: 7.2pt;
      max-width: 55%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
  </style>
</head>
<body>
  ${bodyContent}
</body>
</html>`;
}

export function FormPermintaanPrintModal({ req, onClose }) {
  const { user, settings } = useApp();
  const isSuper = user?.role === 'SUPER_ADMIN';

  const [noDokumen, setNoDokumen] = useState('');
  const [revisi, setRevisi] = useState('00');
  const [tanggalDokumen, setTanggalDokumen] = useState('');
  const [halaman, setHalaman] = useState('1 dari 1');
  const [divisi, setDivisi] = useState('');
  const [tglDiperlukan, setTglDiperlukan] = useState('');
  // Default: cetak di kertas A4 biasa, ukuran fisik tetap TEPAT A5 (setengah A4 + garis potong)
  const [paperMode, setPaperMode] = useState('a4_single');

  useEffect(() => {
    if (!req) return;
    setNoDokumen(settings?.form_no_dokumen || req.no_request || 'HIM-GA-FPB-01');
    setRevisi(settings?.form_revisi !== undefined && settings?.form_revisi !== '' ? String(settings.form_revisi) : '00');
    setTanggalDokumen(settings?.form_tanggal || formatDateDash(req.tanggal));
    setHalaman(settings?.form_halaman || '1 dari 1');
    setDivisi('');
    setTglDiperlukan(String(req.tanggal || '').substring(0, 10));
  }, [req, settings]);

  if (!req) return null;

  const rawItems = req.items || [];
  const totalRows = Math.max(10, rawItems.length);

  const handlePrint = () => {
    const logoAbsUrl = `${window.location.origin}/logo-him.png`;
    const html = buildPrintHtml({
      req,
      noDokumen,
      revisi,
      tanggalDokumen,
      halaman,
      divisi,
      tglDiperlukan,
      logoAbsUrl,
      paperMode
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
      title="Cetak Form Tanda Terima / Permintaan Barang (Ukuran A5)"
      subtitle="Format resmi PT HANDAL INDONESIA MOTOR — ukuran fisik terkunci tepat A5 (210 × 148 mm) walau dicetak di kertas A4."
      size="xl"
      footer={
        <>
          <button type="button" onClick={onClose} className="btn-secondary">
            Tutup
          </button>
          <button type="button" onClick={handlePrint} className="btn-primary">
            <Printer className="w-4 h-4" /> Cetak / Simpan PDF
          </button>
        </>
      }
    >
      <div className="space-y-4">
        {/* Pilihan Mode Kertas (Default: A4 -> Hasil Fisik Tetap A5!) */}
        <div className="p-3.5 rounded-xl bg-[var(--color-primary-soft)] border border-[var(--color-primary-border)] space-y-2">
          <div className="text-xs font-bold text-[var(--color-text)] flex items-center gap-1.5">
            <Scissors className="w-3.5 h-3.5 text-[var(--color-primary)]" />
            Mode Kertas Printer (Hasil Cetak Tetap Ukuran A5: 210 × 148 mm)
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {[
              { id: 'a4_single', title: 'Kertas A4 → 1 Form A5 (Atas)', desc: 'Cetak di kertas A4 biasa, potong di garis tengah' },
              { id: 'a4_double', title: 'Kertas A4 → 2 Rangkap A5', desc: '1 lembar A4 jadi 2 form A5 (Atas & Bawah)' },
              { id: 'a5_direct', title: 'Kertas A5 Langsung', desc: 'Khusus bila printer diisi kertas A5 terpotong' }
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setPaperMode(opt.id)}
                className={`p-2.5 rounded-xl text-left border transition ${
                  paperMode === opt.id
                    ? 'bg-[var(--color-primary)] text-[var(--color-primary-fg)] border-[var(--color-primary)] shadow-sm'
                    : 'bg-[var(--color-surface)] text-[var(--color-text)] border-[var(--color-border)] hover:border-[var(--color-primary-border)]'
                }`}
              >
                <div className="text-xs font-bold">{opt.title}</div>
                <div className={`text-[10px] mt-0.5 ${paperMode === opt.id ? 'opacity-85' : 'text-[var(--color-text-secondary)]'}`}>
                  {opt.desc}
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* Field Kontrol Dokumen (Super Admin dapat mengubah langsung / atur permanen di Pengaturan Sistem) */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800">
          <div>
            <label className="label">No. Dokumen</label>
            <input
              type="text"
              disabled={!isSuper}
              value={noDokumen}
              onChange={(e) => setNoDokumen(e.target.value)}
              className="input min-h-[38px] text-xs disabled:opacity-70"
            />
          </div>
          <div>
            <label className="label">Revisi</label>
            <input
              type="text"
              disabled={!isSuper}
              value={revisi}
              onChange={(e) => setRevisi(e.target.value)}
              placeholder="00"
              className="input min-h-[38px] text-xs disabled:opacity-70"
            />
          </div>
          <div>
            <label className="label">Tgl Dokumen</label>
            <input
              type="text"
              disabled={!isSuper}
              value={tanggalDokumen}
              onChange={(e) => setTanggalDokumen(e.target.value)}
              placeholder="dd-MM-yyyy"
              className="input min-h-[38px] text-xs disabled:opacity-70"
            />
          </div>
          <div>
            <label className="label">Halaman</label>
            <input
              type="text"
              disabled={!isSuper}
              value={halaman}
              onChange={(e) => setHalaman(e.target.value)}
              placeholder="1 dari 1"
              className="input min-h-[38px] text-xs disabled:opacity-70"
            />
          </div>
          <div>
            <label className="label">Divisi</label>
            <input
              type="text"
              value={divisi}
              onChange={(e) => setDivisi(e.target.value)}
              placeholder="Contoh: T&D"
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

        {/* Live Preview Proporsional Persis A5 Landscape (210:148) */}
        <div className="overflow-x-auto pb-2">
          <div className="mx-auto bg-white text-black border border-slate-300 shadow-md p-4 w-[740px] min-h-[521px] flex flex-col justify-between font-sans">
            <div>
              {/* Kop Header */}
              <table className="him-form-table w-full border-collapse border-[1.5px] border-black table-fixed">
                <tbody>
                  <tr style={{ background: '#ffffff' }}>
                    <td rowSpan={4} className="w-[21%] border border-black p-1.5 text-center align-middle bg-white">
                      <img
                        src="/logo-him.png"
                        alt="HIM PT Handal Indonesia Motor"
                        className="max-h-11 max-w-full mx-auto object-contain"
                      />
                    </td>
                    <td className="w-[51%] border border-black py-0.5 px-2 text-center font-bold text-xs tracking-wide bg-white text-black">
                      PT HANDAL INDONESIA MOTOR
                    </td>
                    <td className="w-[13%] border border-black py-0.5 px-1.5 text-[10px] bg-white text-black">No. Dokumen</td>
                    <td className="w-[15%] border border-black py-0.5 px-1.5 text-[10px] font-semibold truncate bg-white text-black">{noDokumen}</td>
                  </tr>
                  <tr style={{ background: '#ffffff' }}>
                    <td rowSpan={3} className="border border-black py-1 px-2 text-center font-extrabold text-base tracking-wide bg-white text-black">
                      FORM PERMINTAAN BARANG
                    </td>
                    <td className="border border-black py-0.5 px-1.5 text-[10px] bg-white text-black">Revisi</td>
                    <td className="border border-black py-0.5 px-1.5 text-[10px] font-semibold bg-white text-black">{revisi}</td>
                  </tr>
                  <tr style={{ background: '#ffffff' }}>
                    <td className="border border-black py-0.5 px-1.5 text-[10px] bg-white text-black">Tanggal</td>
                    <td className="border border-black py-0.5 px-1.5 text-[10px] font-semibold bg-white text-black">{tanggalDokumen}</td>
                  </tr>
                  <tr style={{ background: '#ffffff' }}>
                    <td className="border border-black py-0.5 px-1.5 text-[10px] bg-white text-black">Halaman</td>
                    <td className="border border-black py-0.5 px-1.5 text-[10px] font-semibold bg-white text-black">{halaman}</td>
                  </tr>
                </tbody>
              </table>

              {/* Identitas Pemohon */}
              <div className="flex justify-between gap-4 my-2 px-0.5 text-[11px]">
                <div className="w-[57%] space-y-0.5">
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
                    <span className="flex-1 border-b border-black px-1 font-semibold min-h-[15px]">{divisi}</span>
                  </div>
                </div>
                <div className="w-[41%] space-y-0.5">
                  <div className="flex items-baseline">
                    <span className="w-24 shrink-0">Tgl Permohonan</span>
                    <span className="w-3 shrink-0">:</span>
                    <span className="flex-1 border-b border-black px-1 font-semibold">{formatDateDash(req.tanggal)}</span>
                  </div>
                  <div className="flex items-baseline">
                    <span className="w-24 shrink-0">Tgl Diperlukan</span>
                    <span className="w-3 shrink-0">:</span>
                    <span className="flex-1 border-b border-black px-1 font-semibold min-h-[15px]">{formatDateDash(tglDiperlukan)}</span>
                  </div>
                </div>
              </div>

              {/* Tabel Item (Jumlah + Satuan | Keterangan = Keperluan/Alasan) */}
              <table className="him-form-table w-full border-collapse border-[1.5px] border-black table-fixed mb-2 text-[11px]">
                <thead>
                  <tr style={{ background: '#ffffff' }}>
                    <th className="w-[5%] border border-black border-b-2 py-1 px-1 text-center font-bold text-black normal-case">No.</th>
                    <th className="w-[14%] border border-black border-b-2 py-1 px-1 text-center font-bold text-black normal-case">Kode Barang</th>
                    <th className="w-[37%] border border-black border-b-2 py-1 px-1 text-center font-bold text-black normal-case">Nama Barang</th>
                    <th className="w-[14%] border border-black border-b-2 py-1 px-1 text-center font-bold text-black normal-case">Jumlah</th>
                    <th className="w-[30%] border border-black border-b-2 py-1 px-1 text-center font-bold text-black normal-case">Keterangan</th>
                  </tr>
                </thead>
                <tbody>
                  {Array.from({ length: totalRows }).map((_, idx) => {
                    const it = rawItems[idx];
                    const cols = it ? getItemColumns(it, req.keperluan) : { jumlahText: '', keteranganText: '' };
                    return (
                      <tr key={idx} style={{ background: '#ffffff' }}>
                        <td className="border border-black py-0.5 px-1 text-center h-[23px] text-black">{it ? `${idx + 1}.` : ''}</td>
                        <td className="border border-black py-0.5 px-1 text-center h-[23px] text-[10px] text-black">{it?.kode_barang || ''}</td>
                        <td className="border border-black py-0.5 px-1.5 text-left h-[23px] truncate text-black">{it?.nama_barang || ''}</td>
                        <td className="border border-black py-0.5 px-1 text-center h-[23px] font-bold text-black">{cols.jumlahText}</td>
                        <td className="border border-black py-0.5 px-1.5 text-left h-[23px] truncate text-[10px] text-black">{cols.keteranganText}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Blok Tanda Tangan */}
            <table className="him-form-table w-full border-collapse border-[1.5px] border-black table-fixed text-[11px]">
              <thead>
                <tr style={{ background: '#ffffff' }}>
                  <th rowSpan={2} className="w-[20%] border border-black py-0.5 text-center font-semibold text-black normal-case">Pemohon</th>
                  <th rowSpan={2} className="w-[20%] border border-black py-0.5 text-center font-semibold text-black normal-case">Ka. Dept Ybs</th>
                  <th colSpan={2} className="w-[40%] border border-black py-0.5 text-center font-semibold text-black normal-case">GA Dept</th>
                  <th rowSpan={2} className="w-[20%] border border-black py-0.5 text-center font-semibold text-black normal-case">Diterima</th>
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

        <p className="text-[11px] text-[var(--color-text-secondary)] flex items-center gap-1.5">
          <FileText className="w-3.5 h-3.5 text-[var(--color-primary)] shrink-0" />
          Mode default mencetak pada <b>Kertas A4 Portrait</b> dengan ukuran fisik form terkunci tepat <b>A5 (210 × 148 mm)</b> di setengah atas kertas + garis potong tengah. Pastikan <b>Scale: Default / 100%</b> dan <b>Margins: None / Default</b>.
        </p>
      </div>
    </Modal>
  );
}
