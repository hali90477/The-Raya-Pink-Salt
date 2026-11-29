/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { SiteLayout } from './components/SiteLayout';
import { LoadingOverlay } from './components/LoadingOverlay';
import { LoadingScreen } from './components/LoadingScreen';
import { FirebaseProvider } from './context/FirebaseContext';
import { SiteProvider } from './context/SiteContext';
import { AboutPage } from './pages/public/AboutPage';
import { BlogDetailPage } from './pages/public/BlogDetailPage';
import { BlogListPage } from './pages/public/BlogListPage';
import { ContactPage } from './pages/public/ContactPage';
import { DynamicCmsPage } from './pages/public/DynamicCmsPage';
import { ExportPage } from './pages/public/ExportPage';
import { HomePage } from './pages/public/HomePage';
import { NotFoundPage } from './pages/public/NotFoundPage';
import { PackagingPage } from './pages/public/PackagingPage';
import { ProductDetailPage } from './pages/public/ProductDetailPage';
import { ProductsPage } from './pages/public/ProductsPage';
import { QualityPage } from './pages/public/QualityPage';
import { QuotePage } from './pages/public/QuotePage';
import { WhyPinkSaltPage } from './pages/public/WhyPinkSaltPage';
import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { InstallWizardPage } from './pages/install/InstallWizardPage';

const ScrollToTop: React.FC = () => {
  const { pathname } = useLocation();
  const [loadingRoute, setLoadingRoute] = useState(false);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
    setLoadingRoute(true);
    const timer = setTimeout(() => setLoadingRoute(false), 300);
    return () => clearTimeout(timer);
  }, [pathname]);

  if (loadingRoute) {
    return (
      <div className="fixed inset-0 z-50 bg-[#FAF2F1]">
        <LoadingScreen fullScreen label="Loading page..." />
      </div>
    );
  }

  return null;
};

const PublicRoutes: React.FC = () => (
  <SiteLayout>
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/about" element={<AboutPage />} />
      <Route path="/products" element={<ProductsPage />} />
      <Route path="/products/:slug" element={<ProductDetailPage />} />
      <Route path="/why-pink-salt" element={<WhyPinkSaltPage />} />
      <Route path="/export" element={<ExportPage />} />
      <Route path="/packaging" element={<PackagingPage />} />
      <Route path="/quality" element={<QualityPage />} />
      <Route path="/resources" element={<BlogListPage />} />
      <Route path="/resources/:slug" element={<BlogDetailPage />} />
      <Route path="/contact" element={<ContactPage />} />
      <Route path="/quote" element={<QuotePage />} />
      <Route path="/faq" element={<DynamicCmsPage slug="faq" fallbackTitle="Frequently Asked Questions" />} />
      <Route path="/privacy-policy" element={<DynamicCmsPage slug="privacy-policy" fallbackTitle="Privacy Policy" />} />
      <Route path="/terms-and-conditions" element={<DynamicCmsPage slug="terms-and-conditions" fallbackTitle="Terms & Conditions" />} />
      <Route path="/shipping-delivery" element={<DynamicCmsPage slug="shipping-delivery" fallbackTitle="Shipping & Delivery Policy" />} />
      <Route path="/cookie-policy" element={<DynamicCmsPage slug="cookie-policy" fallbackTitle="Cookie Policy" />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  </SiteLayout>
);

export default function App() {
  return (
    <ErrorBoundary>
      <FirebaseProvider>
        <SiteProvider>
          <BrowserRouter>
            <ScrollToTop />
            <Routes>
              <Route path="/admin/*" element={<AdminDashboardPage />} />
              <Route path="/install" element={<InstallWizardPage />} />
              <Route path="/*" element={<PublicRoutes />} />
            </Routes>
          </BrowserRouter>
        </SiteProvider>
      </FirebaseProvider>
    </ErrorBoundary>
  );
}
