import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Cloud, LogOut, RefreshCw, ShieldAlert } from 'lucide-react';
import { OfficialLogo } from '../../components/OfficialLogo';
import { useFirebase } from '../../context/FirebaseContext';
import { ROOT_ADMIN_EMAIL } from '../../firebase';

export const AdminAuthScreen: React.FC = () => {
  const {
    user,
    authReady,
    adminChecking,
    authError,
    clearAuthError,
    isFirebaseAdmin,
    isRootAdmin,
    signInWithGoogle,
    signOutFirebase,
  } = useFirebase();
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleGoogleSignIn = async () => {
    setError(null);
    clearAuthError();
    setSubmitting(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-in was cancelled or failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSwitchAccount = async () => {
    setError(null);
    clearAuthError();
    setSubmitting(true);
    try {
      await signOutFirebase();
      await signInWithGoogle();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to switch Google account.');
    } finally {
      setSubmitting(false);
    }
  };

  const displayedError = error || authError;

  return (
    <div className="min-h-screen bg-[#FAF2F1] flex items-center justify-center p-4 sm:p-6">
      <div className="max-w-md w-full bg-white border border-[#EAD9D6] rounded-2xl p-8 shadow-sm space-y-6">
        <div className="text-center space-y-2">
          <OfficialLogo variant="auth" className="mx-auto" />
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#BD7770]">
            FIREBASE ADMIN PORTAL
          </p>
          <h1 className="font-serif-display text-3xl font-semibold text-[#292426]">
            Sign In to THE RAYA
          </h1>
          <p className="text-xs text-[#777174]">
            Manage products, categories, website settings, blogs, B2B inquiries, and quotations directly on Cloud Firestore.
          </p>
        </div>

        {displayedError && (
          <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs">
            {displayedError}
          </div>
        )}

        {adminChecking ? (
          <div className="py-6 text-center text-xs text-[#777174]">
            Verifying administrator permissions...
          </div>
        ) : user && !isFirebaseAdmin && !isRootAdmin ? (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 space-y-2">
              <div className="flex items-center gap-2 font-semibold">
                <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0" />
                Unauthorized Google Account
              </div>
              <p>
                Signed in as <strong>{user.email || 'Unknown user'}</strong>, which is not authorized for THE RAYA admin access.
              </p>
              <p className="text-[11px] text-amber-800">
                Please sign in with root administrator email <strong>{ROOT_ADMIN_EMAIL}</strong> or an authorized team account listed in Firestore admins.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                disabled={submitting || !authReady}
                onClick={() => void handleSwitchAccount()}
                className="flex-1 py-2.5 px-4 rounded-lg bg-[#6E202A] hover:bg-[#581820] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Switch Google Account
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => void signOutFirebase()}
                className="py-2.5 px-4 rounded-lg border border-[#EAD9D6] bg-white text-xs font-medium text-[#6E202A] hover:bg-[#FAF2F1] flex items-center justify-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" /> Sign Out
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <button
              type="button"
              disabled={submitting || !authReady}
              onClick={() => void handleGoogleSignIn()}
              className="w-full py-3 rounded-lg bg-[#6E202A] hover:bg-[#581820] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
            >
              <Cloud className="w-4 h-4" />
              {submitting ? 'Connecting to Firebase...' : 'Sign in with Google'}
            </button>
            <p className="text-[11px] text-center text-[#777174]">
              Protected by Firebase Authentication &amp; Cloud Firestore Security Rules.
            </p>
          </div>
        )}

        <div className="pt-4 border-t border-[#EFE3E1] flex items-center justify-between text-xs text-[#777174]">
          <Link to="/" className="hover:text-[#6E202A]">
            ← Public Website
          </Link>
          <span>Cloud Firestore Backend</span>
        </div>
      </div>
    </div>
  );
};
