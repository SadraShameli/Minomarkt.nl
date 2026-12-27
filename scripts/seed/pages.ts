import type { CategoryKey, Moment, PackageKey, PhotoKey } from './catalogue.ts';

export const GONE_DISH = 'verdwenen-gerecht';

export type ContentState =
    | { readonly kind: 'draft' | 'published' }
    | { readonly kind: 'planned'; readonly publishAt: Moment };

export type ContentLink =
    | { readonly address: string; readonly kind: 'address' }
    | { readonly article: string; readonly kind: 'article' }
    | { readonly category: CategoryKey; readonly kind: 'category' }
    | { readonly kind: 'package'; readonly package: PackageKey }
    | { readonly kind: 'page'; readonly page: string };

interface PageBlock {
    readonly [field: string]: unknown;
    readonly block: string;
}

export type TextPart =
    | {
          readonly block: 'consent-switches' | 'cookie-list';
          readonly kind: 'block';
      }
    | {
          readonly folds: readonly {
              readonly answer: string;
              readonly question: string;
          }[];
          readonly kind: 'folds';
      }
    | {
          readonly kind: 'introduction' | 'paragraph' | 'title';
          readonly text: string;
      };

export interface Page {
    readonly address: string;
    readonly blocks: readonly PageBlock[];
    readonly password: string | null;
    readonly photo: PhotoKey | null;
    readonly searchDescription: string;
    readonly searchTitle: string;
    readonly state: ContentState;
    readonly text: readonly TextPart[];
    readonly title: string;
}

export interface Article {
    readonly address: string;
    readonly key: string;
    readonly paragraphs: readonly string[];
    readonly photo: PhotoKey;
    readonly state: ContentState;
    readonly summary: string;
    readonly title: string;
    readonly topic: string;
    readonly writtenOn: Moment;
}

export interface MenuItem {
    readonly bottomLink?: { readonly text: string; readonly to: ContentLink };
    readonly items?: readonly {
        readonly text: string;
        readonly to: ContentLink;
    }[];
    readonly overviewText?: string;
    readonly photo?: PhotoKey;
    readonly showMenuSections?: boolean;
    readonly showPackages?: boolean;
    readonly text: string;
    readonly to: ContentLink;
}

const ORDER_BUTTON = {
    text: 'Bestel online',
    to: { kind: 'page', page: 'eten-bestellen' },
} as const;

const LIVE: ContentState = { kind: 'published' };

const QUOTES = {
    block: 'slider-quote',
    title: 'Verzonnen meningen',
    quotes: ['quote-lotte', 'quote-daan', 'quote-iris'],
} as const;

const VISIT = {
    block: 'google-map',
    title: 'Kom langs',
    text: 'We staan op een plein dat niet bestaat.',
    anchor: 'bezoek',
    showContact: true,
    showHours: true,
    showMap: true,
    showAddress: true,
    showPhone: true,
    showEmail: true,
    showContent: true,
} as const;

