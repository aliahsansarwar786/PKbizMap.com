import Link from 'next/link';

interface HubPaginationProps {
  basePath: string;
  currentPage: number;
  totalPages: number;
}

export function parseHubPage(rawPage?: string | string[]): number | null {
  if (rawPage === undefined) return 1;
  if (Array.isArray(rawPage)) return null;
  const trimmed = rawPage.trim();
  if (!trimmed) return 1;
  if (!/^\d+$/.test(trimmed)) return null;
  const num = Number(trimmed);
  if (!Number.isSafeInteger(num) || num < 1) return null;
  return num;
}

function getPageHref(basePath: string, page: number): string {
  return page <= 1 ? basePath : `${basePath}?page=${page}`;
}

export default function HubPagination({
  basePath,
  currentPage,
  totalPages,
}: HubPaginationProps) {
  if (totalPages <= 1) return null;

  const pages: number[] = [];
  for (let i = 1; i <= totalPages; i++) {
    if (i === 1 || i === totalPages || Math.abs(i - currentPage) <= 1) {
      pages.push(i);
    }
  }

  return (
    <nav
      aria-label="Pagination"
      className="mt-10 flex flex-wrap items-center justify-center gap-2"
    >
      {currentPage > 1 ? (
        <Link
          href={getPageHref(basePath, currentPage - 1)}
          rel="prev"
          className="inline-flex items-center px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 bg-white hover:bg-blue-50 hover:text-blue-700 border border-slate-200 transition-colors"
        >
          &larr; Prev
        </Link>
      ) : (
        <span
          aria-disabled="true"
          className="inline-flex items-center px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-400 bg-slate-50 border border-slate-200 select-none"
        >
          &larr; Prev
        </span>
      )}

      {pages.map((p, idx) => {
        const prev = pages[idx - 1];
        const showEllipsis = prev !== undefined && p - prev > 1;
        const isCurrent = p === currentPage;

        return (
          <span key={p} className="inline-flex items-center gap-2">
            {showEllipsis && (
              <span className="hidden sm:inline px-1 text-slate-400 text-sm select-none">
                ...
              </span>
            )}
            <Link
              href={getPageHref(basePath, p)}
              aria-current={isCurrent ? 'page' : undefined}
              className={
                isCurrent
                  ? 'inline-flex items-center justify-center min-w-[38px] px-3 py-2 rounded-xl text-xs sm:text-sm font-bold bg-blue-600 text-white border border-blue-600'
                  : 'hidden sm:inline-flex items-center justify-center min-w-[38px] px-3 py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 bg-white hover:bg-blue-50 hover:text-blue-700 border border-slate-200 transition-colors'
              }
            >
              {p}
            </Link>
          </span>
        );
      })}

      {currentPage < totalPages ? (
        <Link
          href={getPageHref(basePath, currentPage + 1)}
          rel="next"
          className="inline-flex items-center px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-700 bg-white hover:bg-blue-50 hover:text-blue-700 border border-slate-200 transition-colors"
        >
          Next &rarr;
        </Link>
      ) : (
        <span
          aria-disabled="true"
          className="inline-flex items-center px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold text-slate-400 bg-slate-50 border border-slate-200 select-none"
        >
          Next &rarr;
        </span>
      )}
    </nav>
  );
}
