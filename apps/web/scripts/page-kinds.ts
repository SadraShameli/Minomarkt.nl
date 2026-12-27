import type { PageKind } from './page-weight';

export const PAGE_KINDS: readonly PageKind[] = [
    { limit: null, name: 'home', routes: ['/[locale]'] },
    { limit: null, name: 'content', routes: ['/[locale]/[...path]'] },
    {
        limit: null,
        name: 'article',
        routes: ['/[locale]/kennisbank/[article]'],
    },
    {
        limit: null,
        name: 'list of dishes',
        routes: [
            '/[locale]/allergeen/[term]',
            '/[locale]/categorie/[...category]',
            '/[locale]/dieet/[term]',
            '/[locale]/ingredient/[term]',
            '/[locale]/kenmerk/[tag]',
        ],
    },
    { limit: null, name: 'dish', routes: ['/[locale]/gerecht/[dish]'] },
    {
        limit: null,
        name: 'packages',
        routes: ['/[locale]/pakketten', '/[locale]/pakketten/[package]'],
    },
    { limit: null, name: 'search', routes: ['/[locale]/zoeken'] },
    {
        limit: null,
        name: 'checkout',
        routes: [
            '/[locale]/afrekenen',
            '/[locale]/afrekenen/betalen/[number]',
        ],
    },
    {
        limit: null,
        name: 'order',
        routes: ['/[locale]/afrekenen/bestelling-ontvangen/[number]'],
    },
    {
        limit: null,
        name: 'account',
        routes: [
            '/[locale]/account',
            '/[locale]/account/[...missing]',
            '/[locale]/account/adres',
            '/[locale]/account/bestelgegevens/[number]',
            '/[locale]/account/bestellingen',
            '/[locale]/account/loyaliteit',
            '/[locale]/account/opnieuw',
            '/[locale]/account/verlanglijst',
        ],
    },
    {
        limit: null,
        name: 'form of the account',
        routes: [
            '/[locale]/account/bewerken',
            '/[locale]/account/link',
            '/[locale]/account/voorkeuren',
            '/[locale]/account/wachtwoord-vergeten',
        ],
    },
    {
        limit: null,
        name: 'page behind a link in a mail',
        routes: [
            '/[locale]/afmelden',
            '/[locale]/afrekenen/testbestelling',
            '/[locale]/mijn-gegevens',
            '/[locale]/nieuwsbrief/bevestigd',
            '/[locale]/voorraadmelding',
            '/[locale]/winkelmail',
        ],
    },
    { limit: null, name: 'screen', routes: ['/menu-scherm/[locale]/[design]'] },
    {
        limit: null,
        name: 'preview',
        routes: ['/voorbeeld/[locale]/[collection]/[id]'],
    },
    { limit: null, name: 'admin', routes: ['/admin/[[...segments]]'] },
    { limit: null, name: 'not found', routes: ['/_not-found'] },
];
