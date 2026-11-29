import React from 'react';
import { Link } from 'react-router-dom';
import { CheckCircle2, Download, FileCheck2, ShieldCheck } from 'lucide-react';
import { useSite } from '../../context/SiteContext';

export const QualityPage: React.FC = () => {
  const { data } = useSite();
  const certifications = data?.certifications || [];

  return (
    <div className="bg-white">
      <section className="bg-[#FAF2F1] border-b border-[#EAD9D6] py-14">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 text-center space-y-3">
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#BD7770]">QUALITY & COMPLIANCE</p>
          <h1 className="font-serif-display text-4xl sm:text-5xl font-semibold text-[#292426]">
            Quality Control & Verified Certifications
          </h1>
          <p className="text-base text-[#777174] max-w-2xl mx-auto">
            Every THE RAYA export shipment undergoes multi-stage inspection, moisture testing, and laboratory analysis.
            Only genuine administrator-verified documents are published below.
          </p>
        </div>
      </section>

      {/* Quality Control Stages */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-14">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            { title: '01. Mine-Face Selection', desc: 'Hand-sorting raw Himalayan salt veins to isolate clean translucent pink crystal lots free of clay or surface impurities.' },
            { title: '02. Hygienic Milling & Screening', desc: 'Purified brine washing, solar/thermal drying, stainless-steel crushing, magnetic metal separation, and calibrated ASTM mesh sieving.' },
            { title: '03. Batch Lab Verification', desc: 'Testing NaCl purity, moisture percentage (<0.25%), insoluble matter, and heavy metals prior to container sealing.' },
          ].map((stage, i) => (
            <div key={i} className="border border-[#EAD9D6] rounded-xl p-6 space-y-2 bg-white">
              <CheckCircle2 className="w-5 h-5 text-[#6E202A]" />
              <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">{stage.title}</h2>
              <p className="text-sm text-[#777174] leading-relaxed">{stage.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Verified Uploaded Certificates Only */}
      <section className="bg-[#FAF2F1]/60 border-t border-[#EFE3E1] py-14">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 space-y-6">
          <div className="text-center max-w-xl mx-auto space-y-2">
            <h2 className="font-serif-display text-3xl font-semibold text-[#292426]">
              Verified Documents & Certificates
            </h2>
            <p className="text-sm text-[#777174]">
              Download authentic compliance certificates and laboratory reports uploaded by our Quality Assurance team.
            </p>
          </div>

          {certifications.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {certifications.map((cert) => (
                <div key={cert.id} className="bg-white border border-[#EAD9D6] rounded-xl p-6 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <FileCheck2 className="w-6 h-6 text-[#6E202A] shrink-0" />
                    <span className="text-xs font-medium text-[#16A34A]">Verified Document</span>
                  </div>
                  <h3 className="font-serif-display text-xl font-semibold text-[#292426]">{cert.title}</h3>
                  <div className="text-xs text-[#777174] space-y-1">
                    {cert.issuing_organization && <div>Issuer: {cert.issuing_organization}</div>}
                    {cert.certificate_number && <div className="font-mono">Ref: {cert.certificate_number}</div>}
                    {cert.issue_date && (
                      <div className="tabular-nums">
                        Issued: {cert.issue_date} {cert.expiry_date ? `· Expires: ${cert.expiry_date}` : ''}
                      </div>
                    )}
                  </div>
                  <a
                    href={cert.file_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-2 text-xs font-semibold text-[#6E202A] hover:underline pt-2"
                  >
                    <Download className="w-4 h-4" /> View / Download {cert.doc_type}
                  </a>
                </div>
              ))}
            </div>
          ) : (
            <div className="max-w-xl mx-auto bg-white border border-[#EAD9D6] rounded-xl p-8 text-center space-y-3">
              <ShieldCheck className="w-10 h-10 text-[#BD7770] mx-auto" strokeWidth={1.5} />
              <h3 className="font-serif-display text-2xl font-semibold text-[#292426]">
                Batch Certificates Provided Upon Inquiry
              </h3>
              <p className="text-sm text-[#777174] leading-relaxed">
                No public certificates are currently published in this portal. Administrators can upload verified ISO,
                HACCP, Halal, and batch lab reports in Admin &gt; Certifications, or buyers may request shipment COAs
                directly.
              </p>
              <Link to="/quote" className="inline-block px-5 py-2.5 rounded-lg bg-[#6E202A] text-white text-sm font-medium mt-2">
                Request Batch COA & Quote
              </Link>
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
