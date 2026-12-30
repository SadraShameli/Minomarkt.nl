import type { PageKind } from './page-weight';

export const PAGE_KINDS: readonly PageKind[] = [
    { name: 'home', routes: ['/[locale]'] },
    { name: 'content', routes: ['/[locale]/[...path]'] },
    {
        name: 'content with a list',
        routes: [
            '/[locale]/~articles/[...path]',
            '/[locale]/~board/[...path]',
            '/[locale]/~list/[question]/~articles/[...path]',
            '/[locale]/~visit/[...path]',
        ],
    },
    {
        name: 'article',
        routes: ['/[locale]/kennisbank/[article]'],
    },
    {
        name: 'list of dishes',
        routes: [
            '/[locale]/allergeen/[term]',
            '/[locale]/categorie/[...category]',
            '/[locale]/dieet/[term]',
            '/[locale]/ingredient/[term]',
            '/[locale]/kenmerk/[tag]',
            '/[locale]/~list/[question]/~order/[...path]',
            '/[locale]/~list/[question]/~place/[...path]',
            '/[locale]/~order/[...path]',
        ],
    },
    { name: 'dish', routes: ['/[locale]/gerecht/[dish]'] },
    {
        name: 'packages',
        routes: [
            '/[locale]/aanbiedingen',
            '/[locale]/pakketten',
            '/[locale]/pakketten/[package]',
            '/[locale]/~list/[question]/pakketten',
        ],
    },
    {
        name: 'search',
        routes: ['/[locale]/zoeken', '/[locale]/~list/[question]/zoeken'],
    },
    { name: 'cart', routes: ['/[locale]/winkelmandje'] },
    {
        name: 'checkout',
        routes: ['/[locale]/afrekenen', '/[locale]/afrekenen/betalen/[number]'],
    },
    {
        name: 'order',
        routes: ['/[locale]/afrekenen/bestelling-ontvangen/[number]'],
    },
    {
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
        name: 'form of the account',
        routes: [
            '/[locale]/account/bewerken',
            '/[locale]/account/link',
            '/[locale]/account/voorkeuren',
            '/[locale]/account/wachtwoord-vergeten',
        ],
    },
    {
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
    { name: 'screen', routes: ['/menu-scherm/[locale]/[design]'] },
    {
        name: 'preview',
        routes: ['/voorbeeld/[locale]/[collection]/[id]'],
    },
    { name: 'admin', routes: ['/admin/[[...segments]]'] },
    { name: 'not found', routes: ['/[locale]/~missing', '/_not-found'] },
];
