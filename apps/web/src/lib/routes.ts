export const folders = {
    account: '/account',
    admin: '/admin',
    allergen: '/allergen',
    api: '/api',
    article: '/kennisbank',
    cart: '/cart',
    category: '/product-category',
    checkout: '/afrekenen',
    diet: '/diet',
    dish: '/product',
    feed: '/feed',
    ingredient: '/ingredient',
    internal: '/internal',
    mail: '/mail',
    menuDesign: '/menu-scherm',
    menuFile: '/menu-bestanden',
    monitoring: '/monitoring',
    newsletter: '/nieuwsbrief',
    order: '/account/bestelgegevens',
    orderPay: '/afrekenen/order-pay',
    orderReceived: '/afrekenen/order-received',
    ownData: '/mijn-gegevens',
    package: '/pakketten',
    preview: '/voorbeeld',
    search: '/zoeken',
    shopMailbox: '/winkelmail',
    staff: '/staff',
    stockAlert: '/voorraadmelding',
    stopMessages: '/afmelden',
    tag: '/product-tag',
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
    allergen: (address: string) => `${folders.allergen}/${address}/` as const,
    article: (address: string) => `${folders.article}/${address}/` as const,
    cart: `${folders.cart}/`,
    category: (address: string) => `${folders.category}/${address}/` as const,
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
    diet: (address: string) => `${folders.diet}/${address}/` as const,
    dish: (address: string) => `${folders.dish}/${address}/` as const,
    feed: `${folders.feed}/`,
    home: '/',
    ingredient: (address: string) =>
        `${folders.ingredient}/${address}/` as const,
    menuDesign: (address: string) =>
        `${folders.menuDesign}/${encodeURIComponent(address)}` as const,
    menuFile: (name: string) =>
        `${folders.menuFile}/${encodeURIComponent(name)}` as const,
    newsletterResult: `${folders.newsletter}/bevestigd/`,
    ownData: `${folders.ownData}/`,
    package: (address: string) => `${folders.package}/${address}/` as const,
    packages: `${folders.package}/`,
    preview: (locale: string, collection: string, id: string) =>
        `${folders.preview}/${locale}/${collection}/${id}/` as const,
    search: '/?s=',
    searchPage: `${folders.search}/`,
    shopMailbox: `${folders.shopMailbox}/`,
    sitemap: '/sitemap.xml',
    staff: {
        leave: `${folders.staff}/leave`,
        start: `${folders.staff}/start`,
    },
    stockAlert: `${folders.stockAlert}/`,
    stopMessages: `${folders.stopMessages}/`,
    tag: (address: string) => `${folders.tag}/${address}/` as const,
} as const;

export const apiRoutes = {
    dishWindow: (address: string) =>
        `${folders.api}/menu/dishes/${encodeURIComponent(address)}` as const,
    packageWindow: (address: string) =>
        `${folders.api}/menu/packages/${encodeURIComponent(address)}` as const,
    mediaFile: (name: string) =>
        `${folders.api}/media/file/${encodeURIComponent(name)}` as const,
    mediaFiles: `${folders.api}/media/file/`,
    refusal: `${folders.api}/measuring/refusal`,
    requestChallenge: `${folders.api}/requests/challenge`,
    requestStart: `${folders.api}/requests/start`,
    stopMessages: `${folders.api}/afmelden`,
} as const;
