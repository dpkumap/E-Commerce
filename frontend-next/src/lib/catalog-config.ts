// Centralized catalog pagination & hybrid infinite-scroll settings.
// Page 1 renders via SSR. Scrolling auto-loads up to CATALOG_AUTO_LOAD_PAGES;
// after that, the "Load More" button takes over so the footer stays reachable.
export const CATALOG_PAGE_SIZE = 12;
export const CATALOG_AUTO_LOAD_PAGES = 2;
