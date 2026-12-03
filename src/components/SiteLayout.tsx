import React, { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ChevronDown,
  Globe,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Phone,
  X,
} from 'lucide-react';
import { OfficialLogo } from './OfficialLogo';
import { LoadingScreen } from './LoadingScreen';
import { SupportedLang, useSite } from '../context/SiteContext';

export const SiteLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { data, loading, lang, setLang, t } = useSite();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<'products' | 'resources' | null>(null);

  if (loading && !data) {
    return <LoadingScreen fullScreen label="Loading THE RAYA Export Platform..." />;
  }

  const settings = data?.settings || {};
  const announcementEnabled = settings.announcement_enabled !== '0';
  const announcementText =
    settings.announcement_text ||
    'Exporting 100% Natural Himalayan Pink Salt from Pakistan to the World  ·  International B2B Inquiries Welcome';

  const whatsappEnabled = settings.whatsapp_enabled !== '0' && Boolean(settings.whatsapp_number);
  const whatsappHref = `https://wa.me/${(settings.whatsapp_number || '923223895306').replace(/[^0-9]/g, '')}?text=${encodeURIComponent(
    'Hello THE RAYA Export Desk, I would like to inquire about Himalayan Pink Salt exports.'
  )}`;

  const categories = data?.categories || [];
  const isMaintenance = data?.maintenanceMode && !location.pathname.startsWith('/admin');

  if (isMaintenance) {
    return (
      <div className="min-h-screen bg-[#FAF2F1] flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white border border-[#EED9D6] rounded-xl p-10 text-center shadow-sm">
          <OfficialLogo variant="footer" src={settings.logo_url} className="mx-auto mb-6" />
          <h1 className="font-serif-display text-3xl text-[#292426] font-semibold mb-3">
            Scheduled Platform Maintenance
          </h1>
          <p className="text-[#777174] text-sm leading-relaxed mb-6">
            THE RAYA website is currently undergoing scheduled catalog updates. For urgent B2B export inquiries,
            please reach our trade desk directly.
          </p>
          <a
            href={`mailto:${settings.contact_email || 'info@rayapinksalt.store'}`}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#6E202A] text-white text-sm font-medium"
          >
            <Mail className="w-4 h-4" />
            {settings.contact_email || 'info@rayapinksalt.store'}
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#292426]">
      {/* 1. Slim Announcement Bar */}
      {announcementEnabled && (
        <div className="bg-[#6E202A] text-white text-xs py-2 px-4 text-center tracking-wide">
          <div className="max-w-[1200px] mx-auto truncate">{announcementText}</div>
        </div>
      )}

      {/* 2. Main Navigation (3-zone header contract matching Reference Image 2) */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#EFE3E1]">
        <div className="max-w-[1240px] mx-auto px-4 sm:px-6 h-20 sm:h-24 flex items-center justify-between gap-6">
          {/* Zone 1: Official THE RAYA Horizontal Logo */}
          <Link to="/" className="shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#6E202A] rounded">
            <OfficialLogo variant="header" src={settings.logo_url} />
          </Link>

          {/* Zone 2: Desktop Navigation Links */}
          <nav aria-label="Main navigation" className="hidden lg:flex items-center gap-7 text-sm font-medium text-[#292426]">
            <Link
              to="/"
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                location.pathname === '/' ? 'border-[#6E202A] text-[#6E202A]' : 'border-transparent hover:text-[#6E202A]'
              }`}
            >
              Home
            </Link>
            <Link
              to="/about"
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                location.pathname === '/about' ? 'border-[#6E202A] text-[#6E202A]' : 'border-transparent hover:text-[#6E202A]'
              }`}
            >
              About Us
            </Link>

            {/* Products Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => setOpenDropdown('products')}
              onMouseLeave={() => setOpenDropdown(null)}
            >
              <button
                type="button"
                aria-expanded={openDropdown === 'products'}
                onClick={() => setOpenDropdown(openDropdown === 'products' ? null : 'products')}
                className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  location.pathname.startsWith('/products')
                    ? 'border-[#6E202A] text-[#6E202A]'
                    : 'border-transparent hover:text-[#6E202A]'
                }`}
              >
                Products
                <ChevronDown className="w-3.5 h-3.5 opacity-70" />
              </button>
              {openDropdown === 'products' && (
                <div className="absolute left-0 top-full pt-2 w-64 z-50">
                  <div className="bg-white border border-[#EAD9D6] rounded-xl shadow-lg py-2">
                    <Link
                      to="/products"
                      onClick={() => setOpenDropdown(null)}
                      className="block px-4 py-2 text-xs font-semibold uppercase tracking-wider text-[#6E202A] hover:bg-[#FAF2F1]"
                    >
                      All Pink Salt Products
                    </Link>
                    <div className="border-t border-[#F2E6E4] my-1" />
                    {categories.map((cat) => (
                      <Link
                        key={cat.id}
                        to={`/products?category=${cat.slug}`}
                        onClick={() => setOpenDropdown(null)}
                        className="block px-4 py-2 text-sm text-[#292426] hover:bg-[#FAF2F1] hover:text-[#6E202A]"
                      >
                        {cat.name}
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <Link
              to="/why-pink-salt"
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                location.pathname === '/why-pink-salt'
                  ? 'border-[#6E202A] text-[#6E202A]'
                  : 'border-transparent hover:text-[#6E202A]'
              }`}
            >
              Why Pink Salt
            </Link>
            <Link
              to="/export"
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                location.pathname === '/export'
                  ? 'border-[#6E202A] text-[#6E202A]'
                  : 'border-transparent hover:text-[#6E202A]'
              }`}
            >
              Export
            </Link>

            {/* Resources Dropdown */}
            <div
              className="relative"
              onMouseEnter={() => setOpenDropdown('resources')}
              onMouseLeave={() => setOpenDropdown(null)}
            >
              <button
                type="button"
                aria-expanded={openDropdown === 'resources'}
                onClick={() => setOpenDropdown(openDropdown === 'resources' ? null : 'resources')}
                className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                  ['/resources', '/packaging', '/quality', '/faq'].includes(location.pathname)
                    ? 'border-[#6E202A] text-[#6E202A]'
                    : 'border-transparent hover:text-[#6E202A]'
                }`}
              >
                Resources
                <ChevronDown className="w-3.5 h-3.5 opacity-70" />
              </button>
              {openDropdown === 'resources' && (
                <div className="absolute left-0 top-full pt-2 w-60 z-50">
                  <div className="bg-white border border-[#EAD9D6] rounded-xl shadow-lg py-2">
                    <Link
                      to="/packaging"
                      onClick={() => setOpenDropdown(null)}
                      className="block px-4 py-2 text-sm text-[#292426] hover:bg-[#FAF2F1] hover:text-[#6E202A]"
                    >
                      Packaging Options
                    </Link>
                    <Link
                      to="/private-label"
                      onClick={() => setOpenDropdown(null)}
                      className="block px-4 py-2 text-sm text-[#292426] hover:bg-[#FAF2F1] hover:text-[#6E202A]"
                    >
                      Private Label Customization
                    </Link>
                    <Link
                      to="/quality"
                      onClick={() => setOpenDropdown(null)}
                      className="block px-4 py-2 text-sm text-[#292426] hover:bg-[#FAF2F1] hover:text-[#6E202A]"
                    >
                      Quality & Certifications
                    </Link>
                    <Link
                      to="/resources"
                      onClick={() => setOpenDropdown(null)}
                      className="block px-4 py-2 text-sm text-[#292426] hover:bg-[#FAF2F1] hover:text-[#6E202A]"
                    >
                      Trade Insights & Blog
                    </Link>
                    <Link
                      to="/faq"
                      onClick={() => setOpenDropdown(null)}
                      className="block px-4 py-2 text-sm text-[#292426] hover:bg-[#FAF2F1] hover:text-[#6E202A]"
                    >
                      Export FAQs
                    </Link>
                  </div>
                </div>
              )}
            </div>

            <Link
              to="/contact"
              className={`whitespace-nowrap shrink-0 py-1 border-b-2 transition-colors ${
                location.pathname === '/contact'
                  ? 'border-[#6E202A] text-[#6E202A]'
                  : 'border-transparent hover:text-[#6E202A]'
              }`}
            >
              Contact Us
            </Link>
          </nav>

          {/* Zone 3: Language Selector + Primary CTA + Mobile Trigger */}
          <div className="flex items-center gap-3 shrink-0">
            <div className="hidden sm:flex items-center gap-1 text-xs text-[#777174]">
              <Globe className="w-3.5 h-3.5 text-[#BD7770]" />
              <label htmlFor="site-lang-select" className="sr-only">
                Select language
              </label>
              <select
                id="site-lang-select"
                value={lang}
                onChange={(e) => setLang(e.target.value as SupportedLang)}
                className="bg-transparent font-medium text-[#292426] focus:outline-none cursor-pointer py-1"
              >
                <option value="EN">EN</option>
                <option value="AR">AR</option>
                <option value="FR">FR</option>
                <option value="DE">DE</option>
              </select>
            </div>

            <Link
              to="/quote"
              className="hidden sm:inline-flex items-center justify-center px-5 py-2.5 text-sm font-medium text-white bg-[#6E202A] hover:bg-[#581820] transition-colors rounded-[var(--raya-radius)] whitespace-nowrap shrink-0 shadow-xs"
            >
              {t('getQuote')}
            </Link>

            <button
              type="button"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-lg border border-[#EAD9D6] text-[#292426] hover:bg-[#FAF2F1]"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-[#EFE3E1] bg-white px-4 py-4 space-y-1">
            {[
              ['Home', '/'],
              ['About Us', '/about'],
              ['Products', '/products'],
              ['Why Pink Salt', '/why-pink-salt'],
              ['Export Information', '/export'],
              ['Packaging Options', '/packaging'],
              ['Private Label Customization', '/private-label'],
              ['Quality & Certifications', '/quality'],
              ['Resources & Blog', '/resources'],
              ['FAQ', '/faq'],
              ['Contact Us', '/contact'],
            ].map(([label, href]) => (
              <Link
                key={href}
                to={href}
                onClick={() => setMobileOpen(false)}
                className="block px-3 py-2.5 rounded-lg text-sm font-medium text-[#292426] hover:bg-[#FAF2F1] hover:text-[#6E202A]"
              >
                {label}
              </Link>
            ))}
            <div className="pt-3 flex items-center gap-3">
              <select
                aria-label="Mobile language selector"
                value={lang}
                onChange={(e) => setLang(e.target.value as SupportedLang)}
                className="px-3 py-2.5 rounded-lg border border-[#EAD9D6] text-sm"
              >
                <option value="EN">EN</option>
                <option value="AR">AR</option>
                <option value="FR">FR</option>
                <option value="DE">DE</option>
              </select>
              <Link
                to="/quote"
                onClick={() => setMobileOpen(false)}
                className="flex-1 text-center px-4 py-2.5 rounded-lg bg-[#6E202A] text-white text-sm font-medium"
              >
                {t('getQuote')}
              </Link>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1">{children}</main>

      {/* 16. Complete 4-Column Footer */}
      <footer className="bg-[#FAF2F1] border-t border-[#EAD9D6] pt-14 pb-8 text-[#292426]">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10 pb-12 border-b border-[#EAD9D6]">
            {/* Col 1: Brand */}
            <div className="space-y-4">
              <OfficialLogo variant="footer" src={settings.logo_url} />
              <p className="text-sm text-[#777174] leading-relaxed">
                {settings.site_tagline || 'PURE ORIGINS. GLOBAL QUALITY.'} Direct Pakistani exporter of authentic
                Himalayan Pink Salt for global food, retail, and industrial markets.
              </p>
              <div className="flex items-center gap-3 pt-1">
                {['LinkedIn', 'Instagram', 'Facebook', 'YouTube'].map((net) => {
                  const key = `social_${net.toLowerCase()}`;
                  const href = settings[key] || '#';
                  return (
                    <a
                      key={net}
                      href={href}
                      target="_blank"
                      rel="noreferrer"
                      aria-label={`THE RAYA on ${net}`}
                      className="text-xs font-medium text-[#6E202A] hover:underline"
                    >
                      {net}
                    </a>
                  );
                })}
              </div>
            </div>

            {/* Col 2: Quick Links */}
            <div>
              <h3 className="font-serif-display text-lg font-semibold text-[#292426] mb-4">Quick Links</h3>
              <ul className="space-y-2.5 text-sm text-[#777174]">
                <li><Link to="/" className="hover:text-[#6E202A]">Home</Link></li>
                <li><Link to="/about" className="hover:text-[#6E202A]">About Us</Link></li>
                <li><Link to="/why-pink-salt" className="hover:text-[#6E202A]">Why Pink Salt</Link></li>
                <li><Link to="/resources" className="hover:text-[#6E202A]">Trade Resources & Blog</Link></li>
                <li><Link to="/faq" className="hover:text-[#6E202A]">FAQs</Link></li>
                <li><Link to="/contact" className="hover:text-[#6E202A]">Contact Us</Link></li>
              </ul>
            </div>

            {/* Col 3: Products */}
            <div>
              <h3 className="font-serif-display text-lg font-semibold text-[#292426] mb-4">Our Products</h3>
              <ul className="space-y-2.5 text-sm text-[#777174]">
                {(data?.products || []).slice(0, 6).map((p) => (
                  <li key={p.id}>
                    <Link to={`/products/${p.slug}`} className="hover:text-[#6E202A]">
                      {p.name}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {/* Col 4: Export & Contact */}
            <div>
              <h3 className="font-serif-display text-lg font-semibold text-[#292426] mb-4">Export & Contact</h3>
              <ul className="space-y-2.5 text-sm text-[#777174] mb-5">
                <li><Link to="/export" className="hover:text-[#6E202A]">Export Information</Link></li>
                <li><Link to="/packaging" className="hover:text-[#6E202A]">Packaging Options</Link></li>
                <li><Link to="/private-label" className="hover:text-[#6E202A]">Private Label Customization</Link></li>
                <li><Link to="/quality" className="hover:text-[#6E202A]">Quality & Certifications</Link></li>
                <li><Link to="/quote" className="hover:text-[#6E202A]">Request a B2B Quote</Link></li>
              </ul>
              <div className="space-y-2 text-xs text-[#777174]">
                <div className="flex items-start gap-2">
                  <Phone className="w-3.5 h-3.5 text-[#BD7770] shrink-0 mt-0.5" />
                  <a
                    href={`tel:${(settings.contact_phone || '+92 322 3895306').replace(/\s+/g, '')}`}
                    className="hover:text-[#6E202A] transition-colors"
                  >
                    {settings.contact_phone || '+92 322 3895306'}
                  </a>
                </div>
                <div className="flex items-start gap-2">
                  <Mail className="w-3.5 h-3.5 text-[#BD7770] shrink-0 mt-0.5" />
                  <span>{settings.contact_email || 'info@rayapinksalt.store'}</span>
                </div>
                <div className="flex items-start gap-2">
                  <MapPin className="w-3.5 h-3.5 text-[#BD7770] shrink-0 mt-0.5" />
                  <span>{settings.business_address || '90 A-Waseem St, Nazir Garden Sociaty, Lahore, Pakistan'}</span>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#777174]">
            <p>© {new Date().getFullYear()} {settings.site_name || 'THE RAYA'}. All rights reserved.</p>
            <div className="flex flex-wrap items-center gap-5">
              <Link to="/privacy-policy" className="hover:text-[#6E202A]">Privacy Policy</Link>
              <Link to="/terms-and-conditions" className="hover:text-[#6E202A]">Terms & Conditions</Link>
              <Link to="/shipping-delivery" className="hover:text-[#6E202A]">Shipping & Delivery</Link>
              <Link to="/cookie-policy" className="hover:text-[#6E202A]">Cookie Policy</Link>
            </div>
          </div>
        </div>
      </footer>

      {/* Configurable Floating WhatsApp Button */}
      {whatsappEnabled && (
        <a
          href={whatsappHref}
          target="_blank"
          rel="noreferrer"
          aria-label="Chat with THE RAYA Export Desk on WhatsApp"
          className="fixed bottom-5 right-5 z-40 w-12 h-12 rounded-full bg-[#16A34A] hover:bg-[#15803D] text-white shadow-lg flex items-center justify-center transition-transform hover:scale-105"
        >
          <MessageCircle className="w-6 h-6" />
        </a>
      )}
    </div>
  );
};
