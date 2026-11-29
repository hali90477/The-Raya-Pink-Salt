import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Mountain } from 'lucide-react';

export const NotFoundPage: React.FC = () => {
  return (
    <div className="min-h-[65vh] flex items-center justify-center bg-[#FAF2F1]/50 px-4 py-16">
      <div className="max-w-lg w-full bg-white border border-[#EAD9D6] rounded-2xl p-10 text-center space-y-5">
        <Mountain className="w-10 h-10 text-[#BD7770] mx-auto" strokeWidth={1.5} />
        <div className="text-xs font-mono tracking-[0.2em] uppercase text-[#BD7770]">ERROR 404</div>
        <h1 className="font-serif-display text-4xl font-semibold text-[#292426]">Page Not Found</h1>
        <p className="text-sm text-[#777174] leading-relaxed">
          The page or product specification you are looking for may have moved or been updated.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          <Link to="/" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#6E202A] text-white text-sm font-medium">
            <ArrowLeft className="w-4 h-4" /> Return Home
          </Link>
          <Link to="/products" className="px-5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm font-medium text-[#292426]">
            Browse Catalog
          </Link>
        </div>
      </div>
    </div>
  );
};
