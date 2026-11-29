import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Award,
  BarChart3,
  Cloud,
  ExternalLink,
  FileCheck2,
  FileSpreadsheet,
  FileText,
  Globe,
  Image as ImageIcon,
  Inbox,
  LayoutGrid,
  LogOut,
  Mail,
  Menu,
  Package,
  Palette,
  Search,
  Settings,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { OfficialLogo } from '../../components/OfficialLogo';
import type { AdminUser } from '../../types/raya';
import { AdminAuthScreen } from './AdminAuthScreen';
import {
  AdminExportPanel,
  AdminInquiriesPanel,
  AdminOverviewPanel,
  AdminProductsPanel,
  AdminQuotationsPanel,
} from './AdminCatalogAndCrm';
import {
  AdminBlogPanel,
  AdminCertificationsPanel,
  AdminContentBuilderPanel,
  AdminDesignCustomizerPanel,
  AdminMediaPanel,
} from './AdminContentAndDesign';
import { AdminFirebasePanel } from './AdminFirebasePanel';
import {
  AdminNewsletterPanel,
  AdminSecurityPanel,
  AdminSettingsAndSeoPanel,
  AdminUsersPanel,
} from './AdminSystemModules';

type AdminTabId =
  | 'overview'
  | 'inquiries'
  | 'quotations'
  | 'products'
  | 'export'
  | 'builder'
  | 'content'
  | 'design'
  | 'blog'
  | 'media'
  | 'certifications'
  | 'newsletter'
  | 'users'
  | 'settings'
  | 'seo'
  | 'firebase'
  | 'security';

interface NavTabDef {
  id: AdminTabId;
  label: string;
  group: 'Operations' | 'CMS & Design' | 'System';
  permission: string;
  icon: React.ComponentType<{ className?: string }>;
}

const ADMIN_TABS: NavTabDef[] = [
  { id: 'overview', label: 'Dashboard', group: 'Operations', permission: 'dashboard.view', icon: BarChart3 },
  { id: 'inquiries', label: 'Inquiries & CRM', group: 'Operations', permission: 'inquiries.manage', icon: Inbox },
  { id: 'quotations', label: 'Quotations & PDF', group: 'Operations', permission: 'quotations.manage', icon: FileSpreadsheet },
  { id: 'products', label: 'Products & Catalog', group: 'Operations', permission: 'products.manage', icon: Package },
  { id: 'export', label: 'Export & Packaging', group: 'Operations', permission: 'export.manage', icon: Globe },
  { id: 'builder', label: 'Page Builder', group: 'CMS & Design', permission: 'cms.manage', icon: LayoutGrid },
  { id: 'content', label: 'Content & Pages', group: 'CMS & Design', permission: 'cms.manage', icon: FileText },
  { id: 'design', label: 'Design Customizer', group: 'CMS & Design', permission: 'design.manage', icon: Palette },
  { id: 'blog', label: 'Blog & Articles', group: 'CMS & Design', permission: 'blog.manage', icon: FileCheck2 },
  { id: 'media', label: 'Media Library', group: 'CMS & Design', permission: 'media.manage', icon: ImageIcon },
  { id: 'certifications', label: 'Certifications', group: 'CMS & Design', permission: 'certifications.manage', icon: Award },
  { id: 'newsletter', label: 'Newsletter', group: 'System', permission: 'newsletter.manage', icon: Mail },
  { id: 'users', label: 'Users & Roles', group: 'System', permission: 'users.manage', icon: Users },
  { id: 'settings', label: 'Site & SMTP', group: 'System', permission: 'settings.manage', icon: Settings },
  { id: 'seo', label: 'SEO & Sitemap', group: 'System', permission: 'settings.manage', icon: Search },
  { id: 'firebase', label: 'Cloud Sync (Firebase)', group: 'System', permission: 'settings.manage', icon: Cloud },
  { id: 'security', label: 'Security & Backups', group: 'System', permission: 'security.manage', icon: Shield },
];

