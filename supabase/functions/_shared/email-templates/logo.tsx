/// <reference types="npm:@types/react@18.3.1" />

import * as React from 'npm:react@18.3.1'
import { Img, Link } from 'npm:@react-email/components@0.0.22'

// Hosted with the website (public/email/ledepost-logo.png); the image is ~5x the display size for sharp screens.
export const LOGO_URL = 'https://ledepost.com/email/ledepost-logo.png'
export const LOGO_WIDTH = 130
export const LOGO_HEIGHT = 27 // keeps the 702×145 image's proportions

export const EmailLogo = ({ siteUrl = 'https://ledepost.com' }: { siteUrl?: string }) => (
  <Link href={siteUrl} style={{ display: 'inline-block', margin: '0 0 28px' }}>
    <Img src={LOGO_URL} width={LOGO_WIDTH} height={LOGO_HEIGHT} alt="Ledepost" style={{ display: 'block', border: 0 }} />
  </Link>
)

/** Same logo as plain HTML, for emails that aren't built with React Email. */
export const emailLogoHtml = (siteUrl = 'https://ledepost.com') =>
  `<a href="${siteUrl}" style="display:inline-block;margin:0 0 28px"><img src="${LOGO_URL}" width="${LOGO_WIDTH}" height="${LOGO_HEIGHT}" alt="Ledepost" style="display:block;border:0"></a>`
