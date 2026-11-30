import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Search } from 'lucide-react';
import { SafeImage } from '../../components/SafeImage';
import { LoadingScreen } from '../../components/LoadingScreen';
import { useSite } from '../../context/SiteContext';

export const BlogListPage: React.FC = () => {
  const { data, loading } = useSite();
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState('');

  const activeCategory = searchParams.get('category') || 'all';
  const activePage = Math.max(1, Number(searchParams.get('page')) || 1);
  const perPage = 9;

  const allPosts = useMemo(() => data?.blogPosts || [], [data?.blogPosts]);

  const categories = useMemo(() => {
    const map = new Map<string, { id: number; name: string; slug: string }>();
    allPosts.forEach((p, idx) => {
      const slug = p.category_slug || 'insights';
      const name = p.category_name || 'Insights';
      if (!map.has(slug)) {
        map.set(slug, { id: p.category_id || idx + 1, name, slug });
      }
    });
    return Array.from(map.values());
  }, [allPosts]);

  const { posts, pagination } = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = allPosts.filter((p) => {
      if (activeCategory !== 'all' && p.category_slug !== activeCategory) return false;
      if (q) {
        const hay = `${p.title} ${p.excerpt} ${p.category_name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const total = filtered.length;
    const totalPages = Math.max(1, Math.ceil(total / perPage));
    const safePage = Math.min(activePage, totalPages);
    const sliced = filtered.slice((safePage - 1) * perPage, safePage * perPage);
    return {
      posts: sliced,
      pagination: { page: safePage, totalPages, total },
    };
  }, [allPosts, activeCategory, search, activePage]);

  return (
    <div className="bg-white">
      <section className="bg-[#FAF2F1] border-b border-[#EAD9D6] py-14">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 text-center space-y-3">
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#BD7770]">TRADE RESOURCES & INSIGHTS</p>
          <h1 className="font-serif-display text-4xl sm:text-5xl font-semibold text-[#292426]">
            Export Knowledge & Industry Updates
          </h1>
          <p className="text-sm sm:text-base text-[#777174] max-w-2xl mx-auto">
            Guides on mineral laboratory analysis, international Incoterms, private-label packaging, and commercial salt
            procurement from Pakistan.
          </p>
        </div>
      </section>

      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 border-b border-[#EFE3E1] flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setSearchParams({})}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium ${
              activeCategory === 'all' ? 'bg-[#6E202A] text-white' : 'bg-[#FAF2F1] text-[#292426]'
            }`}
          >
            All Articles
          </button>
          {categories.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSearchParams({ category: c.slug })}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium ${
                activeCategory === c.slug ? 'bg-[#6E202A] text-white' : 'bg-[#FAF2F1] text-[#292426]'
              }`}
            >
              {c.name}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-[#777174] absolute left-3 top-1/2 -translate-y-1/2" />
          <label htmlFor="blog-search" className="sr-only">
            Search articles
          </label>
          <input
            id="blog-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search articles..."
            className="pl-9 pr-4 py-2 rounded-lg border border-[#EAD9D6] text-sm w-full md:w-64 focus:outline-none focus:ring-2 focus:ring-[#6E202A]"
          />
        </div>
      </section>

      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12">
        {loading ? (
          <LoadingScreen
            fullScreen={false}
            minHeight="min-h-[45vh]"
            label="Loading trade resources & articles..."
          />
        ) : posts.length === 0 ? (
          <div className="py-16 text-center text-[#777174]">No articles match your current filter.</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-7">
            {posts.map((post) => (
              <article
                key={post.id}
                className="bg-[#FAF2F1]/40 border border-[#EAD9D6] rounded-xl overflow-hidden flex flex-col hover:shadow-sm transition-shadow"
              >
                <Link to={`/resources/${post.slug}`} className="aspect-[16/10] bg-[#FAF2F1] block overflow-hidden">
                  <SafeImage src={post.featured_image} alt={post.title} className="w-full h-full object-cover" />
                </Link>
                <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2 text-xs text-[#777174]">
                      <span>{post.category_name || 'Insights'}</span>
                      <span>·</span>
                      <span className="tabular-nums">{post.published_at}</span>
                    </div>
                    <h2 className="font-serif-display text-2xl font-semibold text-[#292426] leading-snug">
                      {post.title}
                    </h2>
                    <p className="text-sm text-[#777174] line-clamp-3 leading-relaxed">{post.excerpt}</p>
                  </div>
                  <Link
                    to={`/resources/${post.slug}`}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6E202A] hover:underline"
                  >
                    Read Full Article <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}

        {pagination.totalPages > 1 && (
          <div className="flex justify-center gap-2 mt-10">
            {Array.from({ length: pagination.totalPages }).map((_, i) => {
              const pNum = i + 1;
              return (
                <button
                  key={pNum}
                  type="button"
                  onClick={() => setSearchParams({ ...(activeCategory !== 'all' ? { category: activeCategory } : {}), page: String(pNum) })}
                  className={`w-9 h-9 rounded-lg text-xs font-medium ${
                    pagination.page === pNum ? 'bg-[#6E202A] text-white' : 'bg-[#FAF2F1] text-[#292426]'
                  }`}
                >
                  {pNum}
                </button>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