const pageList: readonly (Partial<Page> & {
    readonly address: string;
    readonly key: string;
    readonly title: string;
})[] = [
    {
        key: 'home',
        title: 'Home',
        address: '/',
        photo: 'zaak',
        searchTitle: 'De proefkeuken',
        searchDescription: 'Een verzonnen winkel om de site mee te bekijken.',
        blocks: [
            {
                block: 'shop-hero',
                title: 'Welkom in de proefkeuken',
                eyebrow: 'Alles hier is verzonnen',
                text: 'Kies wat je lekker vindt en haal het op.',
                photo: 'zaak',
                dishes: [
                    'pizza-zonnewijzer',
                    'burger-tractor',
                    'salade-vijver',
                ],
                buttons: [
                    ORDER_BUTTON,
                    {
                        text: 'Bekijk het menu',
                        look: 'arrow',
                        to: { kind: 'page', page: 'menu' },
                    },
                ],
            },
            {
                block: 'product-selection',
                title: 'Om mee te beginnen',
                text: 'Vier gerechten, waarvan er een niet meer bestaat.',
                dishes: [
                    'pizza-kompas',
                    'rol-noorderwind',
                    GONE_DISH,
                    'taart-honingraat',
                ],
                button: ORDER_BUTTON,
            },
            {
                block: 'bundle',
                title: 'Samen eten',
                packages: ['duo', 'gezin', 'lunch'],
            },
            {
                block: 'split-content',
                title: 'Zo werken we',
                text: 'We tekenen elk gerecht zelf.',
                photo: 'keuken',
                button: {
                    text: 'Lees over ons',
                    look: 'arrow',
                    to: { kind: 'page', page: 'over-ons' },
                },
                dishes: ['schaal-kampvuur', 'kumpir-wolkenveld'],
                facts: [
                    {
                        label: 'Warm',
                        description: 'Van de grill',
                        drawing: 'Grill',
                    },
                    {
                        label: 'Samen',
                        description: 'Om samen te eten',
                        drawing: 'Gedekte tafel',
                    },
                ],
            },
            {
                block: 'counter',
                items: [{ text: 'op een verzonnen Google', number: 4.7 }],
            },
            {
                block: 'split-content',
                title: 'Eten voor een groep',
                text: 'Wij koken, jij haalt het op.',
                photo: 'schaal-kampvuur',
                button: {
                    text: 'Bekijk catering',
                    to: { kind: 'page', page: 'catering' },
                },
                facts: [
                    {
                        label: 'Feest',
                        description: 'Voor een feest',
                        drawing: 'Verjaardag',
                    },
                    {
                        label: 'Groep',
                        description: 'Voor een groep',
                        drawing: 'Groep mensen',
                    },
                ],
            },
            QUOTES,
            {
                block: 'split-icon',
                title: 'Zo bestel je',
                parts: [
                    {
                        title: '1. Kies je eten',
                        text: 'Alles op het menu is verzonnen.',
                        drawing: 'Grill',
                    },
                    {
                        title: '2. Kies een tijd',
                        text: 'Dan maken we het vers.',
                        drawing: 'Vlees',
                    },
                    {
                        title: '3. Haal het op',
                        text: 'Je tas staat klaar.',
                        drawing: 'Boodschappen',
                    },
                ],
            },
            {
                block: 'image-grid',
                title: 'Kies je kant',
                text: 'Drie manieren om te beginnen.',
                items: [
                    {
                        photo: 'pizza-zonnewijzer',
                        link: {
                            text: 'Pizza’s',
                            look: 'arrow',
                            to: { kind: 'category', category: 'pizzas' },
                        },
                    },
                    {
                        photo: 'pakket-duo',
                        link: {
                            text: 'Pakket Tandem',
                            look: 'arrow',
                            to: { kind: 'package', package: 'duo' },
                        },
                    },
                    {
                        photo: 'zaak',
                        link: {
                            text: 'De winkel',
                            look: 'arrow',
                            to: { kind: 'page', page: 'winkel' },
                        },
                    },
                ],
            },
            {
                block: 'latest-articles',
                title: 'Lees verder',
                text: 'Kleine stukjes over eten.',
                button: {
                    text: 'Alle artikelen',
                    look: 'arrow',
                    to: { kind: 'page', page: 'kennisbank' },
                },
                count: 3,
            },
        ],
    },
    {
        key: 'eten-bestellen',
        title: 'Eten bestellen',
        address: '/producten/',
        blocks: [
            {
                block: 'hero-header-compact',
                title: 'Kies je eten',
                photo: 'schaal-kampvuur',
            },
            {
                block: 'product-overview',
                title: 'Kies je eten',
                text: 'Klik op een gerecht om het te bekijken.',
                firstCategories: ['pizzas', 'rollen', 'burgers', 'schalen'],
                showsText: true,
            },
        ],
    },
    {
        key: 'menu',
        title: 'Menu',
        address: '/menu/',
        searchDescription: 'Het hele verzonnen menu met prijzen.',
        blocks: [
            {
                block: 'shop-hero',
                title: 'Menu van de proefkeuken',
                text: 'Verzonnen pizza’s, rollen, burgers en schalen. Bestel online en haal je eten op bij de proefkeuken.',
                photo: 'pizza-zonnewijzer',
                dishes: ['pizza-kompas', 'kumpir-duinpad', 'rol-noorderwind'],
            },
            {
                block: 'menu-book',
                categories: [
                    {
                        category: 'pizzas',
                        columnGroup: 'bodem',
                        dishes: ['pizza-kompas'],
                        extraGroups: ['extra-beleg'],
                        isTall: true,
                    },
                    {
                        category: 'rollen',
                        dishes: ['rol-noorderwind', 'rol-tuinhek'],
                        extraGroups: ['saus-bij-rol'],
                        isTall: false,
                    },
                    { category: 'dranken', isTall: false },
                    {
                        category: 'aardappels',
                        dishes: ['kumpir-duinpad'],
                        isTall: false,
                    },
                ],
                showIngredients: true,
                showAllergens: true,
                selectionMode: 'manual',
            },
            { block: 'ordering-facts', title: 'Goed om te weten' },
        ],
    },
    {
        key: 'menu-tv',
        title: 'Menu TV',
        address: '/menu-tv/',
        blocks: [{ block: 'menu-board' }],
    },
    {
        key: 'winkel',
        title: 'Winkel',
        address: '/winkel/',
        blocks: [
            {
                block: 'shop-hero',
                title: 'Onze verzonnen winkel',
                text: 'Verse groente, vlees en brood, en je pakketje haal je ook hier op.',
                photo: 'zaak',
                buttons: [
                    {
                        text: 'Plan je route',
                        to: { kind: 'address', address: '#bezoek' },
                    },
                ],
            },
            {
                block: 'split-icon',
                title: 'Wat vind je hier?',
                parts: [
                    {
                        title: 'Slagerij',
                        text: 'Vers vlees, voor je gesneden zoals jij het wilt hebben.',
                        photo: 'keuken',
                        drawing: 'Vlees',
                        button: {
                            text: 'Bekijk de winkel',
                            look: 'arrow',
                            to: { kind: 'page', page: 'contact' },
                        },
                    },
                    {
                        title: 'Groente en fruit',
                        text: 'Elke dag vers uit de kist.',
                        photo: 'zaak',
                        drawing: 'Boodschappen',
                    },
                    {
                        title: 'Pakketpunt',
                        text: 'Haal je pakket op of geef er een af.',
                        drawing: 'Pakket',
                    },
                ],
            },
            {
                block: 'photo-gallery',
                title: 'Kijk rond',
                text: 'Alles is getekend.',
                photos: ['zaak', 'keuken'],
            },
            {
                block: 'counter',
                items: [{ text: 'verzonnen gerechten', number: 29 }],
            },
            VISIT,
        ],
    },
    {
        key: 'catering',
        title: 'Catering',
        address: '/catering/',
        blocks: [
            {
                block: 'shop-hero',
                title: 'Eten voor een groep',
                text: 'Schalen vol verzonnen eten voor je feest, je werk of je familie. Wij koken, jij haalt het op.',
                photo: 'schaal-kampvuur',
                buttons: [
                    {
                        text: 'Bel ons',
                        to: { kind: 'address', address: 'tel:0200001234' },
                    },
                    {
                        text: 'Catering aanvragen',
                        to: { kind: 'address', address: '#aanvraag' },
                    },
                ],
            },
            {
                block: 'split-icon',
                title: 'Zo gaat het',
                parts: [
                    {
                        title: 'Vertel met hoeveel je bent',
                        text: 'Een schatting is genoeg.',
                        drawing: 'Groep mensen',
                    },
                    {
                        title: 'Kies wat je wilt eten',
                        text: 'We denken met je mee.',
                        photo: 'schaal-kampvuur',
                        drawing: 'Verjaardag',
                        button: ORDER_BUTTON,
                    },
                ],
            },
            {
                block: 'form',
                title: 'Vraag het aan',
                text: 'Je vertelt ons wat je wilt eten. We bellen je terug om alles af te spreken. Vul het formulier in.',
                anchor: 'aanvraag',
                form: 'catering',
                amountsArticle: 'artikel-groep',
                amountsTitle: 'Hoeveel heb je nodig?',
                portions: [
                    {
                        name: 'Schaal Kampvuur',
                        advice: 'Een schaal voor twee mensen',
                        dish: 'schaal-kampvuur',
                    },
                    {
                        name: 'Taart Honingraat',
                        advice: 'Een stuk per persoon',
                        dish: 'taart-honingraat',
                    },
                ],
            },
            {
                block: 'accordion',
                title: 'Vragen over catering',
                text: 'Misschien staat je antwoord hier.',
                photo: 'schaal-kampvuur',
                groups: ['groepen'],
                useQuestions: true,
            },
            QUOTES,
        ],
    },
    {
        key: 'over-ons',
        title: 'Over ons',
        address: '/over-ons/',
        blocks: [
            {
                block: 'shop-hero',
                title: 'Wie we zijn',
                text: 'Een verzonnen familie met een verzonnen grill, midden in een verzonnen stad.',
                photo: 'keuken',
                buttons: [
                    {
                        text: 'Bekijk het menu',
                        to: { kind: 'address', address: '/menu/' },
                    },
                ],
            },
            {
                block: 'split-icon',
                title: 'Dit doen we',
                parts: [
                    {
                        title: 'Grill',
                        text: 'Vlees van het vuur, elke dag.',
                        drawing: 'Grill',
                        button: {
                            text: 'Bekijk de winkel',
                            look: 'arrow',
                            to: { kind: 'page', page: 'contact' },
                        },
                    },
                    {
                        title: 'Winkel',
                        text: 'Alles voor je eigen keuken.',
                        drawing: 'Boodschappen',
                    },
                ],
            },
            {
                block: 'photo-gallery',
                title: 'Binnen kijken',
                text: 'Drie getekende foto’s.',
                photos: ['zaak', 'keuken'],
            },
            QUOTES,
            {
                block: 'accordion',
                title: 'Veelgestelde vragen',
                text: 'Misschien staat je antwoord hier.',
                groups: ['afhalen', 'betalen'],
                button: {
                    text: 'Bekijk de winkel',
                    look: 'arrow',
                    to: { kind: 'page', page: 'contact' },
                },
                useQuestions: true,
            },
            VISIT,
        ],
    },
    {
        key: 'contact',
        title: 'Contact',
        address: '/contact/',
        blocks: [
            {
                block: 'shop-hero',
                title: 'Stel je vraag',
                text: 'Bel, app of mail. We antwoorden zo snel als het kan.',
                photo: 'zaak',
                buttons: [
                    {
                        text: 'Even bellen',
                        to: { kind: 'address', address: 'tel:0200001234' },
                    },
                    {
                        text: 'Stuur een bericht',
                        look: 'arrow',
                        to: { kind: 'address', address: '#bericht' },
                    },
                ],
            },
            {
                block: 'company-details',
                title: 'Zo bereik je ons',
                button: {
                    text: 'Stuur een bericht',
                    look: 'arrow',
                    to: { kind: 'address', address: '#bericht' },
                },
                optionsTitle: 'Zo bereik je ons',
                visit: {
                    title: 'Kom langs',
                    text: 'We staan op een plein dat niet bestaat.',
                },
                details: {
                    button: {
                        text: 'Lees meer over ons',
                        look: 'arrow',
                        to: { kind: 'page', page: 'over-ons' },
                    },
                },
                form: { title: 'Stuur een bericht', text: 'We lezen alles.' },
                questions: {
                    title: 'Veelgestelde vragen',
                    text: 'Misschien staat je antwoord hier.',
                    photo: 'keuken',
                    groups: ['afhalen', 'betalen'],
                },
            },
            VISIT,
            {
                block: 'form',
                title: 'Stuur een bericht',
                text: 'We lezen alles.',
                anchor: 'bericht',
                form: 'contact',
            },
            {
                block: 'accordion',
                title: 'Veelgestelde vragen',
                text: 'Misschien staat je antwoord hier.',
                photo: 'keuken',
                groups: ['afhalen', 'betalen'],
                useQuestions: true,
            },
        ],
    },
    {
        key: 'kennisbank',
        title: 'Kennisbank',
        address: '/kennisbank/',
        blocks: [
            { block: 'knowledge-base', title: 'Alles over verzonnen eten' },
            {
                block: 'form',
                title: 'Blijf op de hoogte',
                text: 'Een paar keer per jaar.',
                form: 'newsletter',
            },
        ],
    },
    {
        key: 'welkom',
        title: 'Welkom',
        address: '/welkom/',
        blocks: [
            {
                block: 'shop-hero',
                title: 'Welkom bij de proefkeuken',
                text: 'Je eerste online bestelling krijgt korting. Kies je gerechten en haal je eten warm op.',
                photo: 'zaak',
            },
            {
                block: 'product-selection',
                title: 'Om te proberen',
                text: 'Weet je niet wat je moet kiezen? Begin met een van deze gerechten.',
                dishes: [
                    'pizza-kompas',
                    'rol-noorderwind',
                    'bak-driehoog',
                    'taart-honingraat',
                ],
                button: ORDER_BUTTON,
            },
            {
                block: 'welcome-offer',
                title: 'Je eerste bestelling',
                text: 'Met korting, omdat je er nieuw bent.',
                benefits: [
                    { text: 'Geen servicekosten bij de keuken' },
                    { text: 'Je spaart punten' },
                    { text: 'Je kiest zelf je afhaaltijd' },
                ],
            },
            { block: 'ordering-facts', title: 'Afhalen in het kort' },
        ],
    },
    {
        key: 'winkelmandje',
        title: 'Winkelmandje',
        address: '/cart/',
        blocks: [
            {
                block: 'cart',
                title: 'Je winkelmandje',
                text: 'Klopt alles?',
                showsExtras: true,
            },
        ],
    },
    {
        key: 'afrekenen',
        title: 'Afrekenen',
        address: '/afrekenen/',
        blocks: [
            {
                block: 'checkout',
                title: 'Afrekenen',
                text: 'Nog even en je bent klaar.',
            },
        ],
    },
    {
        key: 'account',
        title: 'Account',
        address: '/account/',
        blocks: [
            {
                block: 'account-dashboard',
                heading: 'Je account',
                intro: 'Je bestellingen en je gegevens bij elkaar.',
            },
        ],
    },
    {
        key: 'privacybeleid',
        title: 'Privacybeleid',
        address: '/privacybeleid/',
        text: [
            {
                kind: 'introduction',
                text: 'Deze verzonnen tekst laat zien hoe het privacybeleid eruitziet.',
            },
            { kind: 'title', text: 'Wat we bewaren' },
            {
                kind: 'folds',
                folds: [
                    {
                        question: 'Bestellingen',
                        answer: 'Verzonnen bestellingen blijven zolang de proefkeuken bestaat.',
                    },
                    {
                        question: 'Accounts',
                        answer: 'Een verzonnen account blijft tot je het verwijdert.',
                    },
                ],
            },
            { kind: 'title', text: 'Je rechten' },
            {
                kind: 'paragraph',
                text: 'Je mag altijd vragen wat we van je bewaren.',
            },
            { kind: 'title', text: 'Vragen' },
            { kind: 'paragraph', text: 'Stel ze aan de proefkeuken.' },
        ],
    },
    {
        key: 'cookiebeleid',
        title: 'Cookiebeleid',
        address: '/cookiebeleid/',
        text: [
            {
                kind: 'introduction',
                text: 'Deze verzonnen tekst laat zien hoe het cookiebeleid eruitziet.',
            },
            { kind: 'title', text: 'Wat cookies zijn' },
            {
                kind: 'paragraph',
                text: 'Kleine bestanden die een site in je browser bewaart.',
            },
            { kind: 'title', text: 'Welke we gebruiken' },
            { block: 'cookie-list', kind: 'block' },
            { kind: 'title', text: 'Je keuze' },
            { block: 'consent-switches', kind: 'block' },
        ],
        searchDescription: 'Welke verzonnen cookies we gebruiken.',
    },
    {
        key: 'vragen',
        title: 'Vragen',
        address: '/vragen/',
        searchDescription: 'Antwoorden op verzonnen vragen.',
        blocks: [
            {
                block: 'accordion',
                title: 'Gekozen vragen',
                photo: 'limonade-vlierwolk',
                anchor: 'gekozen',
                questions: ['vraag-op-tijd', 'vraag-contant'],
                button: {
                    text: 'Stel je eigen vraag',
                    look: 'arrow',
                    to: { kind: 'page', page: 'contact' },
                },
                chooseQuestions: true,
                useQuestions: true,
            },
            {
                block: 'accordion',
                title: 'Vragen uit het menu FAQ',
                anchor: 'menu',
                useQuestions: true,
            },
        ],
    },
    {
        key: 'concept',
        title: 'Pagina in de maak',
        address: '/in-de-maak/',
        state: { kind: 'draft' },
        blocks: [
            {
                block: 'hero-header-compact',
                title: 'Nog niet af',
                photo: 'keuken',
            },
        ],
    },
    {
        key: 'gepland',
        title: 'Pagina voor later',
        address: '/voor-later/',
        state: {
            kind: 'planned',
            publishAt: { daysFromNow: 3, time: '08:00' },
        },
        blocks: [
            {
                block: 'hero-header-compact',
                title: 'Komt vanzelf online',
                photo: 'zaak',
            },
        ],
    },
    {
        key: 'besloten',
        title: 'Besloten pagina',
        address: '/besloten/',
        password: 'proefwoord',
        blocks: [
            {
                block: 'hero-header-compact',
                title: 'Je kent het proefwoord',
                photo: 'keuken',
            },
        ],
    },
];

