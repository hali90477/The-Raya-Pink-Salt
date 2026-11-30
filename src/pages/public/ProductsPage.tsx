import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Package, Search } from 'lucide-react';
import { SafeImage } from '../../components/SafeImage';
import { LoadingScreen } from '../../components/LoadingScreen';
import { useSite } from '../../context/SiteContext';

function parseList(raw: string): string[] {
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export const ProductsPage: React.FC = () => {
  const { data, loading } = useSite();
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('q') || '');
  const [sort, setSort] = useState(searchParams.get('sort') || 'default');
  const activeCategory = searchParams.get('category') || 'all';

  const categories = useMemo(() => data?.categories || [], [data?.categories]);

  const products = useMemo(() => {
    const all = (data?.products || []).filter((p) => p.is_published !== 0);
    const q = search.trim().toLowerCase();
    const filtered = all.filter((p) => {
      if (activeCategory !== 'all' && p.category_slug !== activeCategory) return false;
      if (q) {
        const hay = `${p.name} ${p.short_description} ${p.grades_json} ${p.category_name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    if (sort === 'name_asc') {
      return [...filtered].sort((a, b) => a.name.localeCompare(b.name));
    }
    if (sort === 'popular') {
      return [...filtered].sort((a, b) => (b.featured - a.featured) || (a.sort_order - b.sort_order));
    }
    return filtered;
  }, [data?.products, activeCategory, search, sort]);

  const selectCategory = (slug: string) => {
    const next = new URLSearchParams(searchParams);
    if (slug === 'all') next.delete('category');
    else next.set('category', slug);
    setSearchParams(next);
  };

  return (
    <div className="bg-white">
      {/* Header Banner */}
      <section className="bg-[#FAF2F1] border-b border-[#EAD9D6] py-14">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 text-center space-y-3">
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#BD7770]">EXPORT PRODUCT CATALOG</p>
          <h1 className="font-serif-display text-4xl sm:text-5xl font-semibold text-[#292426]">
            Himalayan Pink Salt Range
          </h1>
          <p className="text-sm sm:text-base text-[#777174] max-w-2xl mx-auto">
            Direct from Pakistan’s Khewra Salt Range. Available in bulk bags, FIBC jumbo totes, culinary blocks,
            illuminated salt lamps, and custom private-label retail packaging.
          </p>
        </div>
      </section>

      {/* Filter & Search Bar */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 border-b border-[#EFE3E1]">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => selectCategory('all')}
              className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                activeCategory === 'all'
                  ? 'bg-[#6E202A] text-white'
                  : 'bg-[#FAF2F1] text-[#292426] hover:bg-[#F3E2DF]'
              }`}
            >
              All Categories
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => selectCategory(cat.slug)}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors ${
                  activeCategory === cat.slug
                    ? 'bg-[#6E202A] text-white'
                    : 'bg-[#FAF2F1] text-[#292426] hover:bg-[#F3E2DF]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative">
              <Search className="w-4 h-4 text-[#777174] absolute left-3 top-1/2 -translate-y-1/2" />
              <label htmlFor="product-search" className="sr-only">
                Search products
              </label>
              <input
                id="product-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search grade, mesh, product..."
                className="pl-9 pr-4 py-2 rounded-lg border border-[#EAD9D6] text-sm w-full sm:w-64 focus:outline-none focus:ring-2 focus:ring-[#6E202A]"
              />
            </div>
            <label htmlFor="product-sort" className="sr-only">
              Sort products
            </label>
            <select
              id="product-sort"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="px-3 py-2 rounded-lg border border-[#EAD9D6] text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#6E202A]"
            >
              <option value="default">Sort: Featured</option>
              <option value="name_asc">Name: A to Z</option>
              <option value="popular">Most Requested</option>
            </select>
          </div>
        </div>
      </section>

      {/* Product Grid */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12">
        {loading ? (
          <LoadingScreen
            fullScreen={false}
            minHeight="min-h-[45vh]"
            label="Loading salt catalog..."
          />
        ) : products.length === 0 ? (
          <div className="text-center py-16 bg-[#FAF2F1]/40 rounded-xl border border-[#EFE3E1]">
            <Package className="w-10 h-10 text-[#BD7770] mx-auto mb-3" />
            <h2 className="font-serif-display text-2xl text-[#292426] font-semibold">No Matching Products</h2>
            <p className="text-sm text-[#777174] mt-1 mb-5">Try clearing your search filter or viewing all categories.</p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                selectCategory('all');
              }}
              className="px-5 py-2.5 rounded-lg bg-[#6E202A] text-white text-sm font-medium"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {products.map((p) => {
              const grades = parseList(p.grades_json);
              return (
                <article
                  key={p.id}
                  className="bg-white border border-[#EAD9D6] rounded-xl overflow-hidden flex flex-col hover:shadow-md transition-shadow"
                >
                  <Link to={`/products/${p.slug}`} className="aspect-[4/3] bg-[#FAF2F1] overflow-hidden block">
                    <SafeImage src={p.primary_image} alt={p.name} className="w-full h-full object-cover" />
                  </Link>
                  <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-2">
                      <div className="text-xs text-[#BD7770] font-medium">
                        {p.category_name || 'Himalayan Pink Salt'}
                        {p.moq && <span className="text-[#777174]"> · MOQ: {p.moq}</span>}
                      </div>
                      <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">{p.name}</h2>
                      <p className="text-sm text-[#777174] leading-relaxed">{p.short_description}</p>
                      {grades.length > 0 && (
                        <div className="pt-1 text-xs text-[#292426]">
                          <span className="font-semibold text-[#6E202A]">Grades:</span> {grades.slice(0, 3).join(', ')}
                        </div>
                      )}
                    </div>
                    <div className="pt-3 border-t border-[#F2E6E4] flex items-center justify-between gap-3">
                      <Link
                        to={`/products/${p.slug}`}
                        className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#6E202A] hover:underline"
                      >
                        View Details
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                      <Link
                        to={`/quote?product=${encodeURIComponent(p.name)}`}
                        className="px-4 py-2 rounded-lg bg-[#FAF2F1] hover:bg-[#6E202A] text-[#6E202A] hover:text-white text-xs font-semibold transition-colors"
                      >
                        Request Quote
                      </Link>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
