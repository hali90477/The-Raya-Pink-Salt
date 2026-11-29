import React, { useCallback, useEffect, useState } from 'react';
import { Download, ExternalLink, Lock, Shield, Unlock } from 'lucide-react';
import { useSite } from '../../context/SiteContext';

interface ApiFetchFn {
  (url: string, init?: RequestInit): Promise<Response>;
}

export const AdminNewsletterPanel: React.FC<{ apiFetch: ApiFetchFn }> = ({ apiFetch }) => {
  const [subs, setSubs] = useState<any[]>([]);
  const [q, setQ] = useState('');

  const load = useCallback(async () => {
    const res = await apiFetch(`/api/admin/newsletter${q ? `?q=${encodeURIComponent(q)}` : ''}`);
    if (res.ok) setSubs((await res.json()).subscribers || []);
  }, [apiFetch, q]);

  useEffect(() => {
    void load();
  }, [load]);

  const exportCsv = async () => {
    const res = await apiFetch('/api/admin/newsletter/export/csv');
    if (res.ok) {
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'theraya-subscribers.csv';
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">Newsletter Subscribers</h2>
        <div className="flex gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search email..." className="px-3 py-2 rounded-lg border border-[#EAD9D6] text-xs bg-white" />
          <button type="button" onClick={() => void exportCsv()} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#EAD9D6] bg-white text-xs font-medium">
            <Download className="w-4 h-4 text-[#6E202A]" /> Export CSV
          </button>
        </div>
      </div>

      <div className="bg-white border border-[#EAD9D6] rounded-xl overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-[#FAF2F1] text-left text-[#6E202A] uppercase">
            <tr>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Source</th>
              <th className="px-4 py-3">Subscribed At</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE3E1]">
            {subs.map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-3 font-medium">{s.email}</td>
                <td className="px-4 py-3 text-[#777174]">{s.source_page}</td>
                <td className="px-4 py-3 font-mono tabular-nums text-[#777174]">{s.subscribed_at}</td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() =>
                      apiFetch(`/api/admin/newsletter/${s.id}`, {
                        method: 'PATCH',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ status: s.status === 'subscribed' ? 'unsubscribed' : 'subscribed' }),
                      }).then(() => load())
                    }
                    className="underline text-[#6E202A]"
                  >
                    {s.status}
                  </button>
                </td>
              </tr>
            ))}
            {subs.length === 0 && (
              <tr><td colSpan={4} className="px-4 py-8 text-center text-[#777174]">No newsletter subscribers yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AdminUsersPanel: React.FC<{ apiFetch: ApiFetchFn }> = ({ apiFetch }) => {
  const [users, setUsers] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [form, setForm] = useState({ full_name: '', email: '', password: '', role_id: '' });
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await apiFetch('/api/admin/users');
    if (res.ok) {
      const json = await res.json();
      setUsers(json.users || []);
      setRoles(json.roles || []);
      if (json.roles?.[0] && !form.role_id) setForm((f) => ({ ...f, role_id: String(json.roles[0].id) }));
    }
  }, [apiFetch, form.role_id]);

  useEffect(() => {
    void load();
  }, [load]);

  const createUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    const res = await apiFetch('/api/admin/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const json = await res.json();
    if (res.ok) {
      setMsg('Team member created.');
      setForm({ full_name: '', email: '', password: '', role_id: form.role_id });
      await load();
    } else {
      setMsg(json.error || 'Unable to create user.');
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">Users & Role-Based Access</h2>
      {msg && <div className="p-3 rounded-lg bg-[#FAF2F1] border border-[#EAD9D6] text-xs text-[#6E202A]">{msg}</div>}

      <form onSubmit={createUser} className="bg-white border border-[#EAD9D6] rounded-xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
        <input required placeholder="Full Name" value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} className="px-3 py-2 rounded-lg border border-[#EAD9D6]" />
        <input required type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="px-3 py-2 rounded-lg border border-[#EAD9D6]" />
        <input required type="password" placeholder="Password (8+ chars)" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className="px-3 py-2 rounded-lg border border-[#EAD9D6]" />
        <div className="flex gap-2">
          <select value={form.role_id} onChange={(e) => setForm({ ...form, role_id: e.target.value })} className="flex-1 px-3 py-2 rounded-lg border border-[#EAD9D6] bg-white">
            {roles.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
          <button type="submit" className="px-4 py-2 rounded-lg bg-[#6E202A] text-white font-semibold">Add</button>
        </div>
      </form>

      <div className="bg-white border border-[#EAD9D6] rounded-xl overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-[#FAF2F1] text-left text-[#6E202A] uppercase">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Role</th>
              <th className="px-4 py-3">Last Login</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE3E1]">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="px-4 py-3 font-medium">{u.full_name}</td>
                <td className="px-4 py-3">{u.email}</td>
                <td className="px-4 py-3">{u.role_name}</td>
                <td className="px-4 py-3 font-mono text-[#777174]">{u.last_login_at || 'Never'}</td>
                <td className="px-4 py-3">{u.is_active ? 'Active' : 'Disabled'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AdminSettingsAndSeoPanel: React.FC<{ apiFetch: ApiFetchFn; mode: 'settings' | 'seo' }> = ({
  apiFetch,
  mode,
}) => {
  const { refreshBootstrap } = useSite();
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    apiFetch('/api/admin/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.settings) setSettings(json.settings);
      });
  }, [apiFetch]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch('/api/admin/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ settings }),
    });
    if (res.ok) {
      setMsg('Settings updated successfully.');
      await refreshBootstrap();
    }
  };

  return (
    <form onSubmit={save} className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">
          {mode === 'seo' ? 'SEO, Sitemap & Structured Metadata' : 'Website & SMTP Settings'}
        </h2>
        <button type="submit" className="px-5 py-2.5 rounded-lg bg-[#6E202A] text-white text-xs font-semibold">
          Save Settings
        </button>
      </div>

      {msg && <div className="p-3 rounded-lg bg-[#FAF2F1] border border-[#EAD9D6] text-xs text-[#6E202A]">{msg}</div>}

      {mode === 'seo' ? (
        <div className="bg-white border border-[#EAD9D6] rounded-xl p-6 space-y-4 text-xs">
          <div>
            <label className="block font-semibold mb-1">Default SEO Title</label>
            <input value={settings.seo_default_title || ''} onChange={(e) => setSettings({ ...settings, seo_default_title: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
          </div>
          <div>
            <label className="block font-semibold mb-1">Default Meta Description</label>
            <textarea rows={3} value={settings.seo_default_description || ''} onChange={(e) => setSettings({ ...settings, seo_default_description: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
          </div>
          <div>
            <label className="block font-semibold mb-1">Google Analytics / Tag Measurement ID (Optional)</label>
            <input value={settings.analytics_id || ''} onChange={(e) => setSettings({ ...settings, analytics_id: e.target.value })} placeholder="G-XXXXXXXXXX" className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
          </div>
          <div className="pt-3 border-t border-[#EFE3E1] flex flex-wrap gap-4">
            <a href="/sitemap.xml" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[#6E202A] font-medium hover:underline">
              <ExternalLink className="w-3.5 h-3.5" /> View Dynamic XML Sitemap (/sitemap.xml)
            </a>
            <a href="/robots.txt" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[#6E202A] font-medium hover:underline">
              <ExternalLink className="w-3.5 h-3.5" /> View robots.txt
            </a>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
          <div className="bg-white border border-[#EAD9D6] rounded-xl p-5 space-y-3">
            <h3 className="font-semibold uppercase text-[#6E202A]">General, Contact & Announcement</h3>
            <div>
              <label className="block font-medium mb-1">Brand Title</label>
              <input value={settings.site_name || ''} onChange={(e) => setSettings({ ...settings, site_name: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
            </div>
            <div>
              <label className="block font-medium mb-1">Announcement Bar Text</label>
              <input value={settings.announcement_text || ''} onChange={(e) => setSettings({ ...settings, announcement_text: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
            </div>
            <div>
              <label className="block font-medium mb-1">Business Export Email</label>
              <input value={settings.contact_email || ''} onChange={(e) => setSettings({ ...settings, contact_email: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
            </div>
            <div>
              <label className="block font-medium mb-1">Phone Number</label>
              <input value={settings.contact_phone || ''} onChange={(e) => setSettings({ ...settings, contact_phone: e.target.value })} placeholder="+92 322 3895306" className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
            </div>
            <div>
              <label className="block font-medium mb-1">WhatsApp Number (digits only)</label>
              <input value={settings.whatsapp_number || ''} onChange={(e) => setSettings({ ...settings, whatsapp_number: e.target.value })} placeholder="923223895306" className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
            </div>
            <div>
              <label className="block font-medium mb-1">Company & Sourcing Address</label>
              <textarea
                value={settings.business_address || ''}
                onChange={(e) => setSettings({ ...settings, business_address: e.target.value })}
                rows={2}
                placeholder="Plot 14, Export Processing & Logistics Zone, Islamabad / Khewra Salt Range, Pakistan"
                className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] text-sm"
              />
            </div>
            <label className="flex items-center gap-2 font-medium pt-1">
              <input type="checkbox" checked={settings.maintenance_mode === '1'} onChange={(e) => setSettings({ ...settings, maintenance_mode: e.target.checked ? '1' : '0' })} />
              Enable Public Maintenance Mode
            </label>
          </div>

          <div className="bg-white border border-[#EAD9D6] rounded-xl p-5 space-y-3">
            <h3 className="font-semibold uppercase text-[#6E202A]">SMTP Email Delivery & Export Stats</h3>
            <div>
              <label className="block font-medium mb-1">SMTP Host</label>
              <input value={settings.smtp_host || ''} onChange={(e) => setSettings({ ...settings, smtp_host: e.target.value })} placeholder="smtp.hostinger.com" className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block font-medium mb-1">SMTP Port</label>
                <input value={settings.smtp_port || '587'} onChange={(e) => setSettings({ ...settings, smtp_port: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
              </div>
              <div>
                <label className="block font-medium mb-1">SMTP Username</label>
                <input value={settings.smtp_user || ''} onChange={(e) => setSettings({ ...settings, smtp_user: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
              </div>
            </div>
            <div>
              <label className="block font-medium mb-1">SMTP Password (stored server-side only)</label>
              <input type="password" value={settings.smtp_pass || ''} onChange={(e) => setSettings({ ...settings, smtp_pass: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
            </div>
            <div className="grid grid-cols-3 gap-2 pt-2">
              <div>
                <label className="block font-medium mb-1">Countries Stat</label>
                <input value={settings.export_countries_stat || '40+'} onChange={(e) => setSettings({ ...settings, export_countries_stat: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
              </div>
              <div>
                <label className="block font-medium mb-1">Satisfaction</label>
                <input value={settings.satisfaction_stat || '100%'} onChange={(e) => setSettings({ ...settings, satisfaction_stat: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
              </div>
              <div>
                <label className="block font-medium mb-1">Experience</label>
                <input value={settings.experience_stat || '10+'} onChange={(e) => setSettings({ ...settings, experience_stat: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
              </div>
            </div>
          </div>
        </div>
      )}
    </form>
  );
};

export const AdminSecurityPanel: React.FC<{ apiFetch: ApiFetchFn }> = ({ apiFetch }) => {
  const [logs, setLogs] = useState<any[]>([]);
  const [installLocked, setInstallLocked] = useState(true);
  const [pwForm, setPwForm] = useState({ currentPassword: '', newPassword: '' });
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await apiFetch('/api/admin/security/logs');
    if (res.ok) {
      const json = await res.json();
      setLogs(json.logs || []);
      setInstallLocked(Boolean(json.installLocked));
    }
  }, [apiFetch]);

  useEffect(() => {
    void load();
  }, [load]);

  const downloadBackup = async () => {
    const res = await apiFetch('/api/admin/security/backup');
    if (res.ok) {
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `theraya-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
    }
  };

  const changePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await apiFetch('/api/auth/change-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(pwForm),
    });
    const json = await res.json();
    setMsg(res.ok ? 'Password updated.' : json.error || 'Failed to update password.');
    if (res.ok) setPwForm({ currentPassword: '', newPassword: '' });
  };

  return (
    <div className="space-y-6">
      <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">Security, Activity Logs & Backups</h2>
      {msg && <div className="p-3 rounded-lg bg-[#FAF2F1] border border-[#EAD9D6] text-xs text-[#6E202A]">{msg}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
        <div className="bg-white border border-[#EAD9D6] rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2 font-semibold text-[#6E202A]">
            <Shield className="w-4 h-4" /> Backup & Installer Lock
          </div>
          <div className="flex flex-wrap gap-3">
            <button type="button" onClick={() => void downloadBackup()} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6E202A] text-white font-semibold">
              <Download className="w-4 h-4" /> Download Full JSON Backup
            </button>
            {installLocked && (
              <button
                type="button"
                onClick={() => apiFetch('/api/install/unlock', { method: 'POST' }).then(() => load())}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#EAD9D6]"
              >
                <Unlock className="w-4 h-4" /> Unlock Setup Wizard
              </button>
            )}
          </div>
          <div className="text-[#777174] flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5" /> Installer Status: <strong>{installLocked ? 'Locked & Protected' : 'Unlocked'}</strong>
          </div>
        </div>

        <form onSubmit={changePassword} className="bg-white border border-[#EAD9D6] rounded-xl p-5 space-y-3">
          <div className="font-semibold text-[#6E202A]">Change Your Password</div>
          <input type="password" required placeholder="Current Password" value={pwForm.currentPassword} onChange={(e) => setPwForm({ ...pwForm, currentPassword: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
          <input type="password" required placeholder="New Password (8+ chars, letters & numbers)" value={pwForm.newPassword} onChange={(e) => setPwForm({ ...pwForm, newPassword: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6]" />
          <button type="submit" className="px-4 py-2 rounded-lg bg-[#292426] text-white font-semibold">Update Password</button>
        </form>
      </div>

      <div className="bg-white border border-[#EAD9D6] rounded-xl overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-[#FAF2F1] text-left text-[#6E202A] uppercase">
            <tr>
              <th className="px-4 py-3">Timestamp</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE3E1]">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-2.5 font-mono text-[#777174] tabular-nums">{l.created_at}</td>
                <td className="px-4 py-2.5">{l.user_email || 'Public'}</td>
                <td className="px-4 py-2.5 font-medium">{l.action}</td>
                <td className="px-4 py-2.5 text-[#777174]">{l.details}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
