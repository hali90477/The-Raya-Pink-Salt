import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Database,
  Globe,
  Lock,
  Server,
  ShieldCheck,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { OfficialLogo } from '../../components/OfficialLogo';

interface ReqCheck {
  key: string;
  label: string;
  passed: boolean;
  detail: string;
  fix: string;
}

const STEPS = [
  'Welcome',
  'Server Check',
  'Database',
  'Website Info',
  'Administrator',
  'Installation',
  'Finish',
];

export const InstallWizardPage: React.FC = () => {
  const [step, setStep] = useState(1);
  const [locked, setLocked] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState(true);
  const [checks, setChecks] = useState<ReqCheck[]>([]);
  const [allPassed, setAllPassed] = useState(false);

  const [dbConfig, setDbConfig] = useState({
    mode: 'sqlite',
    host: 'localhost',
    database: 'theraya_export',
    username: 'theraya_user',
    password: '',
    port: '3306',
  });
  const [dbTestMsg, setDbTestMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const [siteConfig, setSiteConfig] = useState({
    siteName: 'THE RAYA',
    siteUrl: typeof window !== 'undefined' ? window.location.origin : 'https://rayapinksalt.store',
    adminEmail: 'info@rayapinksalt.store',
    timezone: 'Asia/Karachi',
    defaultLanguage: 'EN',
  });

  const [adminConfig, setAdminConfig] = useState({
    fullName: '',
    superAdminEmail: 'info@rayapinksalt.store',
    password: '',
    confirmPassword: '',
  });

  const [installing, setInstalling] = useState(false);
  const [installStepsDone, setInstallStepsDone] = useState<string[]>([]);
  const [installError, setInstallError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    fetch('/api/install/status')
      .then((r) => r.json())
      .then((json) => {
        setLocked(Boolean(json.locked));
        if (json.dbDialect === 'mysql') {
          setDbConfig((prev) => ({ ...prev, mode: 'mysql' }));
        }
        if (json.suggestedAdminEmail) {
          setSiteConfig((prev) => ({ ...prev, adminEmail: json.suggestedAdminEmail }));
          setAdminConfig((prev) => ({ ...prev, superAdminEmail: json.suggestedAdminEmail }));
        }
      })
      .catch(() => {})
      .finally(() => setLoadingStatus(false));
  }, []);

  const runServerChecks = async () => {
    try {
      const res = await fetch('/api/install/check');
      if (res.ok) {
        const json = await res.json();
        setChecks(json.checks || []);
        setAllPassed(Boolean(json.allPassed));
      }
    } catch {
      setAllPassed(false);
    }
  };

  useEffect(() => {
    if (step === 2 && !locked) {
      void runServerChecks();
    }
  }, [step, locked]);

  const testDbConnection = async () => {
    setDbTestMsg(null);
    try {
      const res = await fetch('/api/install/test-db', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(dbConfig),
      });
      const json = await res.json();
      if (res.ok && json.ok) {
        setDbTestMsg({ ok: true, text: json.message });
      } else {
        setDbTestMsg({ ok: false, text: json.error || 'Connection test failed.' });
      }
    } catch {
      setDbTestMsg({ ok: false, text: 'Unable to reach installation server endpoint.' });
    }
  };

  const executeInstallation = async () => {
    setInstalling(true);
    setInstallError(null);
    setFieldErrors({});
    try {
      const res = await fetch('/api/install/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...siteConfig,
          ...adminConfig,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setInstallError(json.error || 'Installation failed.');
        setFieldErrors(json.errors || {});
        if (json.errors?.adminEmail) setStep(4);
        else if (json.errors && Object.keys(json.errors).length > 0) setStep(5);
      } else {
        setInstallStepsDone(json.stepsCompleted || []);
        setStep(7);
      }
    } catch {
      setInstallError('Network error during installation.');
    } finally {
      setInstalling(false);
    }
  };

  if (loadingStatus) {
    return (
      <div className="min-h-screen bg-[#FAF2F1] flex items-center justify-center p-6 text-sm text-[#777174]">
        Checking THE RAYA installation status...
      </div>
    );
  }

  if (locked) {
    return (
      <div className="min-h-screen bg-[#FAF2F1] flex items-center justify-center p-6">
        <div className="max-w-lg w-full bg-white border border-[#EAD9D6] rounded-2xl p-8 sm:p-10 text-center space-y-5 shadow-sm">
          <OfficialLogo variant="auth" className="mx-auto" />
          <div className="w-12 h-12 rounded-full bg-[#FAF2F1] border border-[#EAD9D6] flex items-center justify-center mx-auto text-[#6E202A]">
            <Lock className="w-6 h-6" />
          </div>
          <h1 className="font-serif-display text-3xl font-semibold text-[#292426]">Installer Locked</h1>
          <p className="text-sm text-[#777174] leading-relaxed">
            THE RAYA is already installed and protected by an active installation lock file. Public reinstallation is
            disabled. Authorized Super Admins can manage backups or unlock the installer inside Security Settings.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link to="/" className="px-5 py-2.5 rounded-lg bg-[#6E202A] text-white text-sm font-medium">
              Visit Website
            </Link>
            <Link to="/admin" className="px-5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm font-medium text-[#292426]">
              Open Admin Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF2F1] py-10 px-4 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="text-center space-y-2">
          <OfficialLogo variant="footer" className="mx-auto" />
          <h1 className="font-serif-display text-3xl sm:text-4xl font-semibold text-[#292426]">
            THE RAYA Hosting Installation Wizard
          </h1>
          <p className="text-xs text-[#777174]">WordPress-style Guided Setup · Step {step} of 7</p>
        </div>

        {/* Stepper */}
        <div className="grid grid-cols-7 gap-1.5 bg-white border border-[#EAD9D6] rounded-xl p-2">
          {STEPS.map((label, idx) => {
            const num = idx + 1;
            const active = step === num;
            const done = step > num;
            return (
              <div
                key={label}
                className={`text-center py-2 px-1 rounded-lg text-[11px] font-medium transition-colors ${
                  active
                    ? 'bg-[#6E202A] text-white'
                    : done
                    ? 'bg-[#FAF2F1] text-[#6E202A]'
                    : 'text-[#777174]'
                }`}
              >
                <div className="tabular-nums font-mono text-[10px]">0{num}</div>
                <div className="hidden sm:block truncate">{label}</div>
              </div>
            );
          })}
        </div>

        {/* Wizard Card */}
        <div className="bg-white border border-[#EAD9D6] rounded-2xl p-6 sm:p-10 shadow-xs space-y-6">
          {step === 1 && (
            <div className="space-y-5">
              <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">
                Welcome to THE RAYA Export Platform Setup
              </h2>
              <p className="text-sm text-[#777174] leading-relaxed">
                This guided installer prepares your relational database, checks server permissions, seeds initial
                Himalayan Pink Salt product categories and pages, creates your Super Admin credentials, and locks
                public installer access.
              </p>
              <div className="bg-[#FAF2F1] border border-[#EAD9D6] rounded-xl p-5 space-y-2 text-xs text-[#292426]">
                <div className="font-semibold text-[#6E202A] uppercase tracking-wider">Before You Begin:</div>
                <ul className="list-disc pl-5 space-y-1 text-[#777174]">
                  <li>Verify writable permissions on storage and uploads directories.</li>
                  <li>Prepare your primary business email and Super Admin password.</li>
                  <li>For cPanel shared hosting (PHP 8.2+ / MySQL 8), see the bundled <code className="font-mono">/php-cpanel/</code> installer and <code className="font-mono">INSTALLATION.md</code>.</li>
                </ul>
              </div>
              <div className="flex justify-between items-center pt-2">
                <Link to="/" className="text-xs text-[#777174] hover:underline">
                  Return to Public Website
                </Link>
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#6E202A] text-white text-sm font-medium"
                >
                  Begin Server Check <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="font-serif-display text-2xl font-semibold text-[#292426] flex items-center gap-2">
                  <Server className="w-5 h-5 text-[#6E202A]" /> Server Requirements Check
                </h2>
                <button
                  type="button"
                  onClick={() => void runServerChecks()}
                  className="text-xs font-medium text-[#6E202A] hover:underline"
                >
                  Re-check
                </button>
              </div>
              <div className="divide-y divide-[#EFE3E1] border border-[#EAD9D6] rounded-xl overflow-hidden">
                {checks.map((c) => (
                  <div key={c.key} className="p-4 flex items-start justify-between gap-4 bg-white">
                    <div className="space-y-1">
                      <div className="text-sm font-medium text-[#292426]">{c.label}</div>
                      <div className="text-xs text-[#777174] font-mono break-all">{c.detail}</div>
                      {!c.passed && <div className="text-xs text-amber-700">Fix: {c.fix}</div>}
                    </div>
                    {c.passed ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#16A34A] shrink-0">
                        <CheckCircle2 className="w-4 h-4" /> Pass
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-600 shrink-0">
                        <XCircle className="w-4 h-4" /> Fail
                      </span>
                    )}
                  </div>
                ))}
              </div>
              <div className="flex justify-between pt-2">
                <button type="button" onClick={() => setStep(1)} className="inline-flex items-center gap-1.5 text-sm text-[#777174]">
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <button
                  type="button"
                  disabled={!allPassed}
                  onClick={() => setStep(3)}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#6E202A] text-white text-sm font-medium disabled:opacity-50"
                >
                  Continue to Database <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <h2 className="font-serif-display text-2xl font-semibold text-[#292426] flex items-center gap-2">
                <Database className="w-5 h-5 text-[#6E202A]" /> Database Configuration
              </h2>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setDbConfig({ ...dbConfig, mode: 'sqlite' })}
                  className={`flex-1 p-3 rounded-lg border text-left text-xs ${
                    dbConfig.mode === 'sqlite' ? 'border-[#6E202A] bg-[#FAF2F1]' : 'border-[#EAD9D6]'
                  }`}
                >
                  <div className="font-semibold text-[#292426]">Active Backend DB (SQLite / Env MySQL)</div>
                  <div className="text-[#777174] mt-0.5">Uses configured Hostinger MySQL pool or local /data/theraya.db.</div>
                </button>
                <button
                  type="button"
                  onClick={() => setDbConfig({ ...dbConfig, mode: 'mysql' })}
                  className={`flex-1 p-3 rounded-lg border text-left text-xs ${
                    dbConfig.mode === 'mysql' ? 'border-[#6E202A] bg-[#FAF2F1]' : 'border-[#EAD9D6]'
                  }`}
                >
                  <div className="font-semibold text-[#292426]">Hostinger MySQL / MariaDB Test</div>
                  <div className="text-[#777174] mt-0.5">Verify live MySQL host, database, user, and password connection.</div>
                </button>
              </div>

              {dbConfig.mode === 'mysql' && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="db-host" className="block text-xs font-semibold uppercase mb-1">Database Host</label>
                    <input
                      id="db-host"
                      value={dbConfig.host}
                      onChange={(e) => setDbConfig({ ...dbConfig, host: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="db-name" className="block text-xs font-semibold uppercase mb-1">Database Name</label>
                    <input
                      id="db-name"
                      value={dbConfig.database}
                      onChange={(e) => setDbConfig({ ...dbConfig, database: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="db-user" className="block text-xs font-semibold uppercase mb-1">Username</label>
                    <input
                      id="db-user"
                      value={dbConfig.username}
                      onChange={(e) => setDbConfig({ ...dbConfig, username: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="db-pass" className="block text-xs font-semibold uppercase mb-1">Password</label>
                    <input
                      id="db-pass"
                      type="password"
                      value={dbConfig.password}
                      onChange={(e) => setDbConfig({ ...dbConfig, password: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="db-port" className="block text-xs font-semibold uppercase mb-1">Port</label>
                    <input
                      id="db-port"
                      value={dbConfig.port}
                      onChange={(e) => setDbConfig({ ...dbConfig, port: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] text-sm"
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => void testDbConnection()}
                  className="px-4 py-2 rounded-lg border border-[#BD7770] text-xs font-semibold text-[#6E202A] hover:bg-[#FAF2F1]"
                >
                  Test Connection
                </button>
                {dbTestMsg && (
                  <span className={`text-xs ${dbTestMsg.ok ? 'text-[#16A34A]' : 'text-rose-600'}`}>{dbTestMsg.text}</span>
                )}
              </div>

              <div className="flex justify-between pt-2">
                <button type="button" onClick={() => setStep(2)} className="inline-flex items-center gap-1.5 text-sm text-[#777174]">
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(4)}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#6E202A] text-white text-sm font-medium"
                >
                  Website Configuration <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-5">
              <h2 className="font-serif-display text-2xl font-semibold text-[#292426] flex items-center gap-2">
                <Globe className="w-5 h-5 text-[#6E202A]" /> Website Configuration
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="inst-siteName" className="block text-xs font-semibold uppercase mb-1">Website Name</label>
                  <input
                    id="inst-siteName"
                    value={siteConfig.siteName}
                    onChange={(e) => setSiteConfig({ ...siteConfig, siteName: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="inst-siteUrl" className="block text-xs font-semibold uppercase mb-1">Website URL</label>
                  <input
                    id="inst-siteUrl"
                    value={siteConfig.siteUrl}
                    onChange={(e) => setSiteConfig({ ...siteConfig, siteUrl: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm"
                  />
                </div>
                <div>
                  <label htmlFor="inst-adminEmail" className="block text-xs font-semibold uppercase mb-1">Public Export Email *</label>
                  <input
                    id="inst-adminEmail"
                    type="email"
                    value={siteConfig.adminEmail}
                    onChange={(e) => setSiteConfig({ ...siteConfig, adminEmail: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm"
                  />
                  {fieldErrors.adminEmail && <p className="text-xs text-rose-600 mt-1">{fieldErrors.adminEmail}</p>}
                </div>
                <div>
                  <label htmlFor="inst-tz" className="block text-xs font-semibold uppercase mb-1">Timezone</label>
                  <select
                    id="inst-tz"
                    value={siteConfig.timezone}
                    onChange={(e) => setSiteConfig({ ...siteConfig, timezone: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm bg-white"
                  >
                    <option value="Asia/Karachi">Asia/Karachi (PKT)</option>
                    <option value="UTC">UTC</option>
                    <option value="Asia/Dubai">Asia/Dubai (GST)</option>
                    <option value="Europe/London">Europe/London</option>
                    <option value="America/New_York">America/New_York</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="inst-lang" className="block text-xs font-semibold uppercase mb-1">Default Language</label>
                  <select
                    id="inst-lang"
                    value={siteConfig.defaultLanguage}
                    onChange={(e) => setSiteConfig({ ...siteConfig, defaultLanguage: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm bg-white"
                  >
                    <option value="EN">English (EN)</option>
                    <option value="AR">Arabic (AR)</option>
                    <option value="FR">French (FR)</option>
                    <option value="DE">German (DE)</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-between pt-2">
                <button type="button" onClick={() => setStep(3)} className="inline-flex items-center gap-1.5 text-sm text-[#777174]">
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(5)}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#6E202A] text-white text-sm font-medium"
                >
                  Create Administrator <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-5">
              <h2 className="font-serif-display text-2xl font-semibold text-[#292426] flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-[#6E202A]" /> Create Super Administrator
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="adm-name" className="block text-xs font-semibold uppercase mb-1">Full Name *</label>
                  <input
                    id="adm-name"
                    value={adminConfig.fullName}
                    onChange={(e) => setAdminConfig({ ...adminConfig, fullName: e.target.value })}
                    placeholder="e.g. Hassan Ali"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm"
                  />
                  {fieldErrors.fullName && <p className="text-xs text-rose-600 mt-1">{fieldErrors.fullName}</p>}
                </div>
                <div>
                  <label htmlFor="adm-email" className="block text-xs font-semibold uppercase mb-1">Admin Login Email *</label>
                  <input
                    id="adm-email"
                    type="email"
                    value={adminConfig.superAdminEmail}
                    onChange={(e) => setAdminConfig({ ...adminConfig, superAdminEmail: e.target.value })}
                    placeholder="info@rayapinksalt.store"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm"
                  />
                  {fieldErrors.superAdminEmail && <p className="text-xs text-rose-600 mt-1">{fieldErrors.superAdminEmail}</p>}
                </div>
                <div>
                  <label htmlFor="adm-pass" className="block text-xs font-semibold uppercase mb-1">Password * (8+ chars, letters & numbers)</label>
                  <input
                    id="adm-pass"
                    type="password"
                    value={adminConfig.password}
                    onChange={(e) => setAdminConfig({ ...adminConfig, password: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm"
                  />
                  {fieldErrors.password && <p className="text-xs text-rose-600 mt-1">{fieldErrors.password}</p>}
                </div>
                <div>
                  <label htmlFor="adm-confirm" className="block text-xs font-semibold uppercase mb-1">Confirm Password *</label>
                  <input
                    id="adm-confirm"
                    type="password"
                    value={adminConfig.confirmPassword}
                    onChange={(e) => setAdminConfig({ ...adminConfig, confirmPassword: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm"
                  />
                  {fieldErrors.confirmPassword && <p className="text-xs text-rose-600 mt-1">{fieldErrors.confirmPassword}</p>}
                </div>
              </div>
              <div className="flex justify-between pt-2">
                <button type="button" onClick={() => setStep(4)} className="inline-flex items-center gap-1.5 text-sm text-[#777174]">
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <button
                  type="button"
                  onClick={() => setStep(6)}
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#6E202A] text-white text-sm font-medium"
                >
                  Review & Install <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          {step === 6 && (
            <div className="space-y-5">
              <h2 className="font-serif-display text-2xl font-semibold text-[#292426] flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#6E202A]" /> Ready to Install
              </h2>
              {installError && (
                <div role="alert" className="p-3.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" /> {installError}
                </div>
              )}
              <div className="bg-[#FAF2F1] border border-[#EAD9D6] rounded-xl p-5 text-sm space-y-2">
                <div><strong>Site Name:</strong> {siteConfig.siteName}</div>
                <div><strong>Site URL:</strong> {siteConfig.siteUrl}</div>
                <div><strong>Database Mode:</strong> {dbConfig.mode.toUpperCase()}</div>
                <div><strong>Super Admin:</strong> {adminConfig.fullName || '(missing)'} ({adminConfig.superAdminEmail || '(missing)'})</div>
              </div>
              <div className="flex justify-between pt-2">
                <button type="button" onClick={() => setStep(5)} className="inline-flex items-center gap-1.5 text-sm text-[#777174]">
                  <ArrowLeft className="w-4 h-4" /> Back
                </button>
                <button
                  type="button"
                  disabled={installing}
                  onClick={() => void executeInstallation()}
                  className="px-7 py-3 rounded-lg bg-[#6E202A] hover:bg-[#581820] text-white text-sm font-semibold disabled:opacity-60"
                >
                  {installing ? 'Running Migrations & Creating Lock...' : 'Run Installation'}
                </button>
              </div>
            </div>
          )}

          {step === 7 && (
            <div className="text-center space-y-5 py-4">
              <CheckCircle2 className="w-12 h-12 text-[#16A34A] mx-auto" />
              <h2 className="font-serif-display text-3xl font-semibold text-[#292426]">
                THE RAYA Installation Complete
              </h2>
              <ul className="text-left max-w-md mx-auto bg-[#FAF2F1] border border-[#EAD9D6] rounded-xl p-4 space-y-1.5 text-xs text-[#292426]">
                {installStepsDone.map((s) => (
                  <li key={s} className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#16A34A] shrink-0" /> {s}
                  </li>
                ))}
              </ul>
              <div className="flex flex-wrap justify-center gap-4 pt-2">
                <Link to="/" className="px-6 py-2.5 rounded-lg bg-[#6E202A] text-white text-sm font-medium">
                  Visit Website
                </Link>
                <Link to="/admin" className="px-6 py-2.5 rounded-lg border border-[#EAD9D6] bg-white text-sm font-medium text-[#292426]">
                  Open Admin Dashboard
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
