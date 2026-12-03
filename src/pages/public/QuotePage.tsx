import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { CheckCircle2, Cloud, LogOut, ShieldCheck } from 'lucide-react';
import { useFirebase } from '../../context/FirebaseContext';
import { useSite } from '../../context/SiteContext';

export const QuotePage: React.FC = () => {
  const { data } = useSite();
  const {
    user,
    authReady,
    myInquiries,
    myQuotations,
    signInWithGoogle,
    signOutFirebase,
    saveInquiryToFirestore,
    acceptQuotationInFirestore,
  } = useFirebase();
  const [searchParams] = useSearchParams();
  const products = data?.products || [];

  const [form, setForm] = useState({
    fullName: '',
    companyName: '',
    businessEmail: '',
    phoneWhatsapp: '',
    country: searchParams.get('destination') || '',
    productRequired: searchParams.get('product') || '',
    productGrade: searchParams.get('grade') || '',
    quantityRequired: searchParams.get('qty') || '',
    packagingRequirements: searchParams.get('packaging') || '25 kg PP Woven Bags with Inner PE Liner',
    privateLabelRequired: searchParams.get('type') === 'retail',
    shippingDestination: searchParams.get('destination') || '',
    additionalMessage:
      searchParams.get('sample') === '1'
        ? 'Buyer Sample Request — Please advise express courier dispatch fee and sample weight.'
        : '',
    websiteHoneypot: '',
  });

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  useEffect(() => {
    const p = searchParams.get('product');
    const g = searchParams.get('grade');
    const pkg = searchParams.get('packaging');
    const qty = searchParams.get('qty');
    const dest = searchParams.get('destination');
    const isSample = searchParams.get('sample') === '1';
    if (p || g || pkg || qty || dest || isSample) {
      setForm((prev) => ({
        ...prev,
        productRequired: p || prev.productRequired,
        productGrade: g || prev.productGrade,
        packagingRequirements: pkg || prev.packagingRequirements,
        quantityRequired: qty || prev.quantityRequired,
        country: dest || prev.country,
        shippingDestination: dest || prev.shippingDestination,
        additionalMessage:
          isSample && !prev.additionalMessage
            ? 'Buyer Sample Request — Please advise express courier dispatch fee and sample weight.'
            : prev.additionalMessage,
      }));
    }
  }, [searchParams]);

  useEffect(() => {
    if (user && user.emailVerified) {
      setForm((prev) => ({
        ...prev,
        fullName: prev.fullName || user.displayName || '',
        businessEmail: prev.businessEmail || user.email || '',
      }));
    }
  }, [user]);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in with Google.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.websiteHoneypot.trim()) {
      setSubmittedRef(`RAYA-${Date.now().toString().slice(-6)}`);
      return;
    }

    const fieldErrors: Record<string, string> = {};
    if (form.fullName.trim().length < 2) fieldErrors.fullName = 'Please enter your full name.';
    if (form.companyName.trim().length < 2) fieldErrors.companyName = 'Please enter your company name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.businessEmail.trim())) {
      fieldErrors.businessEmail = 'Please enter a valid business email.';
    }
    if (form.phoneWhatsapp.trim().length < 5) fieldErrors.phoneWhatsapp = 'Please enter a phone or WhatsApp number.';
    if (form.country.trim().length < 2) fieldErrors.country = 'Please enter your destination country.';
    if (!form.productRequired.trim()) fieldErrors.productRequired = 'Please select a salt product.';
    if (!form.quantityRequired.trim()) fieldErrors.quantityRequired = 'Please specify required quantity.';

    if (Object.keys(fieldErrors).length > 0) {
      setErrors(fieldErrors);
      setServerError('Please review the highlighted fields before submitting.');
      return;
    }

    setSubmitting(true);
    setErrors({});
    setServerError(null);

    try {
      let activeUser = user;
      if (!activeUser || !activeUser.emailVerified) {
        activeUser = await signInWithGoogle();
      }
      if (!activeUser || !activeUser.emailVerified) {
        setServerError('Google verification is required to submit a B2B quotation directly to our Firebase CRM.');
        return;
      }

      const refCode = `RAYA-${Date.now().toString().slice(-6)}`;
      await saveInquiryToFirestore(
        {
          referenceCode: refCode,
          fullName: form.fullName,
          companyName: form.companyName,
          businessEmail: form.businessEmail,
          phoneWhatsapp: form.phoneWhatsapp,
          country: form.country,
          productName: form.productRequired,
          productGrade: form.productGrade,
          quantityRequired: form.quantityRequired,
          packagingRequirements: form.packagingRequirements,
          privateLabelRequired: form.privateLabelRequired,
          shippingDestination: form.shippingDestination,
          additionalMessage: form.additionalMessage,
        },
        activeUser
      );
      setSubmittedRef(refCode);
    } catch (err) {
      setServerError(
        err instanceof Error ? err.message : 'Unable to save quotation inquiry to Cloud Firestore.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (submittedRef) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-20">
        <div className="bg-[#FAF2F1] border border-[#EAD9D6] rounded-2xl p-8 sm:p-10 text-center space-y-5">
          <CheckCircle2 className="w-12 h-12 text-[#16A34A] mx-auto" />
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#BD7770]">QUOTATION INQUIRY RECEIVED</p>
          <h1 className="font-serif-display text-3xl sm:text-4xl font-semibold text-[#292426]">
            Thank You, {form.fullName}
          </h1>
          <div className="bg-white border border-[#EAD9D6] rounded-xl py-4 px-6 inline-block">
            <div className="text-xs text-[#777174]">Your Unique Inquiry Reference</div>
            <div className="text-xl font-mono font-semibold text-[#6E202A] tabular-nums mt-1">{submittedRef}</div>
          </div>
          <p className="text-sm text-[#777174] leading-relaxed">
            Our export desk has logged your inquiry for <strong>{form.productRequired}</strong> ({form.quantityRequired})
            and will prepare a tailored FOB / CIF quotation for {form.shippingDestination || form.country}.
          </p>
          <div className="pt-3 flex flex-wrap justify-center gap-3">
            <Link to="/products" className="px-5 py-2.5 rounded-lg bg-[#6E202A] text-white text-sm font-medium">
              Browse More Products
            </Link>
            <button
              type="button"
              onClick={() => {
                setSubmittedRef(null);
                setForm((prev) => ({ ...prev, quantityRequired: '', additionalMessage: '' }));
              }}
              className="px-5 py-2.5 rounded-lg border border-[#EAD9D6] bg-white text-sm font-medium text-[#292426]"
            >
              Submit Another Request
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-white">
      <section className="bg-[#FAF2F1] border-b border-[#EAD9D6] py-12">
        <div className="max-w-[1000px] mx-auto px-4 sm:px-6 text-center space-y-3">
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#BD7770]">B2B EXPORT DESK</p>
          <h1 className="font-serif-display text-4xl sm:text-5xl font-semibold text-[#292426]">Request a B2B Quotation</h1>
          <p className="text-sm sm:text-base text-[#777174] max-w-2xl mx-auto">
            Share your required pink salt grade, container or LCL volume, packaging preference, and destination port.
            Our export specialists issue itemized commercial quotes within 24 business hours.
          </p>
        </div>
      </section>

      <section className="max-w-[960px] mx-auto px-4 sm:px-6 py-12 space-y-8">
        {/* Optional Buyer Google Sync Portal Bar */}
        <div className="bg-[#FAF2F1] border border-[#EAD9D6] rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#6E202A] flex items-center gap-1.5">
              <Cloud className="w-4 h-4" />
              {user ? 'Buyer Portal Connected' : 'Track Your B2B Quotations Online'}
            </div>
            <p className="text-xs text-[#777174]">
              {user
                ? `Signed in as ${user.email}. Your inquiries sync directly to your private cloud buyer portal.`
                : 'Optionally sign in with Google to save inquiries to your private buyer portal and receive live quotation status updates.'}
            </p>
            {authError && <p className="text-xs text-rose-700 font-medium">{authError}</p>}
          </div>
          {user ? (
            <button
              type="button"
              onClick={() => void signOutFirebase()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-[#EAD9D6] bg-white text-xs font-medium text-[#6E202A] hover:bg-[#FAF2F1] shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" /> Sign Out
            </button>
          ) : (
            <button
              type="button"
              disabled={!authReady}
              onClick={() => void handleGoogleSignIn()}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-[#6E202A] bg-white text-xs font-semibold text-[#6E202A] hover:bg-[#6E202A] hover:text-white transition-colors shrink-0 disabled:opacity-60"
            >
              <Cloud className="w-3.5 h-3.5" /> Sign in with Google
            </button>
          )}
        </div>

        <form onSubmit={handleSubmit} noValidate className="bg-white border border-[#EAD9D6] rounded-2xl p-6 sm:p-10 space-y-6">
          {/* Spam Honeypot */}
          <div className="hidden" aria-hidden="true">
            <label htmlFor="quote-honeypot">Website</label>
            <input
              id="quote-honeypot"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={form.websiteHoneypot}
              onChange={(e) => setForm({ ...form, websiteHoneypot: e.target.value })}
            />
          </div>

          {serverError && (
            <div role="alert" className="p-4 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm">
              {serverError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div>
              <label htmlFor="q-fullName" className="block text-xs font-semibold uppercase tracking-wider text-[#292426] mb-1.5">
                Full Name *
              </label>
              <input
                id="q-fullName"
                type="text"
                required
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="e.g. Tariq Mahmood"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm focus:outline-none focus:ring-2 focus:ring-[#6E202A]"
              />
              {errors.fullName && <p className="text-xs text-rose-600 mt-1">{errors.fullName}</p>}
            </div>

            <div>
              <label htmlFor="q-companyName" className="block text-xs font-semibold uppercase tracking-wider text-[#292426] mb-1.5">
                Company Name *
              </label>
              <input
                id="q-companyName"
                type="text"
                required
                value={form.companyName}
                onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                placeholder="e.g. Al Noor Food Imports LLC"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm focus:outline-none focus:ring-2 focus:ring-[#6E202A]"
              />
              {errors.companyName && <p className="text-xs text-rose-600 mt-1">{errors.companyName}</p>}
            </div>

            <div>
              <label htmlFor="q-email" className="block text-xs font-semibold uppercase tracking-wider text-[#292426] mb-1.5">
                Business Email *
              </label>
              <input
                id="q-email"
                type="email"
                required
                value={form.businessEmail}
                onChange={(e) => setForm({ ...form, businessEmail: e.target.value })}
                placeholder="procurement@company.com"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm focus:outline-none focus:ring-2 focus:ring-[#6E202A]"
              />
              {errors.businessEmail && <p className="text-xs text-rose-600 mt-1">{errors.businessEmail}</p>}
            </div>

            <div>
              <label htmlFor="q-phone" className="block text-xs font-semibold uppercase tracking-wider text-[#292426] mb-1.5">
                Phone / WhatsApp *
              </label>
              <input
                id="q-phone"
                type="tel"
                required
                value={form.phoneWhatsapp}
                onChange={(e) => setForm({ ...form, phoneWhatsapp: e.target.value })}
                placeholder="+971 50 123 4567"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm focus:outline-none focus:ring-2 focus:ring-[#6E202A]"
              />
              {errors.phoneWhatsapp && <p className="text-xs text-rose-600 mt-1">{errors.phoneWhatsapp}</p>}
            </div>

            <div>
              <label htmlFor="q-country" className="block text-xs font-semibold uppercase tracking-wider text-[#292426] mb-1.5">
                Country *
              </label>
              <input
                id="q-country"
                type="text"
                required
                value={form.country}
                onChange={(e) => setForm({ ...form, country: e.target.value })}
                placeholder="e.g. United Arab Emirates"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm focus:outline-none focus:ring-2 focus:ring-[#6E202A]"
              />
              {errors.country && <p className="text-xs text-rose-600 mt-1">{errors.country}</p>}
            </div>

            <div>
              <label htmlFor="q-product" className="block text-xs font-semibold uppercase tracking-wider text-[#292426] mb-1.5">
                Product Required *
              </label>
              <select
                id="q-product"
                required
                value={form.productRequired}
                onChange={(e) => setForm({ ...form, productRequired: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#6E202A]"
              >
                <option value="">Select Himalayan Salt Product...</option>
                {products.map((p) => (
                  <option key={p.id} value={p.name}>
                    {p.name}
                  </option>
                ))}
                <option value="Mixed Container / Multiple Grades">Mixed Container / Multiple Grades</option>
              </select>
              {errors.productRequired && <p className="text-xs text-rose-600 mt-1">{errors.productRequired}</p>}
            </div>

            <div>
              <label htmlFor="q-grade" className="block text-xs font-semibold uppercase tracking-wider text-[#292426] mb-1.5">
                Product Grade / Mesh Size
              </label>
              <input
                id="q-grade"
                type="text"
                value={form.productGrade}
                onChange={(e) => setForm({ ...form, productGrade: e.target.value })}
                placeholder="e.g. Fine 20-50 Mesh / 2-4 mm Granules"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm focus:outline-none focus:ring-2 focus:ring-[#6E202A]"
              />
            </div>

            <div>
              <label htmlFor="q-qty" className="block text-xs font-semibold uppercase tracking-wider text-[#292426] mb-1.5">
                Quantity Required *
              </label>
              <input
                id="q-qty"
                type="text"
                required
                value={form.quantityRequired}
                onChange={(e) => setForm({ ...form, quantityRequired: e.target.value })}
                placeholder="e.g. 24 MT (1 x 20ft FCL) or 500 Lamps"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm focus:outline-none focus:ring-2 focus:ring-[#6E202A]"
              />
              {errors.quantityRequired && <p className="text-xs text-rose-600 mt-1">{errors.quantityRequired}</p>}
            </div>

            <div>
              <label htmlFor="q-pkg" className="block text-xs font-semibold uppercase tracking-wider text-[#292426] mb-1.5">
                Packaging Requirements
              </label>
              <input
                id="q-pkg"
                type="text"
                value={form.packagingRequirements}
                onChange={(e) => setForm({ ...form, packagingRequirements: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm focus:outline-none focus:ring-2 focus:ring-[#6E202A]"
              />
            </div>

            <div>
              <label htmlFor="q-dest" className="block text-xs font-semibold uppercase tracking-wider text-[#292426] mb-1.5">
                Shipping Destination Port / City
              </label>
              <input
                id="q-dest"
                type="text"
                value={form.shippingDestination}
                onChange={(e) => setForm({ ...form, shippingDestination: e.target.value })}
                placeholder="e.g. CIF Jebel Ali / FOB Karachi"
                className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm focus:outline-none focus:ring-2 focus:ring-[#6E202A]"
              />
            </div>
          </div>

          <div className="flex items-center gap-3 p-4 rounded-xl bg-[#FAF2F1] border border-[#EAD9D6]">
            <input
              id="q-privateLabel"
              type="checkbox"
              checked={form.privateLabelRequired}
              onChange={(e) => setForm({ ...form, privateLabelRequired: e.target.checked })}
              className="w-4 h-4 accent-[#6E202A]"
            />
            <label htmlFor="q-privateLabel" className="text-sm font-medium text-[#292426]">
              Private Label / Custom OEM Branding Required (custom pouches, jars, or printed export cartons)
            </label>
          </div>

          <div>
            <label htmlFor="q-msg" className="block text-xs font-semibold uppercase tracking-wider text-[#292426] mb-1.5">
              Additional Message & Specifications
            </label>
            <textarea
              id="q-msg"
              rows={4}
              value={form.additionalMessage}
              onChange={(e) => setForm({ ...form, additionalMessage: e.target.value })}
              placeholder="Include Incoterms preference (FOB / CIF), target delivery schedule, certification needs, or sample request."
              className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm focus:outline-none focus:ring-2 focus:ring-[#6E202A]"
            />
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
            <div className="flex items-center gap-2 text-xs text-[#777174]">
              <ShieldCheck className="w-4 h-4 text-[#6E202A]" />
              <span>Your inquiry is confidential and assigned directly to THE RAYA Export Desk.</span>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="px-7 py-3 rounded-lg bg-[#6E202A] hover:bg-[#581820] text-white text-sm font-semibold transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              {submitting ? 'Submitting Quote Request...' : 'Submit Quotation Request'}
            </button>
          </div>
        </form>

        {user && user.emailVerified && (
          <div className="space-y-6 pt-4">
            <div className="bg-white border border-[#EAD9D6] rounded-2xl p-6 space-y-4">
              <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">
                Your Tracked Inquiries ({myInquiries.length})
              </h2>
              {myInquiries.length === 0 ? (
                <p className="text-xs text-[#777174]">
                  No cloud-tracked inquiries yet. Submit the quotation form above while signed in to track your orders live.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-[#FAF2F1] text-left text-[#6E202A] uppercase">
                      <tr>
                        <th className="px-3 py-2.5">Reference</th>
                        <th className="px-3 py-2.5">Product</th>
                        <th className="px-3 py-2.5">Volume</th>
                        <th className="px-3 py-2.5">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFE3E1]">
                      {myInquiries.map((inq) => (
                        <tr key={inq.id}>
                          <td className="px-3 py-2.5 font-mono font-semibold text-[#6E202A]">{inq.referenceCode}</td>
                          <td className="px-3 py-2.5 font-medium text-[#292426]">{inq.productName}</td>
                          <td className="px-3 py-2.5 text-[#777174]">{inq.quantityRequired}</td>
                          <td className="px-3 py-2.5">
                            <span className="inline-block px-2.5 py-0.5 rounded bg-[#FAF2F1] border border-[#EAD9D6] text-[#6E202A] font-medium">
                              {inq.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {myQuotations.length > 0 && (
              <div className="bg-white border border-[#EAD9D6] rounded-2xl p-6 space-y-4">
                <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">
                  Commercial Quotations Issued ({myQuotations.length})
                </h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-xs">
                    <thead className="bg-[#FAF2F1] text-left text-[#6E202A] uppercase">
                      <tr>
                        <th className="px-3 py-2.5">Quote #</th>
                        <th className="px-3 py-2.5">Incoterms</th>
                        <th className="px-3 py-2.5">Amount</th>
                        <th className="px-3 py-2.5">Status</th>
                        <th className="px-3 py-2.5">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#EFE3E1]">
                      {myQuotations.map((q) => (
                        <tr key={q.id}>
                          <td className="px-3 py-2.5 font-mono font-semibold text-[#6E202A]">{q.quoteNumber}</td>
                          <td className="px-3 py-2.5 text-[#777174]">{q.incoterms || 'FOB Karachi'}</td>
                          <td className="px-3 py-2.5 font-semibold tabular-nums">
                            {q.currency} {q.totalAmount.toLocaleString()}
                          </td>
                          <td className="px-3 py-2.5">{q.status}</td>
                          <td className="px-3 py-2.5">
                            {q.status === 'Sent' ? (
                              <button
                                type="button"
                                onClick={() => void acceptQuotationInFirestore(q.id)}
                                className="px-3 py-1 rounded bg-[#6E202A] text-white font-semibold"
                              >
                                Accept Quotation
                              </button>
                            ) : (
                              <span className="text-[#777174]">{q.status}</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};
