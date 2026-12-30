import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Printer, FileSpreadsheet, CheckCircle2, Image as ImageIcon } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { formatDateID, formatDateTimeID, formatNumber, formatRupiah } from '../../utils/format';
import { exportToExcel } from '../../utils/excel';

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/**
 * Membangun HTML dokumen cetak resmi A4 Portrait:
 * "BUKTI PURCHASE ORDER & SERAH TERIMA BARANG (PO)" — PT HANDAL INDONESIA MOTOR
 * Seluruh garis & teks 100% hitam-putih formal agar tajam dicetak di printer kantor maupun disimpan ke PDF.
 */
function buildPOPrintHtml({ po, companyName, logoAbsUrl, qrDataUrl, includePhotos }) {
  const items = po.items || [];

  const itemRowsHtml = items
    .map((it, idx) => `
      <tr>
        <td class="c-no">${idx + 1}</td>
        <td class="c-name">
          <div class="bold">${escapeHtml(it.nama_barang)}</div>
          ${it.spesifikasi ? `<div class="sub">Spek: ${escapeHtml(it.spesifikasi)}</div>` : ''}
          ${it.catatan ? `<div class="sub">Catatan: ${escapeHtml(it.catatan)}</div>` : ''}
        </td>
        <td class="c-cat">${escapeHtml(it.kode_kategori || it.nama_kategori || '-')}</td>
        <td class="c-qty">${escapeHtml(formatNumber(it.qty))} ${escapeHtml(it.satuan || 'Unit')}</td>
        <td class="c-num">${it.estimasi_harga_satuan > 0 ? escapeHtml(formatRupiah(it.estimasi_harga_satuan)) : '-'}</td>
        <td class="c-num bold">${it.estimasi_subtotal > 0 ? escapeHtml(formatRupiah(it.estimasi_subtotal)) : '-'}</td>
      </tr>
    `)
    .join('');

  const auditSteps = [
    {
      tahap: '1. Pengajuan PO',
      pic: `${po.nama_pemohon} (${po.nip_pemohon || '-'})`,
      waktu: formatDateTimeID(po.created_at),
      status: 'Terkirim',
      catatan: po.tujuan_keperluan || '-'
    },
    {
      tahap: '2. Verifikasi Admin GA',
      pic: po.ga_verified_name || '-',
      waktu: po.ga_verified_at ? formatDateTimeID(po.ga_verified_at) : '-',
      status: po.ga_status || '-',
      catatan: (po.ga_stock_unavailable_confirmed ? '[Stok Gudang Kosong Terkonfirmasi] ' : '') + (po.ga_notes || '-')
    },
    {
      tahap: '3. Approval Dept Head',
      pic: po.dh_approved_name || '-',
      waktu: po.dh_approved_at ? formatDateTimeID(po.dh_approved_at) : '-',
      status: po.dh_status || '-',
      catatan: po.dh_notes || '-'
    },
    {
      tahap: '4. Pembelian & Penerimaan Gudang',
      pic: po.purchased_name || '-',
      waktu: po.ready_at ? formatDateTimeID(po.ready_at) : po.purchase_started_at ? formatDateTimeID(po.purchase_started_at) : '-',
      status: po.purchase_status || '-',
      catatan: (po.vendor_name ? `Vendor: ${po.vendor_name}. ` : '') + (po.purchase_notes || '-')
    },
    {
      tahap: '5. Penyerahan ke Pemohon',
      pic: po.handed_over_name || '-',
      waktu: po.handed_over_at ? formatDateTimeID(po.handed_over_at) : '-',
      status: po.handover_status || '-',
      catatan: po.handover_notes || '-'
    },
    {
      tahap: '6. Konfirmasi Penerimaan Pemohon',
      pic: po.confirmed_at ? po.nama_pemohon : '-',
      waktu: po.confirmed_at ? formatDateTimeID(po.confirmed_at) : '-',
      status: po.status === 'Selesai' ? 'Diterima & Selesai' : 'Belum Dikonfirmasi',
      catatan: po.confirmation_notes || '-'
    }
  ];

  const auditRowsHtml = auditSteps
    .map((s) => `
      <tr>
        <td class="bold">${escapeHtml(s.tahap)}</td>
        <td>${escapeHtml(s.pic)}</td>
        <td class="c-center nowrap">${escapeHtml(s.waktu)}</td>
        <td class="c-center bold">${escapeHtml(s.status)}</td>
        <td>${escapeHtml(s.catatan)}</td>
      </tr>
    `)
    .join('');

  const hasPhotos = includePhotos && (po.purchase_proof_url || po.handover_proof_url);
  const photosHtml = hasPhotos
    ? `
      <div class="section-title">LAMPIRAN FOTO BUKTI TRANSAKSI & SERAH TERIMA</div>
      <div class="photos-grid">
        ${po.purchase_proof_url ? `
          <div class="photo-box">
            <div class="photo-lbl">Bukti Pembelian / Nota</div>
            <img src="${escapeHtml(po.purchase_proof_url)}" referrerpolicy="no-referrer" alt="Bukti Pembelian" />
          </div>
        ` : ''}
        ${po.handover_proof_url ? `
          <div class="photo-box">
            <div class="photo-lbl">Bukti Serah Terima ke Pemohon</div>
            <img src="${escapeHtml(po.handover_proof_url)}" referrerpolicy="no-referrer" alt="Bukti Serah Terima" />
          </div>
        ` : ''}
      </div>
    `
    : '';

  return `<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8" />
  <title>Bukti PO - ${escapeHtml(po.no_po)}</title>
  <style>
    @page { size: A4 portrait; margin: 12mm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body {
      font-family: Arial, Helvetica, sans-serif;
      color: #000000;
      background: #ffffff;
      font-size: 10px;
      line-height: 1.35;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .doc { width: 100%; }
    table { width: 100%; border-collapse: collapse; }
    .hdr td { border: 1.2px solid #000; padding: 4px 7px; vertical-align: middle; }
    .hdr-logo { width: 22%; text-align: center; padding: 6px; }
    .hdr-logo img { max-width: 115px; max-height: 46px; object-fit: contain; display: block; margin: 0 auto; }
    .hdr-company { width: 48%; text-align: center; font-weight: 700; font-size: 12px; letter-spacing: 0.4px; }
    .hdr-title { text-align: center; font-weight: 800; font-size: 13px; letter-spacing: 0.3px; }
    .hdr-lbl { width: 12%; font-size: 9px; font-weight: 700; background: #f2f2f2; }
    .hdr-val { width: 18%; font-size: 9.5px; font-weight: 700; }

    .section-title {
      margin-top: 10px;
      margin-bottom: 4px;
      font-size: 9.5px;
      font-weight: 800;
      letter-spacing: 0.4px;
      text-transform: uppercase;
      border-bottom: 1.5px solid #000;
      padding-bottom: 2px;
    }

    .info-tbl td { border: 1px solid #000; padding: 4px 6px; font-size: 9.5px; vertical-align: top; }
    .info-lbl { width: 17%; font-weight: 700; background: #f5f5f5; }
    .info-val { width: 33%; }

    .items-tbl th, .items-tbl td { border: 1px solid #000; padding: 4.5px 6px; font-size: 9.5px; vertical-align: top; }
    .items-tbl th { background: #e9e9e9; font-weight: 800; text-align: center; }
    .items-tbl tfoot td { background: #f5f5f5; font-weight: 800; }

    .audit-tbl th, .audit-tbl td { border: 1px solid #000; padding: 3.5px 5px; font-size: 8.8px; vertical-align: top; }
    .audit-tbl th { background: #e9e9e9; font-weight: 800; text-align: center; }

    .c-no { width: 5%; text-align: center; }
    .c-name { width: 41%; }
    .c-cat { width: 10%; text-align: center; }
    .c-qty { width: 12%; text-align: center; white-space: nowrap; }
    .c-num { width: 16%; text-align: right; white-space: nowrap; }
    .c-center { text-align: center; }
    .nowrap { white-space: nowrap; }
    .bold { font-weight: 700; }
    .sub { font-size: 8.5px; color: #333; margin-top: 1px; }

    .sig-tbl { margin-top: 10px; }
    .sig-tbl th, .sig-tbl td { border: 1px solid #000; text-align: center; padding: 4px 5px; width: 25%; }
    .sig-tbl th { background: #e9e9e9; font-size: 9px; font-weight: 800; }
    .sig-box { height: 68px; vertical-align: bottom !important; position: relative; }
    .sig-stamp {
      display: inline-block;
      border: 1px dashed #444;
      padding: 2px 6px;
      font-size: 8px;
      font-weight: 700;
      margin-bottom: 12px;
      letter-spacing: 0.3px;
    }
    .sig-name { font-weight: 800; font-size: 9.5px; text-decoration: underline; }
    .sig-date { font-size: 8.2px; margin-top: 2px; }

    .photos-grid { display: flex; gap: 10px; margin-top: 6px; }
    .photo-box { flex: 1; border: 1px solid #000; padding: 6px; text-align: center; }
    .photo-lbl { font-size: 9px; font-weight: 700; margin-bottom: 5px; }
    .photo-box img { max-width: 100%; max-height: 170px; object-fit: contain; }

    .footer {
      margin-top: 10px;
      padding-top: 6px;
      border-top: 1px solid #000;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      font-size: 8.2px;
    }
    .qr-img { width: 58px; height: 58px; border: 1px solid #000; padding: 2px; }
  </style>
</head>
<body>
  <div class="doc">
    <!-- KOP DOKUMEN RESMI PT HIM -->
    <table class="hdr">
      <tr>
        <td rowspan="4" class="hdr-logo">
          <img src="${logoAbsUrl}" alt="PT Handal Indonesia Motor" />
        </td>
        <td class="hdr-company">${escapeHtml(companyName)}</td>
        <td class="hdr-lbl">No. PO</td>
        <td class="hdr-val">${escapeHtml(po.no_po)}</td>
      </tr>
      <tr>
        <td rowspan="3" class="hdr-title">BUKTI PURCHASE ORDER &amp; SERAH TERIMA BARANG</td>
        <td class="hdr-lbl">Tanggal PO</td>
        <td class="hdr-val">${escapeHtml(formatDateID(po.tanggal))}</td>
      </tr>
      <tr>
        <td class="hdr-lbl">Status PO</td>
        <td class="hdr-val">${escapeHtml(String(po.status || '').toUpperCase())}</td>
      </tr>
      <tr>
        <td class="hdr-lbl">Halaman</td>
        <td class="hdr-val">1 dari 1</td>
      </tr>
    </table>

    <!-- 1. INFORMASI PEMOHON & PENGADAAN -->
    <div class="section-title">1. Informasi Pemohon &amp; Pengadaan</div>
    <table class="info-tbl">
      <tr>
        <td class="info-lbl">Nama Pemohon</td>
        <td class="info-val bold">${escapeHtml(po.nama_pemohon)}</td>
        <td class="info-lbl">Vendor / Toko</td>
        <td class="info-val">${escapeHtml(po.vendor_name || '-')}</td>
      </tr>
      <tr>
        <td class="info-lbl">NIP</td>
        <td class="info-val">${escapeHtml(po.nip_pemohon || '-')}</td>
        <td class="info-lbl">Estimasi Total</td>
        <td class="info-val bold">${escapeHtml(formatRupiah(po.estimasi_total))}</td>
      </tr>
      <tr>
        <td class="info-lbl">Jabatan / Dept</td>
        <td class="info-val">${escapeHtml(po.jabatan_pemohon || '-')} / ${escapeHtml(po.nama_departemen)}</td>
        <td class="info-lbl">Realisasi Harga</td>
        <td class="info-val bold">${po.actual_total > 0 ? escapeHtml(formatRupiah(po.actual_total)) : '-'}</td>
      </tr>
      <tr>
        <td class="info-lbl">Tujuan / Alasan</td>
        <td colspan="3">${escapeHtml(po.tujuan_keperluan || '-')}</td>
      </tr>
    </table>

    <!-- 2. RINCIAN BARANG PURCHASE ORDER -->
    <div class="section-title">2. Rincian Barang Purchase Order (${items.length} Jenis / ${formatNumber(po.total_qty)} Unit)</div>
    <table class="items-tbl">
      <thead>
        <tr>
          <th class="c-no">No</th>
          <th class="c-name">Nama Barang &amp; Spesifikasi</th>
          <th class="c-cat">Kategori</th>
          <th class="c-qty">Jumlah</th>
          <th class="c-num">Est. Harga Satuan</th>
          <th class="c-num">Est. Subtotal</th>
        </tr>
      </thead>
      <tbody>${itemRowsHtml}</tbody>
      <tfoot>
        <tr>
          <td colspan="5" style="text-align:right;">TOTAL ESTIMASI PURCHASE ORDER</td>
          <td class="c-num">${escapeHtml(formatRupiah(po.estimasi_total))}</td>
        </tr>
        ${po.actual_total > 0 ? `
        <tr>
          <td colspan="5" style="text-align:right;">TOTAL REALISASI PEMBELIAN</td>
          <td class="c-num">${escapeHtml(formatRupiah(po.actual_total))}</td>
        </tr>
        ` : ''}
      </tfoot>
    </table>

    <!-- 3. REKAM JEJAK APPROVAL & PENYERAHAN -->
    <div class="section-title">3. Rekam Jejak Verifikasi, Approval &amp; Serah Terima</div>
    <table class="audit-tbl">
      <thead>
        <tr>
          <th style="width:20%;">Tahapan</th>
          <th style="width:20%;">Penanggung Jawab</th>
          <th style="width:15%;">Waktu</th>
          <th style="width:14%;">Status</th>
          <th style="width:31%;">Catatan</th>
        </tr>
      </thead>
      <tbody>${auditRowsHtml}</tbody>
    </table>

    <!-- 4. LEMBAR PENGESAHAN / TANDA TANGAN FISIK -->
    <table class="sig-tbl">
      <thead>
        <tr>
          <th>Diajukan Oleh<br/>(Pemohon)</th>
          <th>Diverifikasi Oleh<br/>(Admin GA)</th>
          <th>Disetujui Oleh<br/>(Dept Head)</th>
          <th>Diterima Oleh<br/>(Pemohon)</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td class="sig-box">
            <div class="sig-stamp">SUBMITTED ONLINE</div>
            <div class="sig-name">${escapeHtml(po.nama_pemohon)}</div>
            <div class="sig-date">Tgl: ${escapeHtml(formatDateID(po.tanggal))}</div>
          </td>
          <td class="sig-box">
            ${po.ga_status === 'Disetujui' ? '<div class="sig-stamp">VERIFIED BY GA</div>' : ''}
            <div class="sig-name">${escapeHtml(po.ga_verified_name || '........................')}</div>
            <div class="sig-date">Tgl: ${escapeHtml(po.ga_verified_at ? formatDateID(po.ga_verified_at) : '-')}</div>
          </td>
          <td class="sig-box">
            ${po.dh_status === 'Disetujui' ? '<div class="sig-stamp">APPROVED DIGITAL</div>' : ''}
            <div class="sig-name">${escapeHtml(po.dh_approved_name || '........................')}</div>
            <div class="sig-date">Tgl: ${escapeHtml(po.dh_approved_at ? formatDateID(po.dh_approved_at) : '-')}</div>
          </td>
          <td class="sig-box">
            ${po.status === 'Selesai' ? '<div class="sig-stamp">DITERIMA &amp; SELESAI</div>' : ''}
            <div class="sig-name">${escapeHtml(po.status === 'Selesai' ? po.nama_pemohon : '........................')}</div>
            <div class="sig-date">Tgl: ${escapeHtml(po.confirmed_at ? formatDateID(po.confirmed_at) : '-')}</div>
          </td>
        </tr>
      </tbody>
    </table>

    ${photosHtml}

    <div class="footer">
      <div>
        <div class="bold">Dokumen Bukti Fisik Resmi — Sistem Inventory Gudang GA (${escapeHtml(companyName)})</div>
        <div>Dicetak pada: ${escapeHtml(formatDateTimeID(new Date().toISOString()))} WIB • Nomor Referensi: ${escapeHtml(po.no_po)} (${escapeHtml(po.id)})</div>
        <div>Dokumen ini merupakan bukti sah pengajuan, approval 2 tahap, pembelian, dan serah terima barang PO.</div>
      </div>
      ${qrDataUrl ? `<img src="${qrDataUrl}" alt="QR Verifikasi" class="qr-img" />` : ''}
    </div>
  </div>
  <script>
    window.onload = function() {
      setTimeout(function() { window.print(); }, 450);
    };
  </script>
</body>
</html>`;
}

