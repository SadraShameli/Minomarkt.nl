import type { PageLink } from '~/content/utilities/page-link-list';

export const USUAL_ADDRESSES = {
    about: '/over-ons/',
    articles: '/kennisbank/',
    catering: '/catering/',
    contact: '/contact/',
    cookies: '/cookiebeleid/',
    menu: '/menu/',
    order: '/producten/',
    privacy: '/privacybeleid/',
    shop: '/winkel/',
    welcome: '/welkom/',
} as const satisfies Readonly<Record<PageLink, string>>;
