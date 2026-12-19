import { PaginationLinks } from './pagination-links'

interface AdminPaginationProps {
  page: number
  totalPages: number
  /** The page's address with every other filter kept (list queries build it). */
  hrefFor: (page: number) => string
}

/**
 * Previous / next links for admin lists. The addresses are built here, on the server, and the links
 * get their text in the admin's language. Hidden when there is one page.
 */
export function AdminPagination({ page, totalPages, hrefFor }: Readonly<AdminPaginationProps>) {
  if (totalPages <= 1) return null
  return (
    <PaginationLinks
      page={page}
      totalPages={totalPages}
      previousHref={page > 1 ? hrefFor(page - 1) : null}
      nextHref={page < totalPages ? hrefFor(page + 1) : null}
    />
  )
}