export const pages: readonly (Page & { readonly key: string })[] = pageList.map(
    (page) => ({
        blocks: [],
        password: null,
        photo: null,
        searchDescription: '',
        searchTitle: '',
        state: LIVE,
        text: [],
        ...page,
    }),
);

export const pageLinks = {
    about: 'over-ons',
    articles: 'kennisbank',
    catering: 'catering',
    contact: 'contact',
    cookies: 'cookiebeleid',
    menu: 'menu',
    order: 'eten-bestellen',
    privacy: 'privacybeleid',
    shop: 'winkel',
    welcome: 'welkom',
} as const;

export const topics = [
    {
        key: 'koken',
        name: 'Koken',
        address: 'koken',
        searchTitle: 'Koken en bewaren',
    },
    {
        key: 'samen',
        name: 'Samen eten',
        address: 'samen-eten',
        searchTitle: '',
    },
] as const;

const articleList: readonly (Omit<Article, 'state' | 'summary'> &
    Partial<Article>)[] = [
    {
        key: 'artikel-groep',
        title: 'Hoeveel eten voor een groep?',
        address: 'hoeveel-eten-voor-een-groep',
        photo: 'schaal-kampvuur',
        summary: 'Reken het rustig uit.',
        paragraphs: [
            'Begin met het aantal mensen dat zeker komt.',
            'Een Schaal Kampvuur is genoeg voor twee. Neem voor na het eten een Taart Honingraat per persoon.',
            'Houd iets over? Zet het gekoeld weg.',
        ],
        topic: 'samen',
        writtenOn: { daysFromNow: -30, time: '10:00' },
    },
    {
        key: 'artikel-warm',
        title: 'Zo blijft je eten warm',
        address: 'zo-blijft-je-eten-warm',
        photo: 'rol-noorderwind',
        summary: 'Drie dingen die helpen.',
        paragraphs: [
            'Neem een tas mee die goed dicht kan.',
            'Zet koude dranken apart.',
            'Een Rol Noorderwind blijft in zijn papier het langst warm.',
        ],
        topic: 'koken',
        writtenOn: { daysFromNow: -18, time: '10:00' },
    },
    {
        key: 'artikel-aardappel',
        title: 'Een aardappel vullen',
        address: 'een-aardappel-vullen',
        photo: 'kumpir-wolkenveld',
        summary: 'Van boter tot rode kool.',
        paragraphs: [
            'Maak de aardappel eerst los met een vork.',
            'Doe daarna de kaas erbij, dan smelt die vanzelf.',
        ],
        topic: 'koken',
        writtenOn: { daysFromNow: -7, time: '10:00' },
    },
    {
        key: 'artikel-concept',
        title: 'Nog zonder einde',
        address: 'nog-zonder-einde',
        photo: 'keuken',
        paragraphs: ['Hier komt nog iets.'],
        topic: 'koken',
        writtenOn: { daysFromNow: 0, time: '10:00' },
        state: { kind: 'draft' },
    },
];

