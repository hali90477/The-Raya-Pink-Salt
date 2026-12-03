import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight, Package, Search, Sparkles } from 'lucide-react';
import { SafeImage } from '../../components/SafeImage';
import { LoadingScreen } from '../../components/LoadingScreen';
import { useSite } from '../../context/SiteContext';

import { EDIBLE_SUBCATEGORIES } from '../../seed/ediblePinkSaltData';

const PAGE_SIZE = 18;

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
  const [page, setPage] = useState(1);
  const activeCategory = searchParams.get('category') || 'all';
  const activeSubcategory = searchParams.get('subcategory') || 'all';

  const categories = useMemo(() => data?.categories || [], [data?.categories]);
  const publishedProducts = useMemo(
    () => (data?.products || []).filter((p) => p.is_published !== 0),
    [data?.products]
  );

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const p of publishedProducts) {
      const slug = p.category_slug || '';
      if (slug) counts.set(slug, (counts.get(slug) || 0) + 1);
    }
    return counts;
  }, [publishedProducts]);

  const activeCategoryObj = useMemo(
    () => (activeCategory !== 'all' ? categories.find((c) => c.slug === activeCategory) || null : null),
    [categories, activeCategory]
  );

  const subcategoriesForCurrentView = useMemo(() => {
    const matching =
      activeCategory === 'all'
        ? publishedProducts
        : publishedProducts.filter((p) => p.category_slug === activeCategory);
    const set = new Set<string>();
    for (const p of matching) {
      if (p.subcategory) set.add(p.subcategory);
    }
    if (activeCategory === 'edible-himalayan-pink-salt') {
      for (const s of EDIBLE_SUBCATEGORIES) {
        if (matching.some((p) => p.subcategory === s)) set.add(s);
      }
    }
    return Array.from(set);
  }, [publishedProducts, activeCategory]);

  const products = useMemo(() => {
    const q = search.trim().toLowerCase();
    const filtered = publishedProducts.filter((p) => {
      if (activeCategory !== 'all' && p.category_slug !== activeCategory) return false;
      if (activeSubcategory !== 'all' && p.subcategory !== activeSubcategory) return false;
      if (q) {
        const hay = `${p.name} ${p.sku || ''} ${p.subcategory || ''} ${p.short_description} ${p.grades_json} ${p.category_name || ''}`.toLowerCase();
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
  }, [publishedProducts, activeCategory, activeSubcategory, search, sort]);

  useEffect(() => {
    setPage(1);
  }, [activeCategory, activeSubcategory, search, sort]);

  const shouldPaginate =
    activeCategory === 'all' && !search.trim() && activeSubcategory === 'all' && products.length > PAGE_SIZE;
  const totalPages = shouldPaginate ? Math.ceil(products.length / PAGE_SIZE) : 1;
  const visibleProducts = shouldPaginate
    ? products.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
    : products;

  const selectCategory = (slug: string) => {
    const next = new URLSearchParams(searchParams);
    if (slug === 'all') next.delete('category');
    else next.set('category', slug);
    next.delete('subcategory');
    setSearchParams(next);
  };

  const selectSubcategory = (sub: string) => {
    const next = new URLSearchParams(searchParams);
    if (sub === 'all') next.delete('subcategory');
    else next.set('subcategory', sub);
    setSearchParams(next);
  };

  return (
    <div className="bg-white">
      {/* Header Banner */}
      <section className="bg-[#FAF2F1] border-b border-[#EAD9D6] py-14">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 text-center space-y-3">
          <p className="text-xs font-semibold tracking-[0.2em] uppercase text-[#BD7770]">
            EXPORT PRODUCT CATALOG · {publishedProducts.length} EXPORT SKUS
          </p>
          <h1 className="font-serif-display text-4xl sm:text-5xl font-semibold text-[#292426]">
            {activeCategoryObj ? activeCategoryObj.name : 'Himalayan Pink Salt Range'}
          </h1>
          <p className="text-sm sm:text-base text-[#777174] max-w-2xl mx-auto">
            {activeCategoryObj
              ? activeCategoryObj.description
              : 'Direct from Pakistan’s Khewra Salt Range. Available in bulk bags, FIBC jumbo totes, culinary blocks, illuminated salt lamps, architectural tiles, and custom private-label retail packaging.'}
          </p>
        </div>
      </section>

      {/* Filter & Search Bar */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 border-b border-[#EFE3E1] space-y-4">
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
              All Categories ({publishedProducts.length})
            </button>
            {categories.map((cat) => {
              const count = categoryCounts.get(cat.slug) || 0;
              return (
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
                  {cat.name} ({count})
                </button>
              );
            })}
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
                placeholder="Search grade, mesh, SKU..."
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

        {/* Subcategory Filter Bar */}
        {subcategoriesForCurrentView.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-[#F4E9E7]">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#777174] mr-1">
              Subcategory:
            </span>
            <button
              type="button"
              onClick={() => selectSubcategory('all')}
              className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                activeSubcategory === 'all'
                  ? 'bg-[#6E202A] text-white border-[#6E202A]'
                  : 'bg-white text-[#292426] border-[#EAD9D6] hover:border-[#BD7770]'
              }`}
            >
              {activeCategory === 'edible-himalayan-pink-salt' ? 'All Grades' : 'All Styles'}
            </button>
            {subcategoriesForCurrentView.map((sub) => (
              <button
                key={sub}
                type="button"
                onClick={() => selectSubcategory(sub)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                  activeSubcategory === sub
                    ? 'bg-[#6E202A] text-white border-[#6E202A]'
                    : 'bg-white text-[#292426] border-[#EAD9D6] hover:border-[#BD7770]'
                }`}
              >
                {sub}
              </button>
            ))}
          </div>
        )}

        {/* Active Category Showcase Strip */}
        {activeCategoryObj && (
          <div className="bg-[#FAF2F1]/70 border border-[#EAD9D6] rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-16 h-16 rounded-lg overflow-hidden border border-[#EAD9D6] bg-white shrink-0">
                <SafeImage
                  src={activeCategoryObj.image_url}
                  alt={activeCategoryObj.name}
                  className="w-full h-full object-cover"
                />
              </div>
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#BD7770]">
                  {products.length} Configured Export Products
                </div>
                <h2 className="font-serif-display text-xl font-semibold text-[#292426]">
                  {activeCategoryObj.name}
                </h2>
                <p className="text-xs text-[#777174] line-clamp-1">{activeCategoryObj.description}</p>
              </div>
            </div>
            <Link
              to={`/private-label?category=${encodeURIComponent(activeCategoryObj.slug)}`}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#6E202A] hover:bg-[#581820] text-white text-xs font-semibold shrink-0 transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Private Label {activeCategoryObj.name}
            </Link>
          </div>
        )}
      </section>

      {/* Product Grid */}
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 space-y-10">
        {loading ? (
          <LoadingScreen
            fullScreen={false}
            minHeight="min-h-[45vh]"
            label="Loading salt catalog..."
          />
        ) : visibleProducts.length === 0 ? (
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
          <>
            <div className="flex items-center justify-between text-xs text-[#777174]">
              <span>
                Showing <strong className="text-[#292426] tabular-nums">{visibleProducts.length}</strong> of{' '}
                <strong className="text-[#292426] tabular-nums">{products.length}</strong> export products
              </span>
              {shouldPaginate && (
                <span className="tabular-nums">
                  Page {page} of {totalPages}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
              {visibleProducts.map((p) => {
                const grades = parseList(p.grades_json);
                return (
                  <article
                    key={`${p.slug}-${p.id}`}
                    className="bg-white border border-[#EAD9D6] rounded-xl overflow-hidden flex flex-col hover:shadow-md transition-shadow"
                  >
                    <Link to={`/products/${p.slug}`} className="aspect-[4/3] bg-[#FAF2F1] overflow-hidden block relative">
                      <SafeImage src={p.primary_image} alt={p.name} className="w-full h-full object-cover" />
                      {p.sku && (
                        <span className="absolute top-3 left-3 bg-white/95 border border-[#EAD9D6] px-2 py-0.5 rounded text-[10px] font-mono font-semibold text-[#6E202A]">
                          {p.sku}
                        </span>
                      )}
                    </Link>
                    <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                      <div className="space-y-2">
                        <div className="text-xs text-[#BD7770] font-medium">
                          {p.subcategory || p.category_name || 'Himalayan Pink Salt'}
                          {p.moq && <span className="text-[#777174]"> · MOQ: {p.moq}</span>}
                        </div>
                        <h2 className="font-serif-display text-2xl font-semibold text-[#292426]">{p.name}</h2>
                        <p className="text-sm text-[#777174] leading-relaxed">{p.short_description}</p>
                        {grades.length > 0 && (
                          <div className="pt-1 text-xs text-[#292426]">
                            <span className="font-semibold text-[#6E202A]">Options:</span> {grades.slice(0, 3).join(', ')}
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

            {shouldPaginate && totalPages > 1 && (
              <div
                data-testid="catalog-pagination"
                className="flex flex-wrap items-center justify-center gap-2 pt-4 border-t border-[#EFE3E1]"
              >
                <button
                  type="button"
                  disabled={page <= 1}
                  onClick={() => {
                    setPage((p) => Math.max(1, p - 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg border border-[#EAD9D6] text-xs font-medium text-[#292426] hover:bg-[#FAF2F1] disabled:opacity-40"
                >
                  <ChevronLeft className="w-3.5 h-3.5" /> Previous
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => {
                      setPage(pageNum);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                    className={`w-9 h-9 rounded-lg text-xs font-semibold transition-colors ${
                      page === pageNum
                        ? 'bg-[#6E202A] text-white'
                        : 'border border-[#EAD9D6] text-[#292426] hover:bg-[#FAF2F1]'
                    }`}
                  >
                    {pageNum}
                  </button>
                ))}
                <button
                  type="button"
                  disabled={page >= totalPages}
                  onClick={() => {
                    setPage((p) => Math.min(totalPages, p + 1));
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg border border-[#EAD9D6] text-xs font-medium text-[#292426] hover:bg-[#FAF2F1] disabled:opacity-40"
                >
                  Next <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
};
