import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Lock, ShieldCheck, UserPlus } from 'lucide-react';
import { OfficialLogo } from '../../components/OfficialLogo';
import type { AdminUser } from '../../types/raya';

interface AdminAuthScreenProps {
  needsSetup: boolean;
  suggestedEmail?: string;
  onAuthenticated: (token: string, user: AdminUser) => void;
}

export const AdminAuthScreen: React.FC<AdminAuthScreenProps> = ({ needsSetup, suggestedEmail, onAuthenticated }) => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState(needsSetup && suggestedEmail ? suggestedEmail : '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const endpoint = needsSetup ? '/api/auth/setup-first-admin' : '/api/auth/login';
      const payload = needsSetup ? { fullName, email, password } : { email, password };
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Authentication failed.');
      } else {
        onAuthenticated(json.token, json.user);
      }
    } catch {
      setError('Network error while authenticating.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF2F1] flex items-center justify-center p-4 sm:p-6">
      <div className="max-w-md w-full bg-white border border-[#EAD9D6] rounded-2xl p-8 shadow-sm space-y-6">
        <div className="text-center space-y-2">
          <OfficialLogo variant="auth" className="mx-auto" />
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#BD7770]">
            {needsSetup ? 'FIRST-RUN ADMINISTRATOR SETUP' : 'ADMINISTRATION PORTAL'}
          </p>
          <h1 className="font-serif-display text-3xl font-semibold text-[#292426]">
            {needsSetup ? 'Claim Super Admin Access' : 'Sign In to THE RAYA'}
          </h1>
          <p className="text-xs text-[#777174]">
            {needsSetup
              ? 'Create the initial Super Admin account to manage products, quotations, and CMS settings.'
              : 'Enter your administrator credentials to access the export management dashboard.'}
          </p>
        </div>

        {error && (
          <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {needsSetup && (
            <div>
              <label htmlFor="auth-name" className="block text-xs font-semibold uppercase tracking-wider mb-1">
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g. Hassan Ali"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm focus:outline-none focus:ring-2 focus:ring-[#6E202A]"
              />
            </div>
          )}

          <div>
            <label htmlFor="auth-email" className="block text-xs font-semibold uppercase tracking-wider mb-1">
              Admin Email
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="info@rayapinksalt.store"
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm focus:outline-none focus:ring-2 focus:ring-[#6E202A]"
            />
          </div>

          <div>
            <label htmlFor="auth-password" className="block text-xs font-semibold uppercase tracking-wider mb-1">
              Password {needsSetup && <span className="font-normal text-[#777174]">(8+ chars, letters & numbers)</span>}
            </label>
            <input
              id="auth-password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm focus:outline-none focus:ring-2 focus:ring-[#6E202A]"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-3 rounded-lg bg-[#6E202A] hover:bg-[#581820] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
          >
            {needsSetup ? <UserPlus className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
            {submitting ? 'Authenticating...' : needsSetup ? 'Create Super Admin & Enter' : 'Sign In'}
          </button>
        </form>

        <div className="pt-4 border-t border-[#EFE3E1] flex items-center justify-between text-xs text-[#777174]">
          <Link to="/" className="hover:text-[#6E202A]">
            ← Public Website
          </Link>
          {needsSetup ? (
            <Link to="/install" className="inline-flex items-center gap-1 text-[#6E202A] font-medium hover:underline">
              <ShieldCheck className="w-3.5 h-3.5" /> Full Setup Wizard
            </Link>
          ) : (
            <span>Session Protected</span>
          )}
        </div>
      </div>
    </div>
  );
};