/**
 * Modal Pratinjau & Cetak / Simpan PDF / Export Excel Bukti Fisik Purchase Order (PO).
 */
export function PODocumentPrintModal({ po, open, onClose }) {
  const { settings } = useApp();
  const toast = useToast();

  const [qrDataUrl, setQrDataUrl] = useState('');
  const [includePhotos, setIncludePhotos] = useState(true);

  const companyName = settings?.nama_perusahaan || 'PT HANDAL INDONESIA MOTOR';
  const logoAbsUrl = `${window.location.origin}/logo-him.png`;

  useEffect(() => {
    if (!open || !po) return;
    const qrPayload = [
      `PO:${po.no_po}`,
      `PEMOHON:${po.nama_pemohon}`,
      `DEPT:${po.nama_departemen}`,
      `GA:${po.ga_verified_name || '-'}`,
      `DH:${po.dh_approved_name || '-'}`,
      `STATUS:${po.status}`,
      `TOTAL:${po.actual_total > 0 ? po.actual_total : po.estimasi_total}`
    ].join(' | ');
    QRCode.toDataURL(qrPayload, { width: 160, margin: 1 })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [open, po]);

  if (!open || !po) return null;

  const handlePrintPdf = () => {
    const html = buildPOPrintHtml({
      po,
      companyName,
      logoAbsUrl,
      qrDataUrl,
      includePhotos
    });
    const win = window.open('', '_blank', 'width=960,height=780');
    if (!win) {
      toast.warning('Pop-up diblokir browser. Izinkan pop-up untuk mencetak / menyimpan PDF.');
      return;
    }
    win.document.open();
    win.document.write(html);
    win.document.close();
  };

  const handleExportExcel = async () => {
    try {
      const rows = (po.items || []).map((it) => ({
        'No. PO': po.no_po,
        'Tanggal PO': formatDateID(po.tanggal),
        Pemohon: po.nama_pemohon,
        NIP: po.nip_pemohon || '-',
        Departemen: po.nama_departemen,
        'Nama Barang': it.nama_barang,
        Kategori: it.nama_kategori || '-',
        Spesifikasi: it.spesifikasi || '-',
        Qty: it.qty,
        Satuan: it.satuan || 'Unit',
        'Estimasi Harga Satuan': it.estimasi_harga_satuan || 0,
        'Estimasi Subtotal': it.estimasi_subtotal || 0,
        'Vendor / Toko': po.vendor_name || '-',
        'Realisasi Total PO': po.actual_total || 0,
        'Verifikator Admin GA': po.ga_verified_name || '-',
        'Approval Dept Head': po.dh_approved_name || '-',
        'Status Akhir': po.status
      }));
      await exportToExcel(rows, `Bukti_PO_${po.no_po}.xlsx`, 'BuktiPO', {
        companyName,
        title: `Bukti Purchase Order & Serah Terima — ${po.no_po} (${po.status})`,
        period: `Tanggal Pengajuan: ${formatDateID(po.tanggal)} • Selesai: ${po.confirmed_at ? formatDateID(po.confirmed_at) : '-'}`
      });
      toast.success(`File Excel Bukti_PO_${po.no_po}.xlsx berhasil diunduh.`);
    } catch (err) {
      toast.error(err.message || 'Gagal mengunduh file Excel PO.');
    }
  };

  const hasPhotos = Boolean(po.purchase_proof_url || po.handover_proof_url);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Dokumen Bukti Fisik PO — ${po.no_po}`}
      subtitle="Pratinjau dokumen resmi A4 untuk dicetak fisik, disimpan sebagai PDF, atau diunduh ke Excel."
      size="xl"
      footer={
        <div className="w-full flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            {hasPhotos && (
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[var(--color-text-secondary)] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includePhotos}
                  onChange={(e) => setIncludePhotos(e.target.checked)}
                  className="w-4 h-4 rounded accent-[var(--color-primary)]"
                />
                <ImageIcon className="w-3.5 h-3.5" /> Sertakan foto bukti saat cetak
              </label>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={onClose} className="btn-secondary btn-sm">
              Tutup
            </button>
            <button type="button" onClick={handleExportExcel} className="btn-secondary btn-sm">
              <FileSpreadsheet className="w-4 h-4 text-[var(--color-success)]" /> Unduh Excel (.xlsx)
            </button>
            <button type="button" onClick={handlePrintPdf} className="btn-primary btn-sm">
              <Printer className="w-4 h-4" /> Cetak / Simpan PDF (A4)
            </button>
          </div>
        </div>
      }
    >
      {/* Pratinjau Kertas A4 Hitam-Putih Formal (terisolasi dengan class him-form-table) */}
      <div className="bg-slate-200 dark:bg-slate-950 p-3 sm:p-5 rounded-2xl overflow-x-auto">
        <div className="bg-white text-black mx-auto shadow-elevated p-5 sm:p-7 min-w-[680px] max-w-[794px] space-y-4 text-[11px] leading-snug">
          {/* Kop ISO PT HIM */}
          <table className="him-form-table w-full border-collapse border border-black">
            <tbody>
              <tr>
                <td rowSpan={4} className="border border-black p-2 w-[22%] text-center align-middle">
                  <img src="/logo-him.png" alt="PT HIM" className="max-w-[110px] max-h-[44px] object-contain mx-auto" />
                </td>
                <td className="border border-black p-1.5 w-[46%] text-center font-bold text-xs tracking-wide">
                  {companyName}
                </td>
                <td className="border border-black px-2 py-1 w-[13%] font-bold text-[10px]">No. PO</td>
                <td className="border border-black px-2 py-1 w-[19%] font-bold text-[10px]">{po.no_po}</td>
              </tr>
              <tr>
                <td rowSpan={3} className="border border-black p-2 text-center font-extrabold text-[13px] align-middle">
                  BUKTI PURCHASE ORDER &amp; SERAH TERIMA BARANG
                </td>
                <td className="border border-black px-2 py-1 font-bold text-[10px]">Tanggal PO</td>
                <td className="border border-black px-2 py-1 font-bold text-[10px]">{formatDateID(po.tanggal)}</td>
              </tr>
              <tr>
                <td className="border border-black px-2 py-1 font-bold text-[10px]">Status PO</td>
                <td className="border border-black px-2 py-1 font-extrabold text-[10px] uppercase">{po.status}</td>
              </tr>
              <tr>
                <td className="border border-black px-2 py-1 font-bold text-[10px]">Halaman</td>
                <td className="border border-black px-2 py-1 font-bold text-[10px]">1 dari 1</td>
              </tr>
            </tbody>
          </table>

          {/* 1. Info Pemohon & Pengadaan */}
          <div>
            <div className="font-extrabold text-[10px] uppercase border-b-2 border-black pb-0.5 mb-1.5">
              1. Informasi Pemohon &amp; Pengadaan
            </div>
            <table className="him-form-table w-full border-collapse border border-black text-[10.5px]">
              <tbody>
                <tr>
                  <td className="border border-black px-2 py-1 font-bold w-[17%]">Nama Pemohon</td>
                  <td className="border border-black px-2 py-1 font-bold w-[33%]">{po.nama_pemohon}</td>
                  <td className="border border-black px-2 py-1 font-bold w-[17%]">Vendor / Toko</td>
                  <td className="border border-black px-2 py-1 w-[33%]">{po.vendor_name || '-'}</td>
                </tr>
                <tr>
                  <td className="border border-black px-2 py-1 font-bold">NIP</td>
                  <td className="border border-black px-2 py-1">{po.nip_pemohon || '-'}</td>
                  <td className="border border-black px-2 py-1 font-bold">Estimasi Total</td>
                  <td className="border border-black px-2 py-1 font-bold">{formatRupiah(po.estimasi_total)}</td>
                </tr>
                <tr>
                  <td className="border border-black px-2 py-1 font-bold">Jabatan / Dept</td>
                  <td className="border border-black px-2 py-1">{po.jabatan_pemohon || '-'} / {po.nama_departemen}</td>
                  <td className="border border-black px-2 py-1 font-bold">Realisasi Harga</td>
                  <td className="border border-black px-2 py-1 font-bold">{po.actual_total > 0 ? formatRupiah(po.actual_total) : '-'}</td>
                </tr>
                <tr>
                  <td className="border border-black px-2 py-1 font-bold">Tujuan / Alasan</td>
                  <td colSpan={3} className="border border-black px-2 py-1">{po.tujuan_keperluan || '-'}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* 2. Rincian Barang */}
          <div>
            <div className="font-extrabold text-[10px] uppercase border-b-2 border-black pb-0.5 mb-1.5">
              2. Rincian Barang Purchase Order ({(po.items || []).length} Jenis / {formatNumber(po.total_qty)} Unit)
            </div>
            <table className="him-form-table w-full border-collapse border border-black text-[10.5px]">
              <thead>
                <tr>
                  <th className="border border-black px-2 py-1.5 text-center w-[5%]">No</th>
                  <th className="border border-black px-2 py-1.5 text-left">Nama Barang &amp; Spesifikasi</th>
                  <th className="border border-black px-2 py-1.5 text-center w-[11%]">Kategori</th>
                  <th className="border border-black px-2 py-1.5 text-center w-[13%]">Jumlah</th>
                  <th className="border border-black px-2 py-1.5 text-right w-[16%]">Est. Harga</th>
                  <th className="border border-black px-2 py-1.5 text-right w-[16%]">Subtotal</th>
                </tr>
              </thead>
              <tbody>
                {(po.items || []).map((it, idx) => (
                  <tr key={it.id || idx}>
                    <td className="border border-black px-2 py-1 text-center">{idx + 1}</td>
                    <td className="border border-black px-2 py-1">
                      <div className="font-bold">{it.nama_barang}</div>
                      {it.spesifikasi && <div className="text-[9.5px]">Spek: {it.spesifikasi}</div>}
                      {it.catatan && <div className="text-[9.5px]">Catatan: {it.catatan}</div>}
                    </td>
                    <td className="border border-black px-2 py-1 text-center">{it.kode_kategori || it.nama_kategori || '-'}</td>
                    <td className="border border-black px-2 py-1 text-center whitespace-nowrap">{formatNumber(it.qty)} {it.satuan || 'Unit'}</td>
                    <td className="border border-black px-2 py-1 text-right whitespace-nowrap">{it.estimasi_harga_satuan > 0 ? formatRupiah(it.estimasi_harga_satuan) : '-'}</td>
                    <td className="border border-black px-2 py-1 text-right font-bold whitespace-nowrap">{it.estimasi_subtotal > 0 ? formatRupiah(it.estimasi_subtotal) : '-'}</td>
                  </tr>
                ))}
                <tr>
                  <td colSpan={5} className="border border-black px-2 py-1.5 text-right font-extrabold">
                    TOTAL ESTIMASI PURCHASE ORDER
                  </td>
                  <td className="border border-black px-2 py-1.5 text-right font-extrabold whitespace-nowrap">
                    {formatRupiah(po.estimasi_total)}
                  </td>
                </tr>
                {po.actual_total > 0 && (
                  <tr>
                    <td colSpan={5} className="border border-black px-2 py-1.5 text-right font-extrabold">
                      TOTAL REALISASI PEMBELIAN
                    </td>
                    <td className="border border-black px-2 py-1.5 text-right font-extrabold whitespace-nowrap">
                      {formatRupiah(po.actual_total)}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* 3. Lembar Pengesahan / Tanda Tangan Fisik */}
          <div>
            <div className="font-extrabold text-[10px] uppercase border-b-2 border-black pb-0.5 mb-1.5">
              3. Pengesahan &amp; Tanda Terima Fisik
            </div>
            <table className="him-form-table w-full border-collapse border border-black text-[10px] text-center">
              <thead>
                <tr>
                  <th className="border border-black py-1.5 w-1/4">Diajukan Oleh (Pemohon)</th>
                  <th className="border border-black py-1.5 w-1/4">Diverifikasi (Admin GA)</th>
                  <th className="border border-black py-1.5 w-1/4">Disetujui (Dept Head)</th>
                  <th className="border border-black py-1.5 w-1/4">Diterima Oleh (Pemohon)</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="border border-black p-2 h-24 align-bottom">
                    <div className="inline-block border border-dashed border-black px-1.5 py-0.5 text-[8.5px] font-bold mb-2">SUBMITTED</div>
                    <div className="font-extrabold underline">{po.nama_pemohon}</div>
                    <div className="text-[9px]">Tgl: {formatDateID(po.tanggal)}</div>
                  </td>
                  <td className="border border-black p-2 h-24 align-bottom">
                    {po.ga_status === 'Disetujui' && (
                      <div className="inline-block border border-dashed border-black px-1.5 py-0.5 text-[8.5px] font-bold mb-2">VERIFIED GA</div>
                    )}
                    <div className="font-extrabold underline">{po.ga_verified_name || '..................'}</div>
                    <div className="text-[9px]">Tgl: {po.ga_verified_at ? formatDateID(po.ga_verified_at) : '-'}</div>
                  </td>
                  <td className="border border-black p-2 h-24 align-bottom">
                    {po.dh_status === 'Disetujui' && (
                      <div className="inline-block border border-dashed border-black px-1.5 py-0.5 text-[8.5px] font-bold mb-2">APPROVED</div>
                    )}
                    <div className="font-extrabold underline">{po.dh_approved_name || '..................'}</div>
                    <div className="text-[9px]">Tgl: {po.dh_approved_at ? formatDateID(po.dh_approved_at) : '-'}</div>
                  </td>
                  <td className="border border-black p-2 h-24 align-bottom">
                    {po.status === 'Selesai' && (
                      <div className="inline-block border border-dashed border-black px-1.5 py-0.5 text-[8.5px] font-bold mb-2">DITERIMA</div>
                    )}
                    <div className="font-extrabold underline">{po.status === 'Selesai' ? po.nama_pemohon : '..................'}</div>
                    <div className="text-[9px]">Tgl: {po.confirmed_at ? formatDateID(po.confirmed_at) : '-'}</div>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Lampiran Foto Bukti (jika ada & dicentang) */}
          {hasPhotos && includePhotos && (
            <div className="grid grid-cols-2 gap-3 pt-1">
              {po.purchase_proof_url && (
                <div className="border border-black p-2 text-center">
                  <div className="font-bold text-[9.5px] mb-1">Bukti Pembelian / Nota</div>
                  <img src={po.purchase_proof_url} referrerPolicy="no-referrer" alt="Bukti Pembelian" className="max-h-36 mx-auto object-contain" />
                </div>
              )}
              {po.handover_proof_url && (
                <div className="border border-black p-2 text-center">
                  <div className="font-bold text-[9.5px] mb-1">Bukti Serah Terima</div>
                  <img src={po.handover_proof_url} referrerPolicy="no-referrer" alt="Bukti Serah Terima" className="max-h-36 mx-auto object-contain" />
                </div>
              )}
            </div>
          )}

          {/* Footer + QR Verifikasi */}
          <div className="pt-2 border-t border-black flex items-center justify-between gap-3 text-[9px]">
            <div className="space-y-0.5">
              <div className="font-bold flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Dokumen Bukti Fisik Resmi — Sistem Inventory Gudang GA ({companyName})
              </div>
              <div>No. Referensi: <b>{po.no_po}</b> • Status: <b>{po.status}</b></div>
            </div>
            {qrDataUrl && <img src={qrDataUrl} alt="QR Verifikasi PO" className="w-14 h-14 border border-black p-0.5 shrink-0" />}
          </div>
        </div>
      </div>
    </Modal>
  );
}
