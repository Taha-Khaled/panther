/** The store's display name (header, footer, page titles). */
export const STORE_NAME = 'Panther'

/** Brand logo served from /public (transparent PNG, 1020×450). */
export const STORE_LOGO = { src: '/panther-logo.png', width: 1020, height: 450 } as const

/**
 * The only top-level category the store sells: its subcategories and products are shown,
 * every other category and product is hidden from the storefront.
 */
export const STORE_COLLECTION = 'men'

/** The store's social media pages (footer icons). */
export const SOCIAL_LINKS = {
  facebook: 'https://www.facebook.com/profile.php?id=61572995104165',
  instagram: 'https://www.instagram.com/panthestoreeg/',
  tiktok: 'https://www.tiktok.com/@panther.eg0',
} as const
