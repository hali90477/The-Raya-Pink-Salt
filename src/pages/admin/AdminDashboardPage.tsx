import React, { useEffect, useState } from 'react';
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
  Sparkles,
  Truck,
  Users,
  X,
} from 'lucide-react';
import { OfficialLogo } from '../../components/OfficialLogo';
import { useFirebase, type CloudInquiry } from '../../context/FirebaseContext';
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

import { AdminProductPackagingPanel } from './AdminProductPackagingPanel';
import { AdminShippingPanel } from './AdminShippingPanel';
import { AdminCustomizationPanel } from './AdminCustomizationPanel';

type AdminTabId =
  | 'overview'
  | 'inquiries'
  | 'customization'
  | 'quotations'
  | 'products'
  | 'product-packaging'
  | 'shipping'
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
  icon: React.ComponentType<{ className?: string }>;
}

const ADMIN_TABS: NavTabDef[] = [
  { id: 'overview', label: 'Dashboard', group: 'Operations', icon: BarChart3 },
  { id: 'inquiries', label: 'Inquiries & CRM', group: 'Operations', icon: Inbox },
  { id: 'customization', label: 'Private Label Briefs', group: 'Operations', icon: Sparkles },
  { id: 'quotations', label: 'Quotations & PDF', group: 'Operations', icon: FileSpreadsheet },
  { id: 'products', label: 'Products & Catalog', group: 'Operations', icon: Package },
  { id: 'product-packaging', label: 'Product Packaging', group: 'Operations', icon: LayoutGrid },
  { id: 'shipping', label: 'Shipping & Freight', group: 'Operations', icon: Truck },
  { id: 'export', label: 'Export & Packaging', group: 'Operations', icon: Globe },
  { id: 'builder', label: 'Page Builder', group: 'CMS & Design', icon: LayoutGrid },
  { id: 'content', label: 'Content & Pages', group: 'CMS & Design', icon: FileText },
  { id: 'design', label: 'Design Customizer', group: 'CMS & Design', icon: Palette },
  { id: 'blog', label: 'Blog & Articles', group: 'CMS & Design', icon: FileCheck2 },
  { id: 'media', label: 'Media Library', group: 'CMS & Design', icon: ImageIcon },
  { id: 'certifications', label: 'Certifications', group: 'CMS & Design', icon: Award },
  { id: 'newsletter', label: 'Trade Leads', group: 'System', icon: Mail },
  { id: 'users', label: 'Admin Roles', group: 'System', icon: Users },
  { id: 'settings', label: 'Site Settings', group: 'System', icon: Settings },
  { id: 'seo', label: 'SEO & Metadata', group: 'System', icon: Search },
  { id: 'firebase', label: 'Firebase Sync', group: 'System', icon: Cloud },
  { id: 'security', label: 'Backups & Seed', group: 'System', icon: Shield },
];

export const AdminDashboardPage: React.FC = () => {
  const { user, authReady, adminChecking, isFirebaseAdmin, isRootAdmin, signOutFirebase } = useFirebase();
  const [activeTab, setActiveTab] = useState<AdminTabId>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [prefillInquiry, setPrefillInquiry] = useState<CloudInquiry | null>(null);

  useEffect(() => {
    document.title = 'Admin Dashboard | THE RAYA';
  }, []);

  if (!authReady || adminChecking) {
    return (
      <div className="min-h-screen bg-[#FAF2F1] flex items-center justify-center text-sm text-[#777174]">
        Checking Firebase Admin session...
      </div>
    );
  }

  if (!user || (!isFirebaseAdmin && !isRootAdmin)) {
    return <AdminAuthScreen />;
  }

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
          const items = ADMIN_TABS.filter((t) => t.group === grp);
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
          <div className="font-semibold text-[#292426] truncate">{user.displayName || user.email}</div>
          <div className="text-[11px] text-[#777174] truncate">
            {isRootAdmin ? 'Root Firebase Admin' : 'Firebase Admin'}
          </div>
        </div>
        <button
          type="button"
          onClick={() => void signOutFirebase()}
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
            <AdminOverviewPanel onNavigate={(tab) => setActiveTab(tab as AdminTabId)} />
          )}
          {activeTab === 'inquiries' && (
            <AdminInquiriesPanel
              onCreateQuoteFromInquiry={(inq) => {
                setPrefillInquiry(inq);
                setActiveTab('quotations');
              }}
            />
          )}
          {activeTab === 'customization' && <AdminCustomizationPanel />}
          {activeTab === 'quotations' && (
            <AdminQuotationsPanel
              prefillInquiry={prefillInquiry}
              onClearPrefill={() => setPrefillInquiry(null)}
            />
          )}
          {activeTab === 'products' && <AdminProductsPanel />}
          {activeTab === 'product-packaging' && <AdminProductPackagingPanel />}
          {activeTab === 'shipping' && <AdminShippingPanel />}
          {activeTab === 'export' && <AdminExportPanel />}
          {activeTab === 'builder' && <AdminContentBuilderPanel mode="builder" />}
          {activeTab === 'content' && <AdminContentBuilderPanel mode="content" />}
          {activeTab === 'design' && <AdminDesignCustomizerPanel />}
          {activeTab === 'blog' && <AdminBlogPanel />}
          {activeTab === 'media' && <AdminMediaPanel />}
          {activeTab === 'certifications' && <AdminCertificationsPanel />}
          {activeTab === 'newsletter' && <AdminNewsletterPanel />}
          {activeTab === 'users' && <AdminUsersPanel />}
          {activeTab === 'settings' && <AdminSettingsAndSeoPanel mode="settings" />}
          {activeTab === 'seo' && <AdminSettingsAndSeoPanel mode="seo" />}
          {activeTab === 'firebase' && <AdminFirebasePanel />}
          {activeTab === 'security' && <AdminSecurityPanel />}
        </main>
      </div>
    </div>
  );
};
