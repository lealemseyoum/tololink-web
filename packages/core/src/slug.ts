/**
 * Page addresses (`<base_url><slug>`). The renderer refuses any other slug, and the editor uses
 * the same rule to check the address field before asking the host whether it is free.
 * 3 to 64 characters: lowercase letters, digits, "-" and "_", starting and ending with a letter
 * or digit.
 */
export const PAGE_SLUG = /^[a-z0-9](?:[a-z0-9_-]{1,62}[a-z0-9])$/;

export function isValidSlug(slug: string): boolean {
  return PAGE_SLUG.test(slug);
}

/**
 * A slug suggestion from a page name: "Abebe's Café" -> "abebes-cafe". Returns "" when the name
 * has nothing usable (an Amharic name, say); the caller then asks for one.
 */
export function slugify(name: string): string {
  const slug = name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64)
    .replace(/-+$/g, "");
  return slug.length >= 3 ? slug : "";
}
