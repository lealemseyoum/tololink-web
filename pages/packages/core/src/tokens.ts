/**
 * Design tokens shared by the stylesheet, the renderer and the editor. CSS can't read custom
 * properties inside media or container queries, so styles/pages.css repeats these numbers;
 * a test checks that every query there uses one of them.
 */
export const BREAKPOINTS = { sm: 480, md: 768, lg: 1024, xl: 1280 } as const;

/**
 * Blocks switch to their "wider screens" layout when their column is at least this wide.
 * Grids add columns at BREAKPOINTS.sm (two) and BREAKPOINTS.md (three) of column width.
 */
export const WIDE_CONTAINER = 640;

/** Maximum width of the page column for each layout width. */
export const PAGE_WIDTHS = { narrow: 480, medium: 768, wide: 1120 } as const;

/** Viewport widths for the editor preview and the visual tests. */
export const PREVIEW_WIDTHS = { phone: 375, tablet: 768, desktop: 1280 } as const;

/** Ready-made colour sets the editor offers; a page stores the resulting colours, not the name. */
export const THEME_PRESETS = [
  { id: "forest", name: "Forest", appearance: "light", primary: "#0E7C66", background: "#FFFFFF", text: "#1A1A1A" },
  { id: "ocean", name: "Ocean", appearance: "light", primary: "#1565C0", background: "#F5F9FF", text: "#0D1B2A" },
  { id: "sunset", name: "Sunset", appearance: "light", primary: "#C2410C", background: "#FFF7ED", text: "#1C1917" },
  { id: "berry", name: "Berry", appearance: "light", primary: "#9D174D", background: "#FDF2F8", text: "#1F1F1F" },
  { id: "highland", name: "Highland", appearance: "light", primary: "#B45309", background: "#FEFCE8", text: "#1F2937" },
  { id: "midnight", name: "Midnight", appearance: "dark", primary: "#5EEAD4", background: "#0F172A", text: "#F1F5F9" },
  { id: "charcoal", name: "Charcoal", appearance: "dark", primary: "#FBBF24", background: "#18181B", text: "#FAFAFA" },
] as const;
