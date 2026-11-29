import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { SafeImage } from '../../components/SafeImage';
import { useSite } from '../../context/SiteContext';
import { fetchWithRetry } from '../../utils/safeFetch';
import type { BlogPost } from '../../types/raya';

export const BlogDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { data } = useSite();
  const [post, setPost] = useState<BlogPost | null>(null);
  const [related, setRelated] = useState<BlogPost[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      setLoading(true);
      try {
        const res = await fetchWithRetry(`/api/public/blog/${encodeURIComponent(slug || '')}`, {
          signal: controller.signal,
        });
        if (res.ok && !controller.signal.aborted) {
          const json = await res.json();
          setPost(json.post);
          setRelated(json.related || []);
          if (json.post?.seo_title) document.title = json.post.seo_title;
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        const fallback = data?.blogPosts?.find((p) => p.slug === slug);
        if (fallback) {
          setPost(fallback);
          setRelated((data?.blogPosts || []).filter((p) => p.slug !== slug).slice(0, 3));
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };
    void load();
    return () => {
      controller.abort();
    };
  }, [slug, data?.blogPosts]);

  if (loading) {
    return <div className="max-w-3xl mx-auto px-4 py-20 text-center text-[#777174]">Loading article...</div>;
  }

  if (!post) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center space-y-4">
        <h1 className="font-serif-display text-3xl font-semibold">Article Not Found</h1>
        <Link to="/resources" className="inline-flex items-center gap-2 text-sm text-[#6E202A] font-medium">
          <ArrowLeft className="w-4 h-4" /> Back to Trade Resources
        </Link>
      </div>
    );
  }

  return (
    <article className="bg-white">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-12 space-y-8">
        <Link to="/resources" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6E202A] hover:underline">
          <ArrowLeft className="w-3.5 h-3.5" /> All Articles
        </Link>

        <header className="space-y-4">
          <div className="flex items-center gap-2 text-xs text-[#777174]">
            <span className="font-medium text-[#BD7770]">{post.category_name || 'Trade Insights'}</span>
            <span>·</span>
            <span className="tabular-nums">{post.published_at}</span>
            <span>·</span>
            <span>By {post.author_name}</span>
          </div>
          <h1 className="font-serif-display text-3xl sm:text-5xl font-semibold text-[#292426] leading-tight">
            {post.title}
          </h1>
          <p className="text-base text-[#777174] leading-relaxed">{post.excerpt}</p>
        </header>

        <div className="rounded-xl overflow-hidden border border-[#EAD9D6] aspect-[16/9] bg-[#FAF2F1]">
          <SafeImage src={post.featured_image} alt={post.title} className="w-full h-full object-cover" />
        </div>

        <div className="space-y-4 text-base text-[#292426] leading-relaxed whitespace-pre-line">
          {post.content}
        </div>

        <div className="bg-[#FAF2F1] border border-[#EAD9D6] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">Ready to Source From Pakistan?</h2>
            <p className="text-xs text-[#777174] mt-1">Request specifications, sample parcels, or FOB/CIF container pricing.</p>
          </div>
          <Link to="/quote" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#6E202A] text-white text-sm font-medium shrink-0">
            Request a Quote <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        {related.length > 0 && (
          <div className="pt-8 border-t border-[#EFE3E1] space-y-4">
            <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">Further Reading</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {related.map((r) => (
                <Link key={r.id} to={`/resources/${r.slug}`} className="p-4 rounded-xl border border-[#EAD9D6] hover:bg-[#FAF2F1]/50">
                  <div className="text-xs text-[#777174] tabular-nums">{r.published_at}</div>
                  <div className="font-serif-display text-lg font-semibold text-[#292426] mt-1">{r.title}</div>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </article>
  );
};
