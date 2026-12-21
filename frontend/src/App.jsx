import React from 'react';
import { Loader2 } from 'lucide-react';
import { ToastProvider } from './context/ToastContext';
import { AppProvider, useApp } from './context/AppContext';
import { AppLayout } from './components/layout/AppLayout';
import { ForceChangePasswordScreen, LoginPage } from './pages/LoginPage';
import { DashboardPage } from './pages/DashboardPage';
import { CatalogPage } from './pages/CatalogPage';
import { CategoriesPage } from './pages/CategoriesPage';
import { ItemsPage } from './pages/ItemsPage';
import { StockInPage } from './pages/StockInPage';
import { StockOutPage } from './pages/StockOutPage';
import { StockOpnamePage } from './pages/StockOpnamePage';
import { RequestsPage } from './pages/RequestsPage';
import { ReportsPage } from './pages/ReportsPage';
import { MasterDataPage } from './pages/MasterDataPage';
import { UsersPage } from './pages/UsersPage';
import { SettingsPage } from './pages/SettingsPage';
import { ProfilePage } from './pages/ProfilePage';
import { AuditLogPage } from './pages/AuditLogPage';

function MainRouter() {
  const { user, authLoading, activePage } = useApp();

  if (authLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 bg-[var(--color-bg)]">
        <Loader2 className="w-8 h-8 animate-spin text-[var(--color-primary)]" />
        <p className="text-sm font-semibold text-[var(--color-text-secondary)]">Memverifikasi sesi Anda...</p>
      </div>
    );
  }

  if (!user) {
    return <LoginPage />;
  }

  if (user.must_change_password) {
    return <ForceChangePasswordScreen />;
  }

  const isSuper = user.role === 'SUPER_ADMIN';
  const isAdmin = isSuper || user.role === 'ADMIN_GA';

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return <DashboardPage />;
      case 'catalog':
        return <CatalogPage />;
      case 'requests':
        return <RequestsPage />;
      case 'profile':
        return <ProfilePage />;
      case 'items':
        return isAdmin ? <ItemsPage /> : <DashboardPage />;
      case 'categories':
        return isAdmin ? <CategoriesPage /> : <DashboardPage />;
      case 'stock_in':
        return isAdmin ? <StockInPage /> : <DashboardPage />;
      case 'stock_out':
        return isAdmin ? <StockOutPage /> : <DashboardPage />;
      case 'opname':
        return isAdmin ? <StockOpnamePage /> : <DashboardPage />;
      case 'reports':
        return isAdmin ? <ReportsPage /> : <DashboardPage />;
      case 'master':
        return isAdmin ? <MasterDataPage /> : <DashboardPage />;
      case 'users':
        return isSuper ? <UsersPage /> : <DashboardPage />;
      case 'settings':
        return isSuper ? <SettingsPage /> : <DashboardPage />;
      case 'audit':
        return isSuper ? <AuditLogPage /> : <DashboardPage />;
      default:
        return <DashboardPage />;
    }
  };

  return <AppLayout>{renderPage()}</AppLayout>;
}

export default function App() {
  return (
    <ToastProvider>
      <AppProvider>
        <MainRouter />
      </AppProvider>
    </ToastProvider>
  );
}