export const articles: readonly Article[] = articleList.map((article) => ({
    state: LIVE,
    summary: '',
    ...article,
}));

export const questionGroups = [
    { key: 'afhalen', name: 'Afhalen' },
    { key: 'betalen', name: 'Betalen' },
    { key: 'groepen', name: 'Eten voor een groep' },
] as const;

export const questions = [
    {
        key: 'vraag-op-tijd',
        group: 'afhalen',
        question: 'Wat als ik te laat ben?',
        answer: 'Bel even, dan houden we je eten warm.',
    },
    {
        key: 'vraag-ander',
        group: 'afhalen',
        question: 'Mag iemand anders mijn eten ophalen?',
        answer: 'Ja, geef je bestelnummer mee.',
    },
    {
        key: 'vraag-contant',
        group: 'betalen',
        question: 'Kan ik contant betalen?',
        answer: 'Ja, als je je eten ophaalt.',
    },
    {
        key: 'vraag-vooraf',
        group: 'groepen',
        question: 'Hoe lang van tevoren vraag ik het aan?',
        answer: 'Liefst een week. Is het eerder nodig, bel ons dan even.',
    },
    {
        key: 'vraag-dieet',
        group: 'groepen',
        question: 'Kunnen jullie rekening houden met een dieet?',
        answer: 'Ja, zet het in je aanvraag. We bellen je om het door te nemen.',
    },
    {
        key: 'vraag-schalen',
        group: 'groepen',
        question: 'Moet ik de schalen terugbrengen?',
        answer: 'Nee, je mag ze houden.',
    },
] as const;

