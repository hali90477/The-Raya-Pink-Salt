import React, { useCallback, useEffect, useState } from 'react';
import { Database, Download, ExternalLink, Shield, Trash2 } from 'lucide-react';
import { useFirebase } from '../../context/FirebaseContext';
import { useSite } from '../../context/SiteContext';
import {
  deleteAdminMemberFromFirestore,
  exportFullFirestoreBackup,
  listAllAdminMembersFromFirestore,
  saveAdminMemberToFirestore,
  saveSiteConfigToFirestore,
  seedAllDefaultsToFirestore,
  type AdminMemberRecord,
} from '../../services/firestoreBackend';
import { ROOT_ADMIN_EMAIL } from '../../firebase';
import { buildCsv } from '../../utils/exportCalculations';

export const AdminNewsletterPanel: React.FC = () => {
  const { listAllFirestoreInquiries } = useFirebase();
  const [leads, setLeads] = useState<Array<{ email: string; name: string; company: string; country: string; product: string }>>([]);
  const [q, setQ] = useState('');

  const load = useCallback(async () => {
    try {
      const inquiries = await listAllFirestoreInquiries();
      const unique = new Map<string, { email: string; name: string; company: string; country: string; product: string }>();
      for (const inq of inquiries) {
        const key = (inq.businessEmail || '').trim().toLowerCase();
        if (key && !unique.has(key)) {
          unique.set(key, {
            email: inq.businessEmail,
            name: inq.fullName,
            company: inq.companyName || '-',
            country: inq.country,
            product: inq.productName,
          });
        }
      }
      setLeads(Array.from(unique.values()));
    } catch {
      setLeads([]);
    }
  }, [listAllFirestoreInquiries]);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = leads.filter((l) => {
    if (!q.trim()) return true;
    const s = q.trim().toLowerCase();
    return `${l.email} ${l.name} ${l.company} ${l.country}`.toLowerCase().includes(s);
  });

  const exportCsv = () => {
    const csv = buildCsv(
      ['Email', 'Contact Name', 'Company', 'Country', 'Last Requested Product'],
      filtered.map((l) => [l.email, l.name, l.company, l.country, l.product])
    );
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'theraya-trade-leads.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">Verified Buyer Trade Leads</h2>
          <p className="text-xs text-[#777174]">Unique B2B buyer emails synced from Cloud Firestore inquiries.</p>
        </div>
        <div className="flex gap-2">
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search email or country..." className="px-3 py-2 rounded-lg border border-[#EAD9D6] text-xs bg-white" />
          <button type="button" onClick={exportCsv} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#EAD9D6] bg-white text-xs font-medium">
            <Download className="w-4 h-4 text-[#6E202A]" /> Export CSV
          </button>
        </div>
      </div>

      <div className="bg-white border border-[#EAD9D6] rounded-xl overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-[#FAF2F1] text-left text-[#6E202A] uppercase">
            <tr>
              <th className="px-4 py-3">Email</th>
              <th className="px-4 py-3">Buyer</th>
              <th className="px-4 py-3">Company</th>
              <th className="px-4 py-3">Country</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EFE3E1]">
            {filtered.map((s) => (
              <tr key={s.email}>
                <td className="px-4 py-3 font-medium">{s.email}</td>
                <td className="px-4 py-3">{s.name}</td>
                <td className="px-4 py-3 text-[#777174]">{s.company}</td>
                <td className="px-4 py-3 text-[#777174]">{s.country}</td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={4} className="px-4 py-8 text-center text-[#777174]">
                  No buyer trade leads recorded yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AdminUsersPanel: React.FC = () => {
  const { isRootAdmin, user } = useFirebase();
  const [admins, setAdmins] = useState<AdminMemberRecord[]>([]);
  const [form, setForm] = useState<{ uid: string; fullName: string; email: string; role: AdminMemberRecord['role'] }>({
    uid: '',
    fullName: '',
    email: '',
    role: 'sales_manager',
  });
  const [msg, setMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!isRootAdmin) return;
    try {
      const list = await listAllAdminMembersFromFirestore();
      setAdmins(list);
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Unable to load admin team members.');
    }
  }, [isRootAdmin]);

  useEffect(() => {
    void load();
  }, [load]);

  const createAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg(null);
    setErrMsg(null);
    try {
      await saveAdminMemberToFirestore({
        uid: form.uid.trim(),
        email: form.email.trim(),
        fullName: form.fullName.trim() || form.email.trim(),
        role: form.role,
      });
      setMsg('Admin member saved in Cloud Firestore.');
      setForm({ uid: '', fullName: '', email: '', role: 'sales_manager' });
      await load();
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Unable to save admin member.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">Firebase Admin Roles &amp; Access</h2>
        <p className="text-xs text-[#777174]">
          Root administrator: <strong>{ROOT_ADMIN_EMAIL}</strong>. Admin login uses Google Sign-In via Firebase Auth.
        </p>
      </div>

      {errMsg && <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">{errMsg}</div>}
      {msg && <div className="p-3 rounded-lg bg-[#FAF2F1] border border-[#EAD9D6] text-xs text-[#6E202A]">{msg}</div>}

      {!isRootAdmin ? (
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 text-xs text-amber-900">
          Only Root Firebase Admin (<strong>{ROOT_ADMIN_EMAIL}</strong>) can add or remove administrator members.
        </div>
      ) : (
        <>
          <form onSubmit={createAdmin} className="bg-white border border-[#EAD9D6] rounded-xl p-5 grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
            <input required placeholder="Firebase User UID" value={form.uid} onChange={(e) => setForm({ ...form, uid: e.target.value })} className="px-3 py-2 rounded-lg border border-[#EAD9D6] font-mono" />
            <input required placeholder="Full Name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="px-3 py-2 rounded-lg border border-[#EAD9D6]" />
            <input required type="email" placeholder="Google Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="px-3 py-2 rounded-lg border border-[#EAD9D6]" />
            <div className="flex gap-2">
              <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as AdminMemberRecord['role'] })} className="flex-1 px-3 py-2 rounded-lg border border-[#EAD9D6] bg-white">
                <option value="sales_manager">Sales Manager</option>
                <option value="content_editor">Content Editor</option>
                <option value="super_admin">Super Admin</option>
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
                  <th className="px-4 py-3">UID</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE3E1]">
                <tr className="bg-[#FAF2F1]/40">
                  <td className="px-4 py-3 font-medium">Root Administrator</td>
                  <td className="px-4 py-3">{ROOT_ADMIN_EMAIL}</td>
                  <td className="px-4 py-3 font-mono text-[#777174]">{user?.uid || 'root'}</td>
                  <td className="px-4 py-3 font-semibold text-[#6E202A]">super_admin (root)</td>
                  <td className="px-4 py-3 text-right text-[#777174]">Protected</td>
                </tr>
                {admins.map((a) => (
                  <tr key={a.uid}>
                    <td className="px-4 py-3 font-medium">{a.fullName || a.email}</td>
                    <td className="px-4 py-3">{a.email}</td>
                    <td className="px-4 py-3 font-mono text-[#777174]">{a.uid}</td>
                    <td className="px-4 py-3">{a.role}</td>
                    <td className="px-4 py-3 text-right">
                      {a.uid !== user?.uid && (
                        <button
                          type="button"
                          onClick={() => void deleteAdminMemberFromFirestore(a.uid).then(() => load())}
                          aria-label={`Remove admin ${a.email}`}
                          className="text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};

export const AdminSettingsAndSeoPanel: React.FC<{ mode: 'settings' | 'seo' }> = ({ mode }) => {
  const { data, refreshBootstrap } = useSite();
  const [settings, setSettings] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  useEffect(() => {
    if (data?.settings) {
      setSettings({ ...data.settings });
    }
  }, [data?.settings]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setErrMsg(null);
    try {
      await saveSiteConfigToFirestore(settings);
      await refreshBootstrap();
      setMsg('Settings permanently saved to Firebase Cloud Firestore and applied live.');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Unable to save settings to Firebase Firestore.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={save} className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">
          {mode === 'seo' ? 'SEO & Structured Metadata' : 'Website, Address & Export Stats Settings'}
        </h2>
        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 rounded-lg bg-[#6E202A] text-white text-xs font-semibold disabled:opacity-60"
        >
          {saving ? 'Saving to Firebase...' : 'Save Settings'}
        </button>
      </div>

      {errMsg && (
        <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800 font-medium">
          {errMsg}
        </div>
      )}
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
            <h3 className="font-semibold uppercase text-[#6E202A]">General, Contact &amp; Company Address</h3>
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
              <label className="block font-medium mb-1">Company &amp; Sourcing Address</label>
              <textarea
                value={settings.business_address || ''}
                onChange={(e) => setSettings({ ...settings, business_address: e.target.value })}
                rows={3}
                placeholder="Plot 14, Export Processing & Logistics Zone, Islamabad / Khewra Salt Range, Pakistan"
                className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] text-sm"
              />
            </div>
            <label className="flex items-center gap-2 font-medium pt-1">
              <input type="checkbox" checked={settings.maintenance_mode === '1'} onChange={(e) => setSettings({ ...settings, maintenance_mode: e.target.checked ? '1' : '0' })} />
              Enable Public Maintenance Mode
            </label>
          </div>

          <div className="bg-white border border-[#EAD9D6] rounded-xl p-5 space-y-4">
            <h3 className="font-semibold uppercase text-[#6E202A]">Export Reach Metrics</h3>
            <p className="text-[#777174]">
              Displayed in the Global Export Trust Band and Certifications strip across the public website.
            </p>
            <div className="grid grid-cols-3 gap-3">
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
            <div className="p-4 rounded-xl bg-[#FAF2F1] border border-[#EAD9D6] space-y-1 text-[11px] text-[#6E202A]">
              <div className="font-semibold">Real-Time Cloud Persistence Active</div>
              <p className="text-[#777174]">
                Changes saved here write directly to Cloud Firestore (`siteConfig/public`) and reflect immediately on your live website footer, header, and Contact page.
              </p>
            </div>
          </div>
        </div>
      )}
    </form>
  );
};

export const AdminSecurityPanel: React.FC = () => {
  const { data, refreshBootstrap } = useSite();
  const { isRootAdmin, user } = useFirebase();
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [errMsg, setErrMsg] = useState<string | null>(null);

  const downloadBackup = async () => {
    setBusy(true);
    setMsg(null);
    setErrMsg(null);
    try {
      const backup = await exportFullFirestoreBackup(isRootAdmin);
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `theraya-firestore-backup-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setMsg('Full Cloud Firestore backup exported.');
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Backup export failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleReseed = async () => {
    setBusy(true);
    setMsg(null);
    setErrMsg(null);
    try {
      const res = await seedAllDefaultsToFirestore(true);
      await refreshBootstrap();
      setMsg(
        `Seeded Cloud Firestore (${res.counts.categories} categories, ${res.counts.products} products, ${res.counts.blogPosts} articles, ${res.counts.cmsPages} CMS pages).`
      );
    } catch (err) {
      setErrMsg(err instanceof Error ? err.message : 'Failed to seed defaults.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">Cloud Firestore Backups &amp; Diagnostics</h2>
      {errMsg && <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-800">{errMsg}</div>}
      {msg && <div className="p-3 rounded-lg bg-[#FAF2F1] border border-[#EAD9D6] text-xs text-[#6E202A]">{msg}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
        <div className="bg-white border border-[#EAD9D6] rounded-xl p-5 space-y-4">
          <div className="flex items-center gap-2 font-semibold text-[#6E202A]">
            <Shield className="w-4 h-4" /> Firestore Backup &amp; Catalog Seed
          </div>
          <p className="text-[#777174]">
            Export a full JSON snapshot of all live Cloud Firestore collections or re-seed default THE RAYA product &amp; CMS records.
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              disabled={busy}
              onClick={() => void downloadBackup()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6E202A] text-white font-semibold disabled:opacity-60"
            >
              <Download className="w-4 h-4" /> Download Firestore JSON Backup
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleReseed()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#EAD9D6] text-[#6E202A] font-semibold hover:bg-[#FAF2F1] disabled:opacity-60"
            >
              <Database className="w-4 h-4" /> Seed / Restore Default Catalog
            </button>
          </div>
        </div>

        <div className="bg-white border border-[#EAD9D6] rounded-xl p-5 space-y-3">
          <div className="font-semibold text-[#6E202A]">Live Firebase Session &amp; Collection Diagnostics</div>
          <div className="space-y-1.5 text-[#777174]">
            <div><strong>Active Admin:</strong> {user?.email || 'Not signed in'}</div>
            <div><strong>Role Scope:</strong> {isRootAdmin ? 'Root Firebase Admin' : 'Delegated Firebase Admin'}</div>
            <div><strong>Loaded Categories:</strong> {data?.categories?.length || 0}</div>
            <div><strong>Loaded Products:</strong> {data?.products?.length || 0}</div>
            <div><strong>Loaded Blog Articles:</strong> {data?.blogPosts?.length || 0}</div>
            <div><strong>Loaded Destinations:</strong> {data?.destinations?.length || 0}</div>
          </div>
        </div>
      </div>
    </div>
  );
};
