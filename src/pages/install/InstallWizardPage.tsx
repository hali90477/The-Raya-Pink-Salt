import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Cloud, ArrowRight } from 'lucide-react';
import { OfficialLogo } from '../../components/OfficialLogo';

export const InstallWizardPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-[#FAF2F1] flex items-center justify-center p-4 sm:p-6">
      <div className="max-w-lg w-full bg-white border border-[#EAD9D6] rounded-2xl p-8 shadow-sm text-center space-y-5">
        <OfficialLogo variant="auth" className="mx-auto" />
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs font-semibold">
          <CheckCircle2 className="w-4 h-4" /> Firebase Cloud Backend Active
        </div>
        <h1 className="font-serif-display text-3xl font-semibold text-[#292426]">
          No Manual Database Setup Required
        </h1>
        <p className="text-sm text-[#777174] leading-relaxed">
          THE RAYA runs directly on Firebase Cloud Firestore and Firebase Authentication. Products, categories,
          company settings, blogs, inquiries, and quotations persist automatically in real time.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link
            to="/admin"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#6E202A] text-white text-xs font-semibold hover:bg-[#581820]"
          >
            <Cloud className="w-4 h-4" /> Open Firebase Admin Panel
          </Link>
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg border border-[#EAD9D6] bg-white text-xs font-medium text-[#292426] hover:bg-[#FAF2F1]"
          >
            Public Website <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
};