export const quotes: readonly {
    readonly key: string;
    readonly name: string;
    readonly photo?: PhotoKey;
    readonly role: string;
    readonly text: string;
}[] = [
    {
        key: 'quote-lotte',
        name: 'Lotte',
        text: 'Mijn aardappel had precies genoeg kaas.',
        photo: 'kumpir-wolkenveld',
        role: 'Verzonnen buurvrouw',
    },
    {
        key: 'quote-daan',
        name: 'Daan',
        text: 'Snel klaar en nog warm toen ik thuis was.',
        role: 'Verzonnen fietser',
    },
    {
        key: 'quote-iris',
        name: 'Iris',
        text: 'De taart was op voordat ik een foto kon maken.',
        photo: 'taart-honingraat',
        role: 'Verzonnen fijnproever',
    },
];

export const menus: readonly {
    readonly items: readonly MenuItem[];
    readonly place: 'footer' | 'legal' | 'main';
}[] = [
    {
        place: 'main',
        items: [
            {
                text: 'Eten bestellen',
                photo: 'pizza-zonnewijzer',
                overviewText: 'Bekijk alles',
                bottomLink: {
                    text: 'Bestel online',
                    look: 'button',
                    to: { kind: 'page', page: 'eten-bestellen' },
                },
                showPackages: false,
                showMenuSections: true,
                items: [
                    {
                        text: "Pizza's",
                        to: { kind: 'category', category: 'pizzas' },
                    },
                    {
                        text: 'Rollen',
                        to: { kind: 'category', category: 'rollen' },
                    },
                ],
                to: { kind: 'page', page: 'eten-bestellen' },
            },
            {
                text: 'Pakketten',
                photo: 'pakket-duo',
                overviewText: 'Alle pakketten',
                showPackages: true,
                showMenuSections: false,
                items: [
                    {
                        text: 'Pakket Keukentafel',
                        to: { kind: 'package', package: 'gezin' },
                    },
                ],
                to: { kind: 'address', address: '/pakketten/' },
            },
            {
                text: 'Catering',
                showPackages: false,
                showMenuSections: false,
                to: { kind: 'page', page: 'catering' },
            },
            {
                text: 'Kennisbank',
                showPackages: false,
                showMenuSections: false,
                items: [
                    {
                        text: 'Eten voor een groep',
                        to: { kind: 'article', article: 'artikel-groep' },
                    },
                ],
                to: { kind: 'page', page: 'kennisbank' },
            },
        ],
    },
    {
        place: 'footer',
        items: [
            {
                text: 'Winkel',
                showPackages: false,
                showMenuSections: false,
                to: { kind: 'page', page: 'winkel' },
            },
            {
                text: 'Over ons',
                showPackages: false,
                showMenuSections: false,
                to: { kind: 'page', page: 'over-ons' },
            },
            {
                text: 'Contact',
                showPackages: false,
                showMenuSections: false,
                to: { kind: 'page', page: 'contact' },
            },
        ],
    },
    {
        place: 'legal',
        items: [
            {
                text: 'Privacybeleid',
                showPackages: false,
                showMenuSections: false,
                to: { kind: 'page', page: 'privacybeleid' },
            },
            {
                text: 'Cookiebeleid',
                showPackages: false,
                showMenuSections: false,
                to: { kind: 'page', page: 'cookiebeleid' },
            },
        ],
    },
];

