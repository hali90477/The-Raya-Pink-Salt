import React, { useCallback, useEffect, useState } from 'react';
import { Cloud, Database, FileSpreadsheet, RefreshCw, ShieldCheck, UserCheck } from 'lucide-react';
import { useFirebase, type CloudInquiry } from '../../context/FirebaseContext';
import { useSite } from '../../context/SiteContext';
import { seedAllDefaultsToFirestore } from '../../services/firestoreBackend';

const INQUIRY_STATUSES = [
  'New',
  'Contacted',
  'Qualified',
  'Quotation Sent',
  'Negotiation',
  'Won',
  'Lost',
];

export const AdminFirebasePanel: React.FC = () => {
  const { data, refreshBootstrap } = useSite();
  const {
    user,
    authReady,
    isRootAdmin,
    isFirebaseAdmin,
    signInWithGoogle,
    signOutFirebase,
    syncCatalogToFirestore,
    listAllFirestoreInquiries,
    updateInquiryStatusInFirestore,
    issueQuotationInFirestore,
  } = useFirebase();

  const [inquiries, setInquiries] = useState<CloudInquiry[]>([]);
  const [loadingInquiries, setLoadingInquiries] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [quoteTarget, setQuoteTarget] = useState<CloudInquiry | null>(null);
  const [quoteAmount, setQuoteAmount] = useState('14500');
  const [quoteCurrency, setQuoteCurrency] = useState('USD');
  const [quoteIncoterms, setQuoteIncoterms] = useState('FOB Karachi');

  const refreshInquiries = useCallback(async () => {
    if (!isFirebaseAdmin) return;
    setLoadingInquiries(true);
    setErrorMsg(null);
    try {
      const list = await listAllFirestoreInquiries();
      setInquiries(list);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load cloud inquiries.');
    } finally {
      setLoadingInquiries(false);
    }
  }, [isFirebaseAdmin, listAllFirestoreInquiries]);

  useEffect(() => {
    if (isFirebaseAdmin) {
      void refreshInquiries();
    }
  }, [isFirebaseAdmin, refreshInquiries]);

  const handleSignIn = async () => {
    setErrorMsg(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google sign-in was cancelled or failed.');
    }
  };

  const handleSyncCatalog = async () => {
    if (!data) return;
    setSyncing(true);
    setNotice(null);
    setErrorMsg(null);
    try {
      const res = await syncCatalogToFirestore(
        (data.products || []).map((p) => ({
          slug: p.slug,
          name: p.name,
          categorySlug: p.category_slug,
          shortDescription: p.short_description,
          moq: p.moq,
          origin: p.origin,
          primaryImage: p.primary_image,
          isPublished: p.is_published !== 0,
          sortOrder: p.sort_order,
        })),
        (data.blogPosts || []).map((b) => ({
          slug: b.slug,
          title: b.title,
          excerpt: b.excerpt,
          authorName: b.author_name,
          status: b.status || 'published',
        })),
        {
          siteName: data.settings?.site_name || 'THE RAYA',
          announcementText: data.settings?.announcement_text,
          contactEmail: data.settings?.contact_email,
          contactPhone: data.settings?.contact_phone,
          whatsappNumber: data.settings?.whatsapp_number,
          businessAddress: data.settings?.business_address,
        }
      );
      await refreshBootstrap();
      setNotice(
        `Synced ${res.productsSynced} products, ${res.postsSynced} articles, and public site configuration in Cloud Firestore.`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Catalog sync failed.');
    } finally {
      setSyncing(false);
    }
  };

  const handleSeedDefaults = async () => {
    setSeeding(true);
    setNotice(null);
    setErrorMsg(null);
    try {
      const res = await seedAllDefaultsToFirestore(true);
      await refreshBootstrap();
      setNotice(
        `Seeded Cloud Firestore (${res.counts.categories} categories, ${res.counts.products} products, ${res.counts.blogPosts} articles, ${res.counts.cmsPages} CMS pages).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to seed defaults.');
    } finally {
      setSeeding(false);
    }
  };

  const handleIssueQuotation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quoteTarget) return;
    setNotice(null);
    setErrorMsg(null);
    try {
      const quoteNumber = `QT-${Date.now().toString().slice(-6)}`;
      await issueQuotationInFirestore({
        quoteNumber,
        buyerUid: quoteTarget.ownerUid,
        buyerName: quoteTarget.fullName,
        buyerCompany: quoteTarget.companyName,
        buyerEmail: quoteTarget.businessEmail,
        currency: quoteCurrency,
        incoterms: quoteIncoterms,
        totalAmount: Number(quoteAmount) || 0,
        status: 'Sent',
      });
      await updateInquiryStatusInFirestore(quoteTarget.id, 'Quotation Sent');
      setNotice(`Issued cloud quotation ${quoteNumber} for ${quoteTarget.fullName}.`);
      setQuoteTarget(null);
      await refreshInquiries();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to issue quotation.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">
            Firebase Cloud Backend &amp; Real-Time Sync
          </h2>
          <p className="text-xs text-[#777174] mt-1">
            All products, categories, website settings, blogs, inquiries, and quotations run live on Firebase Cloud Firestore.
          </p>
        </div>
        {user ? (
          <div className="flex items-center gap-3">
            <div className="text-right text-xs">
              <div className="font-semibold text-[#292426] flex items-center gap-1.5 justify-end">
                <UserCheck className="w-3.5 h-3.5 text-[#16A34A]" />
                {user.email}
              </div>
              <div className="text-[11px] text-[#777174]">
                {isRootAdmin ? 'Root Firebase Admin' : isFirebaseAdmin ? 'Verified Admin' : 'Standard Buyer Account'}
              </div>
            </div>
            <button
              type="button"
              onClick={() => void signOutFirebase()}
              className="px-3.5 py-2 rounded-lg border border-[#EAD9D6] bg-white text-xs font-medium text-[#6E202A] hover:bg-[#FAF2F1]"
            >
              Disconnect Google
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={!authReady}
            onClick={() => void handleSignIn()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#6E202A] hover:bg-[#581820] text-white text-xs font-semibold transition-colors disabled:opacity-60"
          >
            <Cloud className="w-4 h-4" /> Sign in with Google
          </button>
        )}
      </div>

      {notice && (
        <div className="p-3.5 rounded-xl bg-[#FAF2F1] border border-[#EAD9D6] text-xs text-[#6E202A] font-medium">
          {notice}
        </div>
      )}
      {errorMsg && (
        <div role="alert" className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800">
          {errorMsg}
        </div>
      )}

      {!user && (
        <div className="bg-white border border-[#EAD9D6] rounded-xl p-8 text-center space-y-3">
          <ShieldCheck className="w-10 h-10 text-[#6E202A] mx-auto" />
          <h3 className="font-serif-display text-lg font-semibold text-[#292426]">
            Connect Google Admin Account
          </h3>
          <p className="text-xs text-[#777174] max-w-md mx-auto">
            Sign in with your verified Google administrator account to manage Cloud Firestore records and issue live B2B quotations.
          </p>
          <button
            type="button"
            onClick={() => void handleSignIn()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#6E202A] text-white text-xs font-semibold"
          >
            <Cloud className="w-4 h-4" /> Continue with Google
          </button>
        </div>
      )}

      {user && isFirebaseAdmin && (
        <>
          <div className="bg-white border border-[#EAD9D6] rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
            <div className="text-xs space-y-1">
              <div className="font-semibold text-[#292426]">Cloud Firestore Catalog &amp; Seed Management</div>
              <div className="text-[#777174]">
                Active live catalog: {data?.products?.length || 0} products, {data?.categories?.length || 0} categories,{' '}
                {data?.blogPosts?.length || 0} trade articles.
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={seeding}
                onClick={() => void handleSeedDefaults()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-[#EAD9D6] bg-white text-[#6E202A] text-xs font-semibold hover:bg-[#FAF2F1] disabled:opacity-60"
              >
                <Database className="w-3.5 h-3.5" />
                {seeding ? 'Seeding Firestore...' : 'Seed / Restore Default Catalog'}
              </button>
              <button
                type="button"
                disabled={syncing || !data}
                onClick={() => void handleSyncCatalog()}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6E202A] text-white text-xs font-semibold disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
                {syncing ? 'Syncing...' : 'Sync Current State to Firestore'}
              </button>
              <button
                type="button"
                disabled={loadingInquiries}
                onClick={() => void refreshInquiries()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#EAD9D6] bg-white text-xs font-medium text-[#292426]"
              >
                Refresh Inquiries
              </button>
            </div>
          </div>

          {quoteTarget && (
            <form
              onSubmit={handleIssueQuotation}
              className="bg-[#FAF2F1] border border-[#EAD9D6] rounded-xl p-5 space-y-4 text-xs"
            >
              <div className="flex items-center justify-between">
                <div className="font-semibold text-[#6E202A] flex items-center gap-2">
                  <FileSpreadsheet className="w-4 h-4" /> Issue Cloud Quotation for {quoteTarget.fullName} (
                  {quoteTarget.referenceCode})
                </div>
                <button
                  type="button"
                  onClick={() => setQuoteTarget(null)}
                  className="text-[#777174] hover:text-[#292426]"
                >
                  Cancel
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-medium mb-1">Currency</label>
                  <input
                    required
                    value={quoteCurrency}
                    onChange={(e) => setQuoteCurrency(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] bg-white"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Incoterms</label>
                  <input
                    value={quoteIncoterms}
                    onChange={(e) => setQuoteIncoterms(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] bg-white"
                  />
                </div>
                <div>
                  <label className="block font-medium mb-1">Total Amount</label>
                  <input
                    required
                    type="number"
                    min="0"
                    step="0.01"
                    value={quoteAmount}
                    onChange={(e) => setQuoteAmount(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-[#EAD9D6] bg-white"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-[#6E202A] text-white font-semibold"
              >
                Send Live Quotation to Buyer
              </button>
            </form>
          )}

          <div className="bg-white border border-[#EAD9D6] rounded-xl overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[#FAF2F1] text-left text-[#6E202A] uppercase">
                <tr>
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3">Buyer</th>
                  <th className="px-4 py-3">Product & Volume</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE3E1]">
                {inquiries.map((inq) => (
                  <tr key={inq.id}>
                    <td className="px-4 py-3 font-mono font-semibold text-[#6E202A]">{inq.referenceCode}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-[#292426]">{inq.fullName}</div>
                      <div className="text-[#777174]">{inq.companyName || inq.businessEmail}</div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-[#292426]">{inq.productName}</div>
                      <div className="text-[#777174]">{inq.quantityRequired} — {inq.country}</div>
                    </td>
                    <td className="px-4 py-3">
                      <select
                        aria-label={`Status for ${inq.referenceCode}`}
                        value={inq.status}
                        onChange={(e) =>
                          void updateInquiryStatusInFirestore(inq.id, e.target.value).then(() =>
                            refreshInquiries()
                          )
                        }
                        className="px-2.5 py-1.5 rounded-lg border border-[#EAD9D6] bg-white"
                      >
                        {INQUIRY_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => setQuoteTarget(inq)}
                        className="px-3 py-1.5 rounded-lg border border-[#EAD9D6] text-[#6E202A] font-medium hover:bg-[#FAF2F1]"
                      >
                        Issue Quote
                      </button>
                    </td>
                  </tr>
                ))}
                {inquiries.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-[#777174]">
                      {loadingInquiries ? 'Loading cloud inquiries...' : 'No cloud-tracked buyer inquiries yet.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
};
