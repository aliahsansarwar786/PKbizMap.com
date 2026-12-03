/**
 * Decode common HTML entities (&amp;, &lt;, &gt;, &quot;, &#39;, &apos;, and numeric entities)
 * at render time without mutating stored business records.
 */
export function decodeHtmlEntities(str?: string | null): string {
  if (!str) return '';
  return String(str)
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#(\d+);/g, (_, dec) => String.fromCharCode(Number(dec)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}