export const siteTexts = {
    'error-pages': {
        notFoundText: 'Kijk of je iets anders lekker vindt.',
        notFoundTitle: 'Deze pagina is op',
    },
    footer: {
        newsletterForm: true,
        newsletterText: 'Af en toe een verzonnen nieuwtje.',
        newsletterTitle: 'Post uit de proefkeuken',
        settings: { showLogo: true, showLogos: false, showSocials: true },
    },
    'packages-page': {
        googleText: 'Bekijk de verzonnen pakketten.',
        photoOfPackage: 'gezin',
        text: 'Handig bij elkaar gezet.',
        title: 'Pakketten van de proefkeuken',
    },
    site: { icon: 'logo-proefkeuken', socialPhoto: 'zaak' },
} as const;

export const redirects: readonly {
    readonly from: string;
    readonly isOn: boolean;
    readonly kind: 'permanent' | 'temporary';
    readonly to: ContentLink | { readonly kind: 'gone' };
}[] = [
    {
        kind: 'permanent',
        from: '/oude-winkel/',
        to: { kind: 'page', page: 'winkel' },
        isOn: true,
    },
    {
        kind: 'permanent',
        from: '/oude-pizzas/',
        to: { kind: 'category', category: 'pizzas' },
        isOn: true,
    },
    {
        kind: 'temporary',
        from: '/actie/',
        to: { kind: 'address', address: '/welkom/' },
        isOn: false,
    },
    {
        kind: 'permanent',
        from: '/voorbije-actie/',
        to: { kind: 'gone' },
        isOn: true,
    },
];
