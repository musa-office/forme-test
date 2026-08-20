import type { NavLink } from '@/config/site';

/**
 * Which navigation item should read as current.
 *
 * Shared by <Header> and <MobileNav> so the desktop nav and the drawer can
 * never disagree about where the visitor is — they are the same navigation at
 * two breakpoints.
 *
 * `activeLabel` is an explicit override for pages the URL cannot classify: a
 * product page lives at /products/… but belongs under Collections.
 */
export function isActiveNav(link: NavLink, pathname: string, activeLabel?: string): boolean {
  if (activeLabel) return link.label === activeLabel;

  const base = link.match ?? link.href;
  // Exact match for the root, prefix match otherwise, so /journal/a-post keeps
  // the Journal item lit without /journal matching every path.
  return base === '/' ? pathname === '/' : pathname === base || pathname.startsWith(`${base}/`);
}
