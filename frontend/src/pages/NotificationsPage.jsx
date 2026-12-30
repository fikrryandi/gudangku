import React, { useMemo, useState } from 'react';
import { Bell, CheckCheck, ExternalLink, RefreshCw } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { apiPost } from '../services/api';
import { formatDateTimeID } from '../utils/format';
import { EmptyState } from '../components/ui/CommonUI';

/**
 * Halaman Notifikasi Khusus (Menu Pendukung Dept Head & Semua Role):
 * Menampilkan daftar notifikasi lengkap dengan filter Belum Dibaca dan klik langsung ke detail PO terkait.
 */
export function NotificationsPage() {
  const { user, notifications, unreadCount, refreshNotifications, navigate } = useApp();
  const [filterUnread, setFilterUnread] = useState(false);

  const isDeptHead = user?.role === 'DEPT_HEAD';

  const displayed = useMemo(
    () => (filterUnread ? notifications.filter((n) => !n.is_read) : notifications),
    [notifications, filterUnread]
  );

  const handleMarkAll = async () => {
    try {
      await apiPost('mark_notification_read', { mark_all: true });
      refreshNotifications(false);
    } catch {
      // Abaikan
    }
  };

  const handleClickNotif = async (n) => {
    if (!n.is_read) {
      try {
        await apiPost('mark_notification_read', { id: n.id });
        refreshNotifications(false);
      } catch {
        // Abaikan
      }
    }
    if (n.ref_type === 'PO' && n.ref_id) {
      const targetPage = isDeptHead && /menunggu approval po/i.test(n.judul || '') ? 'po_approvals' : 'po_monitoring';
      navigate(targetPage, { openPoId: n.ref_id });
    } else if (/permintaan/i.test(n.judul || '') && !isDeptHead) {
      navigate('requests');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setFilterUnread(false)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition ${
              !filterUnread
                ? 'bg-[var(--color-primary)] text-[var(--color-primary-fg)] border-[var(--color-primary)]'
                : 'bg-[var(--color-surface)] text-[var(--color-text-secondary)] border-[var(--color-border)]'
            }`}
          >
            Semua ({notifications.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterUnread(true)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border transition ${
              filterUnread
                ? 'bg-[var(--color-primary)] text-[var(--color-primary-fg)] border-[var(--color-primary)]'
                : 'bg-[var(--color-surface)] text-[var(--color-text-secondary)] border-[var(--color-border)]'
            }`}
          >
            Belum Dibaca ({unreadCount})
          </button>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => refreshNotifications(false)} className="btn-secondary btn-sm">
            <RefreshCw className="w-4 h-4" /> Segarkan
          </button>
          {unreadCount > 0 && (
            <button type="button" onClick={handleMarkAll} className="btn-primary btn-sm">
              <CheckCheck className="w-4 h-4" /> Tandai Semua Dibaca
            </button>
          )}
        </div>
      </div>

      {displayed.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="Tidak ada notifikasi"
          description={filterUnread ? 'Semua notifikasi sudah Anda baca.' : 'Notifikasi pengajuan PO & update status akan muncul di sini.'}
        />
      ) : (
        <div className="card divide-y divide-[var(--color-border)] overflow-hidden">
          {displayed.map((n) => (
            <button
              key={n.id}
              type="button"
              onClick={() => handleClickNotif(n)}
              className={`w-full text-left p-4 sm:p-5 flex items-start justify-between gap-3 transition hover:bg-[var(--color-surface-hover)] ${
                n.is_read ? 'opacity-75' : 'bg-[var(--color-primary-soft)]/70'
              }`}
            >
              <div className="space-y-1 min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  {!n.is_read && <span className="w-2 h-2 rounded-full bg-[var(--color-primary)] shrink-0" />}
                  <span className="text-sm font-extrabold text-[var(--color-text)]">{n.judul}</span>
                  {n.ref_type === 'PO' && (
                    <span className="badge bg-[var(--color-primary)] text-[var(--color-primary-fg)] text-[10px]">
                      Purchase Order
                    </span>
                  )}
                </div>
                <p className="text-xs text-[var(--color-text-secondary)] leading-relaxed">{n.pesan}</p>
                <div className="text-[11px] text-[var(--color-text-muted)]">{formatDateTimeID(n.created_at)}</div>
              </div>
              {n.ref_type === 'PO' && n.ref_id && (
                <span className="btn-secondary btn-sm shrink-0">
                  Buka PO <ExternalLink className="w-3.5 h-3.5" />
                </span>
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
