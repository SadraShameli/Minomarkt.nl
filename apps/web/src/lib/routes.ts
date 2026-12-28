import { type Placed, shownAddress } from '@minomarkt/shared/placed';
import type { Locale } from '@minomarkt/shared/values/locale';


export const folders = {
    account: '/account',
    admin: '/admin',
    allergen: '/allergeen',
    api: '/api',
    article: '/kennisbank',
    cart: '/winkelmandje',
    category: '/categorie',
    checkout: '/afrekenen',
    diet: '/dieet',
    dish: '/gerecht',
    feed: '/feed',
    ingredient: '/ingredient',
    internal: '/internal',
    mail: '/mail',
    menuDesign: '/menu-scherm',
    menuFile: '/menu-bestanden',
    monitoring: '/monitoring',
    newsletter: '/nieuwsbrief',
    order: '/account/bestelgegevens',
    orderPay: '/afrekenen/betalen',
    orderReceived: '/afrekenen/bestelling-ontvangen',
    ownData: '/mijn-gegevens',
    package: '/pakketten',
    preview: '/voorbeeld',
    search: '/zoeken',
    shopMailbox: '/winkelmail',
    staff: '/staff',
    stockAlert: '/voorraadmelding',
    stopMessages: '/afmelden',
    tag: '/kenmerk',
} as const;

export const routes = {
    account: {
        addresses: `${folders.account}/adres/`,
        details: `${folders.account}/bewerken/`,
        google: `${folders.account}/google/`,
        index: `${folders.account}/`,
        link: `${folders.account}/link/`,
        openLink: `${folders.account}/link/open`,
        order: (number: string) =>
            `${folders.order}/${encodeURIComponent(number)}/` as const,
        orderAgain: `${folders.account}/opnieuw/`,
        orders: `${folders.account}/bestellingen/`,
        password: `${folders.account}/wachtwoord-vergeten/`,
        points: `${folders.account}/loyaliteit/`,
        preferences: `${folders.account}/voorkeuren/`,
        saved: `${folders.account}/verlanglijst/`,
    },
    allergen: (placed: Placed) =>
        `${folders.allergen}/${shownAddress(placed)}/` as const,
    article: (address: string) => `${folders.article}/${address}/` as const,
    cart: `${folders.cart}/`,
    category: (placed: Placed) =>
        `${folders.category}/${shownAddress(placed)}/` as const,
    checkout: {
        index: `${folders.checkout}/`,
        orderPay: (number: string) =>
            `${folders.orderPay}/${encodeURIComponent(number)}/` as const,
        orderReceived: (number: string) =>
            `${folders.orderReceived}/${encodeURIComponent(number)}/` as const,
        receipt: (number: string) =>
            `${folders.orderReceived}/${encodeURIComponent(number)}/bon/` as const,
        testOrder: `${folders.checkout}/testbestelling/`,
    },
    diet: (placed: Placed) =>
        `${folders.diet}/${shownAddress(placed)}/` as const,
    dish: (placed: Placed) =>
        `${folders.dish}/${shownAddress(placed)}/` as const,
    feed: `${folders.feed}/`,
    home: '/',
    ingredient: (placed: Placed) =>
        `${folders.ingredient}/${shownAddress(placed)}/` as const,
    menuDesign: (address: string, locale: Locale) =>
        `${folders.menuDesign}/${locale}/${encodeURIComponent(address)}` as const,
    menuFile: (name: string) =>
        `${folders.menuFile}/${encodeURIComponent(name)}` as const,
    newsletterResult: `${folders.newsletter}/bevestigd/`,
    ownData: `${folders.ownData}/`,
    package: (placed: Placed) =>
        `${folders.package}/${shownAddress(placed)}/` as const,
    packages: `${folders.package}/`,
    preview: (locale: string, collection: string, id: string) =>
        `${folders.preview}/${locale}/${collection}/${id}/` as const,
    search: `${folders.search}/`,
    shopMailbox: `${folders.shopMailbox}/`,
    sitemap: '/sitemap.xml',
    staff: {
        leave: `${folders.staff}/leave`,
        start: `${folders.staff}/start`,
    },
    stockAlert: `${folders.stockAlert}/`,
    stopMessages: `${folders.stopMessages}/`,
    tag: (placed: Placed) => `${folders.tag}/${shownAddress(placed)}/` as const,
} as const;

const ACCOUNT = `${folders.api}/account` as const;

export const apiRoutes = {
    account: {
        addresses: `${ACCOUNT}/addresses`,
        details: `${ACCOUNT}/details`,
        dishes: (question: string) => `${ACCOUNT}/dishes${question}` as const,
        order: (number: string) =>
            `${ACCOUNT}/orders/${encodeURIComponent(number)}` as const,
        orders: (question: string) => `${ACCOUNT}/orders${question}` as const,
        overview: `${ACCOUNT}/overview`,
        points: (question: string) => `${ACCOUNT}/points${question}` as const,
        visitor: `${ACCOUNT}/visitor`,
    },
    cart: `${folders.api}/cart`,
    checkout: `${folders.api}/cart/checkout`,
    dishList: `${folders.api}/menu/list`,
    dishWindow: (address: string) =>
        `${folders.api}/menu/dishes/${encodeURIComponent(address)}` as const,
    foundIds: `${folders.api}/search/ids`,
    packageWindow: (address: string) =>
        `${folders.api}/menu/packages/${encodeURIComponent(address)}` as const,
    menuNow: `${folders.api}/menu/now`,
    mediaFile: (name: string) =>
        `${folders.api}/media/file/${encodeURIComponent(name)}` as const,
    mediaFiles: `${folders.api}/media/file/`,
    order: (number: string) =>
        `${folders.api}/orders/${encodeURIComponent(number)}` as const,
    ordering: `${folders.api}/menu/ordering`,
    orderAgain: (number: string) =>
        `${folders.api}/orders/${encodeURIComponent(number)}/again` as const,
    refusal: `${folders.api}/measuring/refusal`,
    requestChallenge: `${folders.api}/requests/challenge`,
    requestStart: `${folders.api}/requests/start`,
    searchResults: `${folders.api}/search/results`,
    stopMessages: `${folders.api}/afmelden`,
} as const;
