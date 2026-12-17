import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SocialLinks } from '@/components/layout/social-links'

describe('SocialLinks', () => {
  it("links to Panther's Facebook, Instagram and TikTok pages", () => {
    render(<SocialLinks />)
    const links = within(screen.getByRole('list', { name: 'Social media' })).getAllByRole('link')
    expect(links.map((link) => [link.getAttribute('aria-label'), link.getAttribute('href')])).toEqual([
      ['Facebook (opens in a new tab)', 'https://www.facebook.com/profile.php?id=61572995104165'],
      ['Instagram (opens in a new tab)', 'https://www.instagram.com/panthestoreeg/'],
      ['TikTok (opens in a new tab)', 'https://www.tiktok.com/@panther.eg0'],
    ])
  })

  it('opens each page in a new tab without giving it access to the store', () => {
    render(<SocialLinks />)
    for (const link of screen.getAllByRole('link')) {
      expect(link).toHaveAttribute('target', '_blank')
      expect(link.getAttribute('rel')?.split(' ')).toEqual(expect.arrayContaining(['noopener', 'noreferrer']))
    }
  })

  it('shows a decorative icon in each link', () => {
    render(<SocialLinks />)
    for (const link of screen.getAllByRole('link')) {
      expect(link.querySelector('svg')).toHaveAttribute('aria-hidden', 'true')
    }
  })
})
