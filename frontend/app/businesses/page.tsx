import type { Metadata } from 'next';
import { Suspense } from 'react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import BusinessDirectory from '@/components/business/BusinessDirectory';
import CategoryBreadcrumbs from '@/components/business/CategoryBreadcrumbs';
import { safeJsonLd } from '@/lib/safeJsonLd';
import { CATEGORY_NAMES, CATEGORY_ALIASES } from '@/data/categories';
import {
  getCategorySlug,
  getCountryBySlug,
  getCountrySlug,
  getCityBySlug,
  slugify,
} from '@/lib/slugify';

interface BusinessesPageProps {
  searchParams?: Promise<{ category?: string; [key: string]: string | string[] | undefined }>;
}

function sanitizeCategory(rawCategory?: string): string | undefined {
  if (!rawCategory || typeof rawCategory !== 'string') return undefined;
  const trimmed = rawCategory.trim();
  if (!trimmed) return undefined;
  const canonicalMatch = CATEGORY_NAMES.find(
    (name) => name.toLowerCase() === trimmed.toLowerCase()
  );
  if (canonicalMatch) return canonicalMatch;
  const aliasMatch = Object.keys(CATEGORY_ALIASES).find(
    (alias) => alias.toLowerCase() === trimmed.toLowerCase()
  );
  if (aliasMatch) return CATEGORY_ALIASES[aliasMatch];
  // Allow only plain text without HTML/script markup
  if (/^[\p{L}\p{N}\s&',.\-()]+$/u.test(trimmed) && !trimmed.includes('<') && !trimmed.includes('>')) {
    return trimmed;
  }
  return undefined;
}

function getCanonicalForQuery(params?: { [key: string]: string | string[] | undefined }): string {
  const defaultCanonical = 'https://www.bizprimehub.com/businesses';
  if (!params) return defaultCanonical;

  // If there are search keywords, ratings, sort, or pagination > 1, stay on /businesses
  const rawKeyword = typeof params.keyword === 'string' ? params.keyword.trim() : '';
  const rawRating = typeof params.rating === 'string' ? params.rating.trim() : '';
  const rawPage = typeof params.page === 'string' ? params.page.trim() : '';
  if (rawKeyword || rawRating || (rawPage && rawPage !== '1')) {
    return defaultCanonical;
  }

  const rawCat = typeof params.category === 'string' ? params.category : undefined;
  const rawCity = typeof params.city === 'string' ? params.city : undefined;
  const rawCountry = typeof params.country === 'string' ? params.country : undefined;

  const categoryName = sanitizeCategory(rawCat);
  const cityInfo = rawCity ? getCityBySlug(slugify(rawCity)) : undefined;
  const country = rawCountry ? getCountryBySlug(slugify(rawCountry)) : cityInfo?.country;

  // 1. Category + City
  if (categoryName && cityInfo) {
    return `https://www.bizprimehub.com/categories/${getCategorySlug(categoryName)}/${cityInfo.slug}`;
  }

  // 2. Category only
  if (categoryName && !rawCity) {
    return `https://www.bizprimehub.com/categories/${getCategorySlug(categoryName)}`;
  }

  // 3. City (and country)
  if (cityInfo && !categoryName) {
    return `https://www.bizprimehub.com/cities/${getCountrySlug(cityInfo.country)}/${cityInfo.slug}`;
  }

  // 4. Country only
  if (country && !rawCity && !categoryName) {
    return `https://www.bizprimehub.com/cities/${getCountrySlug(country)}`;
  }

  return defaultCanonical;
}

export async function generateMetadata({ searchParams }: BusinessesPageProps): Promise<Metadata> {
  const resolved = searchParams ? await searchParams : undefined;
  const canonical = getCanonicalForQuery(resolved);
  const rawKeyword = typeof resolved?.keyword === 'string' ? resolved.keyword.trim() : '';
  const rawRating = typeof resolved?.rating === 'string' ? resolved.rating.trim() : '';
  const rawSort = typeof resolved?.sort === 'string' ? resolved.sort.trim() : '';
  const isSearchUrl = Boolean(rawKeyword || rawRating || rawSort);

  return {
    title: 'Browse All Businesses',
    description:
      'Browse trusted local businesses across Pakistan, UAE and the USA. Free business listing — add your business and get found on Google.',
    ...(isSearchUrl ? { robots: { index: false, follow: true } } : {}),
    alternates: {
      canonical,
    },
    openGraph: {
      title: 'Browse All Businesses | BizPrimeHub',
      description:
        'Browse trusted local businesses across Pakistan, UAE and the USA. Free business listing — add your business and get found on Google.',
      url: canonical,
      siteName: 'BizPrimeHub',
      type: 'website',
      images: ['/og-default.jpg'],
    },
    twitter: {
      card: 'summary_large_image',
      title: 'Browse All Businesses | BizPrimeHub',
      description:
        'Browse trusted local businesses across Pakistan, UAE and the USA. Free business listing — add your business and get found on Google.',
      images: ['/og-default.jpg'],
    },
  };
}

async function fetchDefaultBusinesses(): Promise<{ businesses: any[]; pagination: any }> {
  const primaryApi = process.env.NEXT_PUBLIC_API_URL || 'https://pkbizmap-backend.vercel.app/api';
  const fallbackApi = 'https://pkbizmap-backend.vercel.app/api';

  try {
    const res = await fetch(`${primaryApi}/businesses?sort=-createdAt&page=1&limit=12`, {
      next: { revalidate: 3600 },
    });
    if (res.ok) {
      const json = await res.json();
      return {
        businesses: json.data?.businesses || [],
        pagination: json.data?.pagination || null,
      };
    }
  } catch (err) {
    // fallback
  }

  if (primaryApi !== fallbackApi) {
    try {
      const fbRes = await fetch(`${fallbackApi}/businesses?sort=-createdAt&page=1&limit=12`, {
        next: { revalidate: 3600 },
      });
      if (fbRes.ok) {
        const json = await fbRes.json();
        return {
          businesses: json.data?.businesses || [],
          pagination: json.data?.pagination || null,
        };
      }
    } catch (fbErr) {
      // ignore
    }
  }

  return { businesses: [], pagination: null };
}

export default async function BusinessesPage({ searchParams }: BusinessesPageProps) {
  const resolvedParams = searchParams ? await searchParams : undefined;
  const rawCategoryParam = typeof resolvedParams?.category === 'string' ? resolvedParams.category : undefined;
  const categoryParam = sanitizeCategory(rawCategoryParam);

  const { businesses: initialBusinesses, pagination: initialPagination } = await fetchDefaultBusinesses();

  const canonical = getCanonicalForQuery(resolvedParams);
  const collectionJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'CollectionPage',
    name: 'Browse All Businesses',
    url: canonical,
    description:
      'Browse trusted local businesses across Pakistan, UAE and the USA. Free business listing — add your business and get found on Google.',
    isPartOf: {
      '@type': 'Organization',
      name: 'BizPrimeHub',
      url: 'https://www.bizprimehub.com',
    },
  };

  const breadcrumbJsonLd = categoryParam
    ? {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'Home',
            item: 'https://www.bizprimehub.com/',
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: 'Categories',
            item: 'https://www.bizprimehub.com/categories',
          },
          {
            '@type': 'ListItem',
            position: 3,
            name: categoryParam,
            item: `https://www.bizprimehub.com/categories/${getCategorySlug(categoryParam)}`,
          },
        ],
      }
    : null;

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd(collectionJsonLd) }}
      />
      {breadcrumbJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
        />
      )}
      <Navbar />
      <main>
        <div className="page-header">
          <div className="container-max">
            <Suspense fallback={null}>
              <CategoryBreadcrumbs initialCategory={categoryParam} />
            </Suspense>
            <h1 style={{ fontSize: '1.75rem', fontWeight: 700, color: '#1f2937' }}>
              Business Directory
            </h1>
            <p style={{ color: '#6b7280', marginTop: '0.25rem' }}>
              Discover and connect with verified local businesses
            </p>
          </div>
        </div>
        <Suspense fallback={<div className="container-max py-8 text-center text-gray-500">Loading directory...</div>}>
          <BusinessDirectory {...{ initialBusinesses, initialPagination }} />
        </Suspense>
      </main>
      <Footer />
    </>
  );
}
