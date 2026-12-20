import type { Metadata } from 'next';
import { permanentRedirect, notFound } from 'next/navigation';
import Link from 'next/link';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { safeJsonLd } from '@/lib/safeJsonLd';
import BusinessDetail from '@/components/business/BusinessDetail';
import BusinessCard from '@/components/business/BusinessCard';
import {
  getCategorySlug,
  getCityBySlug,
  getCountrySlug,
  slugify,
} from '@/lib/slugify';
import { fetchLandingBusinesses } from '@/lib/landingData';
import { SEO_KEYWORDS } from '@/lib/seoKeywords';
import { decodeHtmlEntities } from '@/lib/decodeHtmlEntities';

interface BusinessDetailPageProps {
  params: Promise<{ id: string }>;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function containsTerm(haystack: string, term: string): boolean {
  if (!haystack || !term) return false;
  const regex = new RegExp(`(?:^|[^\\p{L}\\p{N}])${escapeRegExp(term)}(?:$|[^\\p{L}\\p{N}])`, 'iu');
  return regex.test(haystack);
}

function cutAtWordBoundary(str: string, maxLen: number): string {
  if (str.length <= maxLen) return str;
  const sub = str.slice(0, maxLen + 1);
  const lastSpace = sub.lastIndexOf(' ');
  if (lastSpace > 0) {
    return sub.slice(0, lastSpace).trim();
  }
  return str.slice(0, maxLen).trim();
}

type BusinessFetchResult =
  | { status: 'found'; business: any }
  | { status: 'not_found'; business: null }
  | { status: 'api_error'; business: null };

async function fetchSingleBusiness(url: string): Promise<BusinessFetchResult> {
  try {
    const res = await fetch(url, {
      next: { revalidate: 3600 },
    });
    if (res.status === 404) {
      return { status: 'not_found', business: null };
    }
    if (res.ok) {
      const json = await res.json();
      if (json.data?.business) {
        return { status: 'found', business: json.data.business };
      }
      return { status: 'not_found', business: null };
    }
    return { status: 'api_error', business: null };
  } catch {
    return { status: 'api_error', business: null };
  }
}

async function getBusiness(id: string): Promise<BusinessFetchResult> {
  const primaryApi = process.env.NEXT_PUBLIC_API_URL || 'https://pkbizmap-backend.vercel.app/api';
  const fallbackApi = 'https://pkbizmap-backend.vercel.app/api';
  const encodedId = encodeURIComponent(id);

  const primaryResult = await fetchSingleBusiness(`${primaryApi}/businesses/${encodedId}`);
  if (primaryResult.status === 'found') {
    return primaryResult;
  }

  if (primaryApi !== fallbackApi) {
    return fetchSingleBusiness(`${fallbackApi}/businesses/${encodedId}`);
  }

  return primaryResult;
}

export async function generateMetadata({ params }: BusinessDetailPageProps): Promise<Metadata> {
  const { id } = await params;
  const result = await getBusiness(id);

  if (result.status === 'not_found') {
    return {
      title: 'Business Not Found',
      description: 'The requested business listing could not be found.',
      robots: { index: false, follow: false },
    };
  }

  if (result.status === 'api_error') {
    return {
      title: 'Temporarily Unavailable',
      description: 'This business listing is temporarily unavailable. Please try again later.',
      robots: { index: false, follow: false },
    };
  }

  const business = result.business;

  const name = decodeHtmlEntities(business.title || '').trim();
  const category = (business.category || 'Business').trim();
  const city = (business.address?.city || '').trim();
  const slug = business.slug || id;

  const seoEntry = (business.slug && SEO_KEYWORDS[business.slug]) || SEO_KEYWORDS[id];
  const mainKeyword = seoEntry?.main;
  const applySeo = Boolean(seoEntry && mainKeyword && !name.toLowerCase().includes(mainKeyword.toLowerCase()));

  let prefix = '';
  if (applySeo && mainKeyword) {
    const candSeo = `${mainKeyword} — ${name}`;
    if (candSeo.length <= 46) {
      prefix = candSeo;
    } else if (mainKeyword.length <= 46) {
      prefix = mainKeyword;
    } else {
      prefix = cutAtWordBoundary(mainKeyword, 46);
    }
  } else {
    prefix = name;
  }

  const hasCategory = Boolean(category && containsTerm(prefix, category));
  const hasCity = Boolean(city && containsTerm(prefix, city));

  let titleSuffix = '';
  if (!hasCategory && category && !hasCity && city) {
    titleSuffix = ` — ${category} in ${city}`;
  } else if (!hasCategory && category) {
    titleSuffix = ` — ${category}`;
  } else if (!hasCity && city) {
    titleSuffix = ` in ${city}`;
  }

  const baseTitle = `${prefix}${titleSuffix}`;

  const finalTitle = `${baseTitle} | BizPrimeHub`;
  const canonicalUrl = `https://www.bizprimehub.com/businesses/${slug}`;

  let firstSentence = '';
  if (business.description) {
    const cleanDesc = decodeHtmlEntities(business.description).replace(/\s+/g, ' ').trim();
    if (cleanDesc) {
      const match = cleanDesc.match(/^(.*?[.!?])(?:\s|$)/);
      firstSentence = match ? match[1].trim() : cleanDesc;
    }
  }

  const street = (business.address?.street || '').trim();
  let middle = '';
  if (firstSentence) {
    middle = firstSentence;
  } else if (street) {
    middle = street.endsWith('.') ? street : `${street}.`;
  }

  let composedDesc = '';
  if (applySeo && mainKeyword) {
    const location = city ? `${city}, Pakistan` : 'Pakistan';
    const descWithMiddle = middle
      ? `${mainKeyword} — ${name} is a ${category} business in ${location}. ${middle} Find phone, address and reviews on BizPrimeHub.`
      : '';
    const descWithoutMiddle = `${mainKeyword} — ${name} is a ${category} business in ${location}. Find phone, address and reviews on BizPrimeHub.`;

    if (descWithMiddle && descWithMiddle.length <= 156) {
      composedDesc = descWithMiddle;
    } else if (descWithoutMiddle.length <= 156) {
      composedDesc = descWithoutMiddle;
    } else {
      composedDesc = cutAtWordBoundary(descWithMiddle || descWithoutMiddle, 156);
    }
  } else {
    if (middle) {
      const intro = city ? `${name} is a ${category} business in ${city}.` : `${name} is a ${category} business.`;
      composedDesc = `${intro} ${middle} Find phone, address and reviews on BizPrimeHub.`;
    } else {
      composedDesc = `${name} is a ${category} business in ${city ? `${city}, Pakistan` : 'Pakistan'}. Find phone, address and reviews on BizPrimeHub.`;
    }
  }

  const description = cutAtWordBoundary(composedDesc, 156);

  const defaultOgImage = 'https://www.bizprimehub.com/og-default.jpg';
  const ogImage = business.images?.[0]?.url || defaultOgImage;

  const trimmedDescription = decodeHtmlEntities(business.description || '').trim();
  const hasPhone = Boolean((business.phone || '').trim());
  const hasWebsite = Boolean((business.website || '').trim());
  const isThinListing = trimmedDescription.length < 50 && !hasPhone && !hasWebsite;

  return {
    title: baseTitle,
    description,
    ...(isThinListing ? { robots: { index: false, follow: true } } : {}),
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: finalTitle,
      description,
      url: canonicalUrl,
      type: 'website',
      images: [
        {
          url: ogImage,
          alt: finalTitle,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: finalTitle,
      description,
      images: [ogImage],
    },
  };
}

export default async function BusinessDetailPage({ params }: BusinessDetailPageProps) {
  const { id } = await params;
  const result = await getBusiness(id);

  if (result.status === 'not_found') {
    notFound();
  }

  if (result.status === 'api_error') {
    throw new Error('Business listing service is temporarily unavailable. Please try again later.');
  }

  const business = result.business;

  // TASK 4: If opened with an old Mongo ID (or anything other than its slug),
  // permanently redirect (HTTP 308) to the slug URL BEFORE rendering
  if (business?.slug && id !== business.slug) {
    permanentRedirect(`/businesses/${business.slug}`);
  }

  let jsonLd = null;
  let breadcrumbJsonLd = null;
  let introParagraph = '';
  let decodedTitle = '';
  let pageH1 = '';
  let categorySlug = '';
  let cityInfo: ReturnType<typeof getCityBySlug> = undefined;
  let countrySlug = '';
  let citySlug = '';
  let cityName = '';
  let categoryName = '';
  let similarBusinesses: any[] = [];

  if (business) {
    categoryName = (business.category || 'Business').trim();
    categorySlug = getCategorySlug(categoryName);
    const rawCity = (business.address?.city || '').trim();
    if (rawCity) {
      cityInfo = getCityBySlug(slugify(rawCity));
      if (cityInfo) {
        countrySlug = getCountrySlug(cityInfo.country);
        citySlug = cityInfo.slug;
        cityName = cityInfo.city;

        try {
          const similarRes = await fetchLandingBusinesses({
            category: business.category,
            city: cityName,
            limit: 9,
          });
          if (similarRes?.businesses && Array.isArray(similarRes.businesses)) {
            similarBusinesses = similarRes.businesses
              .filter((b: any) => {
                const isSameId = b._id && business._id && String(b._id) === String(business._id);
                const isSameSlug = b.slug && business.slug && b.slug === business.slug;
                return !isSameId && !isSameSlug;
              })
              .slice(0, 8);
          }
        } catch (e) {
          similarBusinesses = [];
        }
      }
    }

    decodedTitle = decodeHtmlEntities(business.title || '').trim();
    const city = (business.address?.city || '').trim();
    const country = (business.address?.country || 'Pakistan').trim();
    const street = (business.address?.street || '').trim();
    const location = city ? `${city}, ${country}` : country;

    const seoEntry = (business.slug && SEO_KEYWORDS[business.slug]) || SEO_KEYWORDS[id];
    const mainKeyword = seoEntry?.main;
    const applySeo = Boolean(seoEntry && mainKeyword && !decodedTitle.toLowerCase().includes(mainKeyword.toLowerCase()));

    pageH1 = applySeo && mainKeyword ? `${mainKeyword} — ${decodedTitle}` : decodedTitle;

    if (applySeo && mainKeyword) {
      introParagraph = `${mainKeyword} — ${decodedTitle} is a ${categoryName} business in ${location}.${street ? ` ${street}` : ''}`;
    } else {
      introParagraph = `${decodedTitle} is a ${categoryName} business in ${location}.${street ? ` ${street}` : ''}`;
    }

    const zip = (business.address?.zipCode || '').trim();
    const rawDesc = (business.description || '').replace(/\s+/g, ' ').trim();
    const slug = business.slug || id;

    const schema: Record<string, any> = {
      '@context': 'https://schema.org',
      '@type': 'LocalBusiness',
      name: business.title,
      url: `https://www.bizprimehub.com/businesses/${slug}`,
    };

    if (rawDesc) {
      schema.description = rawDesc;
    }

    if (business.images && Array.isArray(business.images) && business.images.length > 0) {
      const urls = business.images.map((img: any) => img?.url).filter(Boolean);
      if (urls.length === 1) {
        schema.image = urls[0];
      } else if (urls.length > 1) {
        schema.image = urls;
      }
    }

    const phone = (business.phone || business.whatsapp || '').trim();
    if (phone) {
      schema.telephone = phone;
    }

    const address: Record<string, any> = {
      '@type': 'PostalAddress',
    };
    let hasAddress = false;
    if (street) {
      address.streetAddress = street;
      hasAddress = true;
    }
    if (city) {
      address.addressLocality = city;
      hasAddress = true;
    }
    if (country) {
      address.addressCountry = country;
      hasAddress = true;
    }
    if (zip) {
      address.postalCode = zip;
      hasAddress = true;
    }
    if (hasAddress) {
      schema.address = address;
    }

    const avgRating = Number(business.averageRating);
    const reviewCount = Number(business.reviewCount);
    if (!isNaN(avgRating) && avgRating > 0 && !isNaN(reviewCount) && reviewCount > 0) {
      schema.aggregateRating = {
        '@type': 'AggregateRating',
        ratingValue: avgRating,
        reviewCount: reviewCount,
      };
    }

    jsonLd = schema;

    const rawCountry = (business.address?.country || '').trim();
    const crumbCountry = cityInfo?.country || rawCountry;
    const crumbCountrySlug = crumbCountry ? getCountrySlug(crumbCountry) : '';
    const crumbCity = cityInfo?.city || (business.address?.city || '').trim();
    const crumbCitySlug = cityInfo?.slug || (crumbCity ? slugify(crumbCity) : '');

    const breadcrumbItems: { '@type': string; position: number; name: string; item: string }[] = [
      {
        '@type': 'ListItem',
        position: 1,
        name: 'Home',
        item: 'https://www.bizprimehub.com/',
      },
    ];
    if (crumbCountry && crumbCountrySlug) {
      breadcrumbItems.push({
        '@type': 'ListItem',
        position: breadcrumbItems.length + 1,
        name: crumbCountry,
        item: `https://www.bizprimehub.com/cities/${crumbCountrySlug}`,
      });
    }
    if (crumbCity && crumbCountrySlug && crumbCitySlug) {
      breadcrumbItems.push({
        '@type': 'ListItem',
        position: breadcrumbItems.length + 1,
        name: crumbCity,
        item: `https://www.bizprimehub.com/cities/${crumbCountrySlug}/${crumbCitySlug}`,
      });
    }
    if (categoryName && categorySlug) {
      breadcrumbItems.push({
        '@type': 'ListItem',
        position: breadcrumbItems.length + 1,
        name: crumbCity ? `${categoryName} in ${crumbCity}` : categoryName,
        item: crumbCitySlug
          ? `https://www.bizprimehub.com/categories/${categorySlug}/${crumbCitySlug}`
          : `https://www.bizprimehub.com/categories/${categorySlug}`,
      });
    }
    breadcrumbItems.push({
      '@type': 'ListItem',
      position: breadcrumbItems.length + 1,
      name: decodedTitle,
      item: `https://www.bizprimehub.com/businesses/${slug}`,
    });

    breadcrumbJsonLd = {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: breadcrumbItems,
    };
  }

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(jsonLd) }}
        />
      )}
      {breadcrumbJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: safeJsonLd(breadcrumbJsonLd) }}
        />
      )}
      <Navbar />
      <main>
        {business && (
          <div className="container-max pt-6">
            <h1 style={{ fontSize: '1.625rem', fontWeight: 700, color: '#1f2937' }}>
              {pageH1}
            </h1>
            <p style={{ fontSize: '0.875rem', color: '#4b5563', marginTop: '0.5rem' }}>
              {introParagraph}
            </p>
          </div>
        )}
        <BusinessDetail id={business?.slug || id} initialBusiness={business} />

        {business && (
          <>
            {/* Part 1.1: Browse more section */}
            <section className="container-max py-8">
              <div className="border-t border-slate-200/80 pt-6">
                <h2 className="text-base font-bold text-slate-800 mb-3">Browse more</h2>
                <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
                  <Link
                    href={`/categories/${categorySlug}`}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200/80 transition-colors"
                  >
                    <span>More {categoryName} businesses</span>
                    <span aria-hidden="true">&rarr;</span>
                  </Link>
                  {cityInfo && (
                    <>
                      <Link
                        href={`/cities/${countrySlug}/${citySlug}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200/80 transition-colors"
                      >
                        <span>More businesses in {cityName}</span>
                        <span aria-hidden="true">&rarr;</span>
                      </Link>
                      <Link
                        href={`/categories/${categorySlug}/${citySlug}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200/80 transition-colors"
                      >
                        <span>More {categoryName} in {cityName}</span>
                        <span aria-hidden="true">&rarr;</span>
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </section>

            {/* Part 1.2: Similar businesses card row */}
            {similarBusinesses.length > 0 && (
              <section className="container-max pb-14">
                <div className="border-t border-slate-200/80 pt-8">
                  <h2 className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight mb-5">
                    More {categoryName} in {cityName}
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5">
                    {similarBusinesses.map((b: any) => (
                      <BusinessCard key={b._id} business={b} />
                    ))}
                  </div>
                </div>
              </section>
            )}
          </>
        )}
      </main>
      <Footer />
    </>
  );
}