export const AdminDashboardPage: React.FC = () => {
  // Keep admin token strictly in React memory (never persisted in localStorage/sessionStorage)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AdminUser | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [suggestedAdminEmail, setSuggestedAdminEmail] = useState<string | undefined>(undefined);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [activeTab, setActiveTab] = useState<AdminTabId>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [prefillInquiry, setPrefillInquiry] = useState<any | null>(null);

  useEffect(() => {
    document.title = 'Admin Dashboard | THE RAYA';
    fetch('/api/auth/status')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json) {
          setNeedsSetup(Boolean(json.needsSetup));
          if (json.suggestedAdminEmail) {
            setSuggestedAdminEmail(json.suggestedAdminEmail);
          }
        }
      })
      .catch(() => undefined)
      .finally(() => setCheckingAuth(false));
  }, []);

  const apiFetch = useCallback(
    async (url: string, init: RequestInit = {}) => {
      const headers = new Headers(init.headers || {});
      if (token) headers.set('Authorization', `Bearer ${token}`);
      const res = await fetch(url, { ...init, headers });
      if (res.status === 401) {
        setToken(null);
        setUser(null);
      }
      return res;
    },
    [token]
  );

  const handleLogout = async () => {
    if (token) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      }).catch(() => undefined);
    }
    setToken(null);
    setUser(null);
  };

  if (checkingAuth) {
    return (
      <div className="min-h-screen bg-[#FAF2F1] flex items-center justify-center text-sm text-[#777174]">
        Checking administrator session...
      </div>
    );
  }

  if (!token || !user) {
    return (
      <AdminAuthScreen
        needsSetup={needsSetup}
        suggestedEmail={suggestedAdminEmail}
        onAuthenticated={(newToken, authUser) => {
          setToken(newToken);
          setUser(authUser);
          setNeedsSetup(false);
        }}
      />
    );
  }

  const hasPermission = (perm: string) =>
    user.permissions.includes('*') || user.permissions.includes(perm);

  const allowedTabs = ADMIN_TABS.filter((t) => hasPermission(t.permission));
  const groups: Array<'Operations' | 'CMS & Design' | 'System'> = ['Operations', 'CMS & Design', 'System'];

  const renderSidebarContent = () => (
    <div className="flex flex-col h-full bg-white border-r border-[#EAD9D6]">
      <div className="p-5 border-b border-[#EFE3E1] flex items-center justify-between">
        <Link to="/" className="block">
          <OfficialLogo variant="footer" />
        </Link>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-1.5 rounded-lg border border-[#EAD9D6]"
          aria-label="Close admin menu"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto p-3 space-y-3.5" aria-label="Admin Navigation">
        {groups.map((grp) => {
          const items = allowedTabs.filter((t) => t.group === grp);
          if (items.length === 0) return null;
          return (
            <div key={grp} className="space-y-0.5">
              <div className="px-3 pb-0.5 text-[10px] font-bold uppercase tracking-[0.16em] text-[#BD7770]">
                {grp}
              </div>
              {items.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(tab.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center gap-2.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[#6E202A] text-white'
                        : 'text-[#292426] hover:bg-[#FAF2F1] hover:text-[#6E202A]'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#EFE3E1] space-y-3 text-xs">
        <div className="bg-[#FAF2F1] rounded-lg p-3">
          <div className="font-semibold text-[#292426] truncate">{user.fullName}</div>
          <div className="text-[11px] text-[#777174] truncate">{user.roleName}</div>
        </div>
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-[#EAD9D6] text-[#6E202A] font-medium hover:bg-[#FAF2F1]"
        >
          <LogOut className="w-3.5 h-3.5" /> Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#FAF2F1]/55 flex text-[#292426]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="w-72 max-w-[85vw] h-full shadow-xl">{renderSidebarContent()}</div>
          <button
            type="button"
            aria-label="Close backdrop"
            className="flex-1 bg-black/40"
            onClick={() => setMobileMenuOpen(false)}
          />
        </div>
      )}

      {/* Main Content Workspace */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="bg-white border-b border-[#EAD9D6] px-4 sm:px-8 h-16 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 rounded-lg border border-[#EAD9D6]"
              aria-label="Open admin menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#BD7770]">
                THE RAYA EXPORT SUITE
              </span>
              <h1 className="font-serif-display text-lg sm:text-xl font-semibold leading-none text-[#292426]">
                {ADMIN_TABS.find((t) => t.id === activeTab)?.label || 'Dashboard'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/"
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#EAD9D6] bg-white text-xs font-medium text-[#6E202A] hover:bg-[#FAF2F1]"
            >
              View Website <ExternalLink className="w-3.5 h-3.5" />
            </Link>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-8 max-w-7xl w-full mx-auto">
          {activeTab === 'overview' && (
            <AdminOverviewPanel
              apiFetch={apiFetch}
              onNavigate={(tab) => setActiveTab(tab as AdminTabId)}
            />
          )}
          {activeTab === 'inquiries' && (
            <AdminInquiriesPanel
              apiFetch={apiFetch}
              onCreateQuoteFromInquiry={(inq) => {
                setPrefillInquiry(inq);
                setActiveTab('quotations');
              }}
            />
          )}
          {activeTab === 'quotations' && (
            <AdminQuotationsPanel
              apiFetch={apiFetch}
              prefillInquiry={prefillInquiry}
              onClearPrefill={() => setPrefillInquiry(null)}
            />
          )}
          {activeTab === 'products' && <AdminProductsPanel apiFetch={apiFetch} />}
          {activeTab === 'export' && <AdminExportPanel apiFetch={apiFetch} />}
          {activeTab === 'builder' && <AdminContentBuilderPanel apiFetch={apiFetch} mode="builder" />}
          {activeTab === 'content' && <AdminContentBuilderPanel apiFetch={apiFetch} mode="content" />}
          {activeTab === 'design' && <AdminDesignCustomizerPanel apiFetch={apiFetch} />}
          {activeTab === 'blog' && <AdminBlogPanel apiFetch={apiFetch} />}
          {activeTab === 'media' && <AdminMediaPanel apiFetch={apiFetch} token={token} />}
          {activeTab === 'certifications' && <AdminCertificationsPanel apiFetch={apiFetch} token={token} />}
          {activeTab === 'newsletter' && <AdminNewsletterPanel apiFetch={apiFetch} />}
          {activeTab === 'users' && <AdminUsersPanel apiFetch={apiFetch} />}
          {activeTab === 'settings' && <AdminSettingsAndSeoPanel apiFetch={apiFetch} mode="settings" />}
          {activeTab === 'seo' && <AdminSettingsAndSeoPanel apiFetch={apiFetch} mode="seo" />}
          {activeTab === 'firebase' && <AdminFirebasePanel />}
          {activeTab === 'security' && <AdminSecurityPanel apiFetch={apiFetch} />}
        </main>
      </div>
    </div>
  );
};
