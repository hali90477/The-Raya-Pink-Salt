import React, { useState } from 'react';
import { CheckCircle2, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { useFirebase } from '../../context/FirebaseContext';
import { useSite } from '../../context/SiteContext';

export const ContactPage: React.FC = () => {
  const { data } = useSite();
  const { user, signInWithGoogle, saveInquiryToFirestore } = useFirebase();
  const settings = data?.settings || {};

  const [form, setForm] = useState({
    fullName: '',
    companyName: '',
    email: '',
    phone: '',
    country: '',
    category: 'Bulk Export & Wholesale',
    message: '',
    websiteHoneypot: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [doneRef, setDoneRef] = useState<string | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.websiteHoneypot.trim()) {
      setDoneRef(`CNT-${Date.now().toString().slice(-6)}`);
      return;
    }

    const fieldErrors: Record<string, string> = {};
    if (form.fullName.trim().length < 2) fieldErrors.fullName = 'Please enter your full name.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      fieldErrors.email = 'Please enter a valid email address.';
    }
    if (form.message.trim().length < 5) fieldErrors.message = 'Please enter a brief inquiry message.';
    if (Object.keys(fieldErrors).length > 0) {
      setErrors(fieldErrors);
      setServerError('Please review the highlighted fields.');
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
        setServerError('Google sign-in is required to log your message into THE RAYA Firebase CRM.');
        return;
      }

      const refCode = `CNT-${Date.now().toString().slice(-6)}`;
      await saveInquiryToFirestore(
        {
          referenceCode: refCode,
          fullName: form.fullName,
          companyName: form.companyName,
          businessEmail: form.email,
          phoneWhatsapp: form.phone,
          country: form.country || 'International',
          productName: `General Inquiry — ${form.category}`,
          quantityRequired: 'General Trade Message',
          additionalMessage: form.message,
        },
        activeUser
      );
      setDoneRef(refCode);
    } catch (err) {
      setServerError(err instanceof Error ? err.message : 'Unable to send message to Firebase CRM.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-white">
      <section className="bg-[#FAF2F1] border-b border-[#EAD9D6] py-14">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 text-center space-y-3">
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#BD7770]">GET IN TOUCH</p>
          <h1 className="font-serif-display text-4xl sm:text-5xl font-semibold text-[#292426]">Contact THE RAYA</h1>
          <p className="text-sm sm:text-base text-[#777174] max-w-2xl mx-auto">
            Reach our international trade desk in Pakistan for bulk salt inquiries, sample dispatches, private-label
            packaging consultations, and port logistics.
          </p>
        </div>
      </section>

      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          {/* Contact Cards */}
          <div className="lg:col-span-5 space-y-6">
            <div className="bg-[#FAF2F1] border border-[#EAD9D6] rounded-xl p-6 space-y-5">
              <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">Export Headquarters</h2>
              <div className="space-y-4 text-sm">
                <div className="flex items-start gap-3">
                  <Mail className="w-5 h-5 text-[#6E202A] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs text-[#777174]">Official Export Email</div>
                    <div className="font-medium text-[#292426]">{settings.contact_email || 'info@rayapinksalt.store'}</div>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Phone className="w-5 h-5 text-[#6E202A] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs text-[#777174]">Telephone</div>
                    <a
                      href={`tel:${(settings.contact_phone || '+92 322 3895306').replace(/\s+/g, '')}`}
                      className="font-medium text-[#292426] hover:text-[#6E202A] transition-colors"
                    >
                      {settings.contact_phone || '+92 322 3895306'}
                    </a>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MessageCircle className="w-5 h-5 text-[#16A34A] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs text-[#777174]">WhatsApp Trade Desk</div>
                    <a
                      href={`https://wa.me/${(settings.whatsapp_number || '923223895306').replace(/[^0-9]/g, '')}`}
                      target="_blank"
                      rel="noreferrer"
                      className="font-medium text-[#6E202A] hover:underline"
                    >
                      +{settings.whatsapp_number || '923223895306'}
                    </a>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-[#6E202A] shrink-0 mt-0.5" />
                  <div>
                    <div className="text-xs text-[#777174]">Office & Sourcing Region</div>
                    <div className="font-medium text-[#292426]">
                      {settings.business_address || '90 A-Waseem St, Nazir Garden Sociaty, Lahore, Pakistan'}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="border border-[#EAD9D6] rounded-xl p-6 bg-white space-y-2">
              <h3 className="font-serif-display text-xl font-semibold text-[#292426]">Ports of Dispatch</h3>
              <p className="text-sm text-[#777174] leading-relaxed">
                Karachi International Container Terminal (KICT), South Asia Pakistan Terminals (SAPT), and Port Qasim —
                plus Islamabad / Lahore air freight corridors for urgent samples.
              </p>
            </div>
          </div>

          {/* Contact Form */}
          <div className="lg:col-span-7">
            {doneRef ? (
              <div className="bg-[#FAF2F1] border border-[#EAD9D6] rounded-xl p-8 text-center space-y-4">
                <CheckCircle2 className="w-11 h-11 text-[#16A34A] mx-auto" />
                <h2 className="font-serif-display text-3xl font-semibold text-[#292426]">Message Logged</h2>
                <p className="text-sm text-[#777174]">
                  Reference: <span className="font-mono font-semibold text-[#6E202A]">{doneRef}</span>. Our team will
                  respond to {form.email} shortly.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setDoneRef(null);
                    setForm({ ...form, message: '' });
                  }}
                  className="px-5 py-2.5 rounded-lg bg-[#6E202A] text-white text-sm font-medium"
                >
                  Send Another Message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="border border-[#EAD9D6] rounded-xl p-6 sm:p-8 space-y-5">
                <div className="hidden" aria-hidden="true">
                  <input
                    type="text"
                    tabIndex={-1}
                    value={form.websiteHoneypot}
                    onChange={(e) => setForm({ ...form, websiteHoneypot: e.target.value })}
                  />
                </div>
                {serverError && (
                  <div role="alert" className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-sm">
                    {serverError}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="c-name" className="block text-xs font-semibold uppercase tracking-wider mb-1.5">
                      Full Name *
                    </label>
                    <input
                      id="c-name"
                      type="text"
                      required
                      value={form.fullName}
                      onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm focus:outline-none focus:ring-2 focus:ring-[#6E202A]"
                    />
                    {errors.fullName && <p className="text-xs text-rose-600 mt-1">{errors.fullName}</p>}
                  </div>
                  <div>
                    <label htmlFor="c-company" className="block text-xs font-semibold uppercase tracking-wider mb-1.5">
                      Company Name
                    </label>
                    <input
                      id="c-company"
                      type="text"
                      value={form.companyName}
                      onChange={(e) => setForm({ ...form, companyName: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm focus:outline-none focus:ring-2 focus:ring-[#6E202A]"
                    />
                  </div>
                  <div>
                    <label htmlFor="c-email" className="block text-xs font-semibold uppercase tracking-wider mb-1.5">
                      Business Email *
                    </label>
                    <input
                      id="c-email"
                      type="email"
                      required
                      value={form.email}
                      onChange={(e) => setForm({ ...form, email: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm focus:outline-none focus:ring-2 focus:ring-[#6E202A]"
                    />
                    {errors.email && <p className="text-xs text-rose-600 mt-1">{errors.email}</p>}
                  </div>
                  <div>
                    <label htmlFor="c-phone" className="block text-xs font-semibold uppercase tracking-wider mb-1.5">
                      Phone / WhatsApp
                    </label>
                    <input
                      id="c-phone"
                      type="tel"
                      value={form.phone}
                      onChange={(e) => setForm({ ...form, phone: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm focus:outline-none focus:ring-2 focus:ring-[#6E202A]"
                    />
                  </div>
                  <div>
                    <label htmlFor="c-country" className="block text-xs font-semibold uppercase tracking-wider mb-1.5">
                      Country
                    </label>
                    <input
                      id="c-country"
                      type="text"
                      value={form.country}
                      onChange={(e) => setForm({ ...form, country: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm focus:outline-none focus:ring-2 focus:ring-[#6E202A]"
                    />
                  </div>
                  <div>
                    <label htmlFor="c-cat" className="block text-xs font-semibold uppercase tracking-wider mb-1.5">
                      Inquiry Category
                    </label>
                    <select
                      id="c-cat"
                      value={form.category}
                      onChange={(e) => setForm({ ...form, category: e.target.value })}
                      className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#6E202A]"
                    >
                      <option>Bulk Export & Wholesale</option>
                      <option>Private Label & OEM Packaging</option>
                      <option>Product Samples & Lab COA</option>
                      <option>Shipping & Logistics</option>
                      <option>General Business Partnership</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="c-msg" className="block text-xs font-semibold uppercase tracking-wider mb-1.5">
                    Message *
                  </label>
                  <textarea
                    id="c-msg"
                    rows={5}
                    required
                    value={form.message}
                    onChange={(e) => setForm({ ...form, message: e.target.value })}
                    className="w-full px-3.5 py-2.5 rounded-lg border border-[#EAD9D6] text-sm focus:outline-none focus:ring-2 focus:ring-[#6E202A]"
                  />
                  {errors.message && <p className="text-xs text-rose-600 mt-1">{errors.message}</p>}
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-3 rounded-lg bg-[#6E202A] hover:bg-[#581820] text-white text-sm font-semibold transition-colors disabled:opacity-60"
                >
                  {submitting ? 'Sending Message...' : 'Send Message'}
                </button>
              </form>
            )}
          </div>
        </div>
      </section>
    </div>
  );
};
