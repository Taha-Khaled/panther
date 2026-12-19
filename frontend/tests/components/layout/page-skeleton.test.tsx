import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import AdminLoading from '@/app/admin/loading'
import CartLoading from '@/app/(store)/cart/loading'
import StoreLoading from '@/app/(store)/loading'
import ProductLoading from '@/app/(store)/products/[slug]/loading'
import ProductsLoading from '@/app/(store)/products/loading'
import AccountLoading from '@/app/account/loading'
import { PageSkeleton } from '@/components/layout/page-skeleton'
import { renderWithI18n } from '../../helpers/i18n'

describe('PageSkeleton', () => {
  it.each([
    ['the store', StoreLoading, 'grid'],
    ['the product list', ProductsLoading, 'grid'],
    ['a product page', ProductLoading, 'product'],
    ['the cart', CartLoading, 'list'],
    ['the account', AccountLoading, 'list'],
    ['the admin area', AdminLoading, 'list'],
  ])('shows a placeholder while %s loads', (_, Loading, kind) => {
    render(<Loading />)
    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('Loading…')
    expect(status).toHaveAttribute('aria-busy', 'true')
    expect(status).toHaveAttribute('data-skeleton', kind)
  })

  it('is a list by default and says "loading" in Arabic', () => {
    renderWithI18n(<PageSkeleton />, 'ar')
    expect(screen.getByRole('status')).toHaveTextContent('بيحمل…')
    expect(screen.getByRole('status')).toHaveAttribute('data-skeleton', 'list')
  })
})
