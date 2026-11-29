import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Check, Download, FileText, MapPin, Package } from 'lucide-react';
import { SafeImage } from '../../components/SafeImage';
import { LoadingScreen } from '../../components/LoadingScreen';
import { useSite } from '../../context/SiteContext';
import { downloadProductSpecPdf } from '../../utils/pdfGenerator';
import { fetchWithRetry } from '../../utils/safeFetch';
import type { Product } from '../../types/raya';

interface SpecRow {
  id: number;
  spec_key: string;
  spec_value: string;
  unit: string;
}

interface ImageRow {
  id: number;
  image_url: string;
  alt_text: string;
}

interface DocRow {
  id: number;
  title: string;
  file_url: string;
  doc_type: string;
}

function parseArray(raw: string): string[] {
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export const ProductDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { data } = useSite();
  const [product, setProduct] = useState<Product | null>(null);
  const [images, setImages] = useState<ImageRow[]>([]);
  const [specs, setSpecs] = useState<SpecRow[]>([]);
  const [documents, setDocuments] = useState<DocRow[]>([]);
  const [related, setRelated] = useState<Product[]>([]);
  const [activeImage, setActiveImage] = useState<string>('');
  const [selectedGrade, setSelectedGrade] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const loadProduct = useCallback(
    async (signal?: AbortSignal) => {
      if (!slug) {
        setNotFound(true);
        setLoading(false);
        return;
      }
      setLoading(true);
      setNotFound(false);
      try {
        const res = await fetchWithRetry(`/api/public/products/${encodeURIComponent(slug)}`, { signal });
        if (signal?.aborted) return;
        if (res.status === 404) {
          setNotFound(true);
          setLoading(false);
          return;
        }
        if (!res.ok) {
          throw new Error(`HTTP ${res.status}`);
        }
        const json = await res.json();
        if (signal?.aborted) return;
        setProduct(json.product);
        setImages(json.images || []);
        setSpecs(json.specifications || []);
        setDocuments(json.documents || []);
        setRelated(json.related || []);
        setActiveImage(json.product?.primary_image || json.images?.[0]?.image_url || '');
        const grades = parseArray(json.product?.grades_json || '[]');
        setSelectedGrade(grades[0] || '');
        if (json.product?.seo_title) document.title = json.product.seo_title;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        // Fallback to bootstrapped catalog product if network temporarily fails
        const fallback = data?.products?.find((p) => p.slug === slug);
        if (fallback) {
          setProduct(fallback);
          setActiveImage(fallback.primary_image || '');
          const grades = parseArray(fallback.grades_json || '[]');
          setSelectedGrade(grades[0] || '');
          setRelated((data?.products || []).filter((p) => p.slug !== slug).slice(0, 3));
        } else {
          setNotFound(true);
        }
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [slug, data?.products]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadProduct(controller.signal);
    return () => {
      controller.abort();
    };
  }, [loadProduct]);

  if (loading) {
    return (
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12">
        <LoadingScreen
          fullScreen={false}
          minHeight="min-h-[55vh]"
          label="Loading product specifications..."
        />
      </div>
    );
  }

  if (notFound || !product) {
    return (
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-24 text-center space-y-4">
        <h1 className="font-serif-display text-4xl font-semibold text-[#292426]">Product Not Found</h1>
        <p className="text-sm text-[#777174]">The requested salt specification could not be located.</p>
        <Link to="/products" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#6E202A] text-white text-sm">
          <ArrowLeft className="w-4 h-4" /> Back to Catalog
        </Link>
      </div>
    );
  }

  const grades = parseArray(product.grades_json);
  const variations = parseArray(product.variations_json);
  const packaging = parseArray(product.packaging_options_json);
  const applications = parseArray(product.applications_json);
  const gallery = images.length > 0 ? images : [{ id: 0, image_url: product.primary_image, alt_text: product.name }];

  return (
    <div className="bg-white">
      <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 space-y-14">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="text-xs text-[#777174] flex items-center gap-2">
          <Link to="/" className="hover:text-[#6E202A]">Home</Link>
          <span>/</span>
          <Link to="/products" className="hover:text-[#6E202A]">Products</Link>
          <span>/</span>
          <span className="text-[#292426] font-medium">{product.name}</span>
        </nav>

        {/* Product Top Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Gallery */}
          <div className="lg:col-span-6 space-y-4">
            <div className="aspect-[4/3] rounded-xl overflow-hidden border border-[#EAD9D6] bg-[#FAF2F1]">
              <SafeImage src={activeImage || product.primary_image} alt={product.name} className="w-full h-full object-cover" />
            </div>
            {gallery.length > 1 && (
              <div className="grid grid-cols-4 gap-3">
                {gallery.map((img) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => setActiveImage(img.image_url)}
                    className={`aspect-[4/3] rounded-lg overflow-hidden border-2 transition-colors ${
                      activeImage === img.image_url ? 'border-[#6E202A]' : 'border-[#EFE3E1]'
                    }`}
                  >
                    <SafeImage src={img.image_url} alt={img.alt_text || product.name} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Details & Quote Module */}
          <div className="lg:col-span-6 space-y-6">
            <div className="space-y-2">
              <div className="text-xs uppercase tracking-[0.18em] font-semibold text-[#BD7770]">
                {product.category_name || 'Himalayan Pink Salt'}
              </div>
              <h1 className="font-serif-display text-4xl font-semibold text-[#292426]">{product.name}</h1>
              <div className="flex flex-wrap items-center gap-4 text-xs text-[#777174] pt-1">
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#BD7770]" />
                  {product.origin}
                </span>
                {product.moq && (
                  <span className="inline-flex items-center gap-1">
                    <Package className="w-3.5 h-3.5 text-[#BD7770]" />
                    MOQ: <strong className="text-[#292426]">{product.moq}</strong>
                  </span>
                )}
              </div>
            </div>

            <p className="text-sm sm:text-base text-[#777174] leading-relaxed">{product.full_description || product.short_description}</p>

            {/* Interactive Grade Selector */}
            {grades.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#292426]">
                  Available Grades & Sizes
                </div>
                <div className="flex flex-wrap gap-2">
                  {grades.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setSelectedGrade(g)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                        selectedGrade === g
                          ? 'bg-[#6E202A] text-white border-[#6E202A]'
                          : 'bg-[#FAF2F1] text-[#292426] border-[#EAD9D6] hover:border-[#BD7770]'
                      }`}
                    >
                      {g}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Variations */}
            {variations.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#292426]">Processing Variations</div>
                <p className="text-sm text-[#777174]">{variations.join('  ·  ')}</p>
              </div>
            )}

            {/* Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <Link
                to={`/quote?product=${encodeURIComponent(product.name)}&grade=${encodeURIComponent(selectedGrade)}`}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-lg bg-[#6E202A] hover:bg-[#581820] text-white text-sm font-medium transition-colors"
              >
                Request a Quote
                <ArrowRight className="w-4 h-4" />
              </Link>
              <button
                type="button"
                onClick={() =>
                  downloadProductSpecPdf({
                    name: product.name,
                    origin: product.origin,
                    moq: product.moq,
                    description: product.full_description || product.short_description,
                    grades,
                    packaging,
                    specifications: specs,
                  })
                }
                className="inline-flex items-center gap-2 px-5 py-3 rounded-lg border border-[#EAD9D6] text-[#292426] hover:bg-[#FAF2F1] text-sm font-medium transition-colors"
              >
                <Download className="w-4 h-4 text-[#6E202A]" />
                Download Spec Sheet (PDF)
              </button>
            </div>

            {documents.length > 0 && (
              <div className="pt-2 space-y-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#292426]">Attached Documents</div>
                <div className="space-y-2">
                  {documents.map((doc) => (
                    <a
                      key={doc.id}
                      href={doc.file_url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-2.5 text-xs font-medium text-[#6E202A] hover:underline"
                    >
                      <FileText className="w-4 h-4" />
                      {doc.title} ({doc.doc_type})
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Specifications, Packaging & Applications */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 pt-6 border-t border-[#EFE3E1]">
          <div className="lg:col-span-6 space-y-4">
            <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">Technical Specifications</h2>
            <div className="border border-[#EAD9D6] rounded-xl overflow-hidden">
              <table className="w-full text-sm">
                <tbody className="divide-y divide-[#EFE3E1]">
                  {specs.map((s) => (
                    <tr key={s.id} className="bg-white">
                      <td className="px-4 py-3 font-medium text-[#292426] bg-[#FAF2F1]/50 w-1/2">{s.spec_key}</td>
                      <td className="px-4 py-3 text-[#777174] tabular-nums">
                        {s.spec_value} {s.unit}
                      </td>
                    </tr>
                  ))}
                  {specs.length === 0 && (
                    <tr>
                      <td className="px-4 py-4 text-xs text-[#777174]">Batch laboratory COA provided upon inquiry.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="bg-[#FAF2F1]/60 border border-[#EAD9D6] rounded-xl p-6 space-y-3">
              <h3 className="font-serif-display text-xl font-semibold text-[#292426]">Packaging Options</h3>
              <ul className="space-y-2 text-sm text-[#777174]">
                {packaging.map((pk, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-[#6E202A] shrink-0 mt-0.5" />
                    <span>{pk}</span>
                  </li>
                ))}
              </ul>
            </div>
            <div className="bg-[#FAF2F1]/60 border border-[#EAD9D6] rounded-xl p-6 space-y-3">
              <h3 className="font-serif-display text-xl font-semibold text-[#292426]">Commercial Applications</h3>
              <ul className="space-y-2 text-sm text-[#777174]">
                {applications.map((app, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <Check className="w-4 h-4 text-[#6E202A] shrink-0 mt-0.5" />
                    <span>{app}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>

        {/* Related Products */}
        {related.length > 0 && (
          <div className="pt-8 border-t border-[#EFE3E1] space-y-6">
            <h2 className="font-serif-display text-3xl font-semibold text-[#292426]">Related Export Products</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {related.map((rp) => (
                <Link
                  key={rp.id}
                  to={`/products/${rp.slug}`}
                  className="bg-white border border-[#EAD9D6] rounded-xl overflow-hidden hover:shadow-sm transition-shadow"
                >
                  <div className="aspect-[4/3] bg-[#FAF2F1]">
                    <SafeImage src={rp.primary_image} alt={rp.name} className="w-full h-full object-cover" />
                  </div>
                  <div className="p-4">
                    <h3 className="font-semibold text-sm text-[#292426]">{rp.name}</h3>
                    <p className="text-xs text-[#777174] line-clamp-2 mt-1">{rp.short_description}</p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
