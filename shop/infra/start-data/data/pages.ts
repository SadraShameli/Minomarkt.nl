import type { CategoryKey, DishKey } from './dishes.ts';
import type { Moment } from './moment.ts';
import type { PackageKey } from './packages.ts';
import type { PhotoKey } from './photos.ts';

export const GONE_DISH = 'verdwenen-gerecht';

export type ContentState =
    | { kind: 'published' }
    | { kind: 'draft' }
    | { kind: 'planned'; publishAt: Moment };

export type ContentLink =
    | { kind: 'page'; page: string }
    | { kind: 'article'; article: string }
    | { kind: 'category'; category: CategoryKey }
    | { kind: 'package'; package: PackageKey }
    | { kind: 'address'; address: string };

export type ContentButton = {
    text: string;
    look: 'button' | 'arrow';
    to: ContentLink;
};

export type DishChoice = DishKey | typeof GONE_DISH;

export type PageBlock = { anchor?: string } & (
    | {
          block: 'accordion';
          title: string;
          text: string;
          from: 'menu' | 'groups' | 'questions' | 'own';
          groups: readonly string[];
          questions: readonly string[];
          own: readonly { question: string; answer: string }[];
          photo: PhotoKey | null;
          button: ContentButton | null;
      }
    | { block: 'account-dashboard'; title: string; text: string }
    | { block: 'bundle'; title: string; packages: readonly PackageKey[] }
    | { block: 'cart'; title: string; text: string; showsExtras: boolean }
    | { block: 'checkout'; title: string; text: string }
    | {
          block: 'company-details';
          title: string;
          text: string;
          button: ContentButton | null;
      }
    | {
          block: 'counter';
          figures: readonly {
              before: string;
              figure: number;
              after: string;
              text: string;
          }[];
      }
    | {
          block: 'form';
          title: string;
          text: string;
          form: 'catering' | 'contact' | 'newsletter';
          amounts: {
              title: string;
              dishes: readonly {
                  name: string;
                  advice: string;
                  photo: PhotoKey;
              }[];
              article: string;
          } | null;
      }
    | {
          block: 'google-map';
          title: string;
          text: string;
          showsTitle: boolean;
          showsContact: boolean;
          showsHours: boolean;
          showsMap: boolean;
          showsAddress: boolean;
          showsPhone: boolean;
          showsEmail: boolean;
      }
    | { block: 'hero-header-compact'; title: string; photo: PhotoKey }
    | {
          block: 'image-grid';
          title: string;
          text: string;
          photos: readonly { photo: PhotoKey; button: ContentButton }[];
      }
    | { block: 'knowledge-base'; title: string }
    | {
          block: 'latest-articles';
          title: string;
          text: string;
          amount: number;
          button: ContentButton | null;
      }
    | { block: 'menu-board' }
    | {
          block: 'menu-book';
          categories: readonly {
              category: CategoryKey;
              hasChoiceColumn: boolean;
              hasExtraChoices: boolean;
              dishes: readonly DishKey[];
              isTall: boolean;
          }[];
          showsIngredients: boolean;
          showsAllergens: boolean;
      }
    | { block: 'ordering-facts'; title: string }
    | {
          block: 'photo-gallery';
          title: string;
          text: string;
          photos: readonly PhotoKey[];
      }
    | {
          block: 'product-overview';
          title: string;
          text: string;
          showsTitle: boolean;
          categories: readonly CategoryKey[];
      }
    | {
          block: 'product-selection';
          title: string;
          text: string;
          dishes: readonly DishChoice[];
          button: ContentButton | null;
      }
    | {
          block: 'shop-hero';
          line: string;
          title: string;
          text: string;
          dishes: readonly DishKey[];
          buttons: readonly ContentButton[];
          photo: PhotoKey;
      }
    | {
          block: 'slider-quote';
          title: string;
          quotes: readonly string[];
          button: ContentButton | null;
      }
    | {
          block: 'split-content';
          title: string;
          text: string;
          button: ContentButton | null;
          photo: PhotoKey;
          facts: readonly { word: string; drawing: string; spoken: string }[];
          dishes: readonly DishKey[];
      }
    | {
          block: 'split-icon';
          title: string;
          parts: readonly {
              drawing: string;
              title: string;
              text: string;
              photo: PhotoKey | null;
              button: ContentButton | null;
          }[];
      }
    | {
          block: 'welcome-offer';
          title: string;
          text: string;
          benefits: readonly string[];
      }
);

export type TextPart =
    | { kind: 'introduction' | 'paragraph' | 'title'; text: string }
    | {
          kind: 'folds';
          folds: readonly { question: string; answer: string }[];
      }
    | { kind: 'block'; block: 'consent-switches' | 'cookie-list' };

export type Page = {
    key: string;
    title: string;
    address: string;
    state: ContentState;
    password: string | null;
    photo: PhotoKey | null;
    text: readonly TextPart[];
    blocks: readonly PageBlock[];
    searchTitle: string;
    searchDescription: string;
};

export type Article = {
    key: string;
    title: string;
    address: string;
    summary: string;
    paragraphs: readonly string[];
    photo: PhotoKey;
    topic: string;
    writtenOn: Moment;
    state: ContentState;
};

export type MenuItem = {
    text: string;
    to: ContentLink;
    photo: PhotoKey | null;
    overviewText: string;
    bottomLink: ContentButton | null;
    showsPackages: boolean;
    showsMenuSections: boolean;
    items: readonly { text: string; to: ContentLink }[];
};

const published: ContentState = { kind: 'published' };

const orderButton: ContentButton = {
    text: 'Bestel online',
    look: 'button',
    to: { kind: 'page', page: 'eten-bestellen' },
};

const plainPage = {
    state: published,
    password: null,
    photo: null,
    text: [],
    searchTitle: '',
    searchDescription: '',
} as const satisfies Partial<Page>;

export const pages: readonly Page[] = [
    {
        ...plainPage,
        key: 'home',
        title: 'Home',
        address: '/',
        photo: 'zaak',
        searchTitle: 'De proefkeuken',
        searchDescription: 'Een verzonnen winkel om de site mee te bekijken.',
        blocks: [
            {
                block: 'shop-hero',
                line: 'Alles hier is verzonnen',
                title: 'Welkom in de proefkeuken',
                text: 'Kies wat je lekker vindt en haal het op.',
                dishes: [
                    'pizza-zonnewijzer',
                    'burger-tractor',
                    'salade-vijver',
                ],
                buttons: [
                    orderButton,
                    {
                        text: 'Bekijk het menu',
                        look: 'arrow',
                        to: { kind: 'page', page: 'menu' },
                    },
                ],
                photo: 'zaak',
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
                button: orderButton,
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
                button: {
                    text: 'Lees over ons',
                    look: 'arrow',
                    to: { kind: 'page', page: 'over-ons' },
                },
                photo: 'keuken',
                facts: [
                    { word: 'Warm', drawing: 'Grill', spoken: 'Van de grill' },
                    {
                        word: 'Samen',
                        drawing: 'Gedekte tafel',
                        spoken: 'Om samen te eten',
                    },
                ],
                dishes: ['schaal-kampvuur', 'kumpir-wolkenveld'],
            },
            {
                block: 'counter',
                figures: [
                    {
                        before: '',
                        figure: 4.7,
                        after: '',
                        text: 'op een verzonnen Google',
                    },
                ],
            },
            {
                block: 'split-content',
                title: 'Eten voor een groep',
                text: 'Wij koken, jij haalt het op.',
                button: {
                    text: 'Bekijk catering',
                    look: 'button',
                    to: { kind: 'page', page: 'catering' },
                },
                photo: 'feestschaal-lantaarn',
                facts: [
                    {
                        word: 'Feest',
                        drawing: 'Verjaardag',
                        spoken: 'Voor een feest',
                    },
                    {
                        word: 'Groep',
                        drawing: 'Groep mensen',
                        spoken: 'Voor een groep',
                    },
                ],
                dishes: [],
            },
            {
                block: 'slider-quote',
                title: 'Verzonnen meningen',
                quotes: ['quote-lotte', 'quote-daan', 'quote-iris'],
                button: null,
            },
            {
                block: 'split-icon',
                title: 'Zo bestel je',
                parts: [
                    {
                        drawing: 'Grill',
                        title: '1. Kies je eten',
                        text: 'Alles op het menu is verzonnen.',
                        photo: null,
                        button: null,
                    },
                    {
                        drawing: 'Vlees',
                        title: '2. Kies een tijd',
                        text: 'Dan maken we het vers.',
                        photo: null,
                        button: null,
                    },
                    {
                        drawing: 'Boodschappen',
                        title: '3. Haal het op',
                        text: 'Je tas staat klaar.',
                        photo: null,
                        button: null,
                    },
                ],
            },
            {
                block: 'image-grid',
                title: 'Kies je kant',
                text: 'Drie manieren om te beginnen.',
                photos: [
                    {
                        photo: 'pizza-kompas',
                        button: {
                            text: 'Pizza’s',
                            look: 'arrow',
                            to: { kind: 'category', category: 'pizzas' },
                        },
                    },
                    {
                        photo: 'pakket-duo',
                        button: {
                            text: 'Pakket Tandem',
                            look: 'arrow',
                            to: { kind: 'package', package: 'duo' },
                        },
                    },
                    {
                        photo: 'zaak',
                        button: {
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
                amount: 3,
                button: {
                    text: 'Alle artikelen',
                    look: 'arrow',
                    to: { kind: 'page', page: 'kennisbank' },
                },
            },
        ],
    },
    {
        ...plainPage,
        key: 'eten-bestellen',
        title: 'Eten bestellen',
        address: '/producten/',
        blocks: [
            {
                block: 'hero-header-compact',
                title: 'Kies je eten',
                photo: 'feestschaal-lantaarn',
            },
            {
                block: 'product-overview',
                title: 'Kies je eten',
                text: 'Klik op een gerecht om het te bekijken.',
                showsTitle: true,
                categories: ['pizzas', 'rollen', 'burgers', 'schalen'],
            },
        ],
    },
    {
        ...plainPage,
        key: 'menu',
        title: 'Menu',
        address: '/menu/',
        searchDescription: 'Het hele verzonnen menu met prijzen.',
        blocks: [
            {
                block: 'shop-hero',
                line: '',
                title: 'Menu van de proefkeuken',
                text: 'Verzonnen pizza’s, rollen, burgers en schalen. Bestel online en haal je eten op bij de proefkeuken.',
                dishes: ['pizza-kompas', 'kumpir-duinpad', 'rol-noorderwind'],
                buttons: [],
                photo: 'pizza-kompas',
            },
            {
                block: 'menu-book',
                categories: [
                    {
                        category: 'pizzas',
                        hasChoiceColumn: true,
                        hasExtraChoices: true,
                        dishes: ['pizza-kompas'],
                        isTall: true,
                    },
                    {
                        category: 'rollen',
                        hasChoiceColumn: false,
                        hasExtraChoices: true,
                        dishes: ['rol-noorderwind', 'rol-tuinhek'],
                        isTall: false,
                    },
                    {
                        category: 'dranken',
                        hasChoiceColumn: false,
                        hasExtraChoices: false,
                        dishes: [],
                        isTall: false,
                    },
                    {
                        category: 'aardappels',
                        hasChoiceColumn: false,
                        hasExtraChoices: false,
                        dishes: ['kumpir-duinpad'],
                        isTall: false,
                    },
                ],
                showsIngredients: true,
                showsAllergens: true,
            },
            { block: 'ordering-facts', title: 'Goed om te weten' },
        ],
    },
    {
        ...plainPage,
        key: 'menu-tv',
        title: 'Menu TV',
        address: '/menu-tv/',
        blocks: [{ block: 'menu-board' }],
    },
    {
        ...plainPage,
        key: 'winkel',
        title: 'Winkel',
        address: '/winkel/',
        blocks: [
            {
                block: 'shop-hero',
                line: '',
                title: 'Onze verzonnen winkel',
                text: 'Verse groente, vlees en brood, en je pakketje haal je ook hier op.',
                dishes: [],
                buttons: [
                    {
                        text: 'Plan je route',
                        look: 'button',
                        to: { kind: 'address', address: '#bezoek' },
                    },
                ],
                photo: 'zaak',
            },
            {
                block: 'split-icon',
                title: 'Wat vind je hier?',
                parts: [
                    {
                        drawing: 'Vlees',
                        title: 'Slagerij',
                        text: 'Vers vlees, voor je gesneden zoals jij het wilt hebben.',
                        photo: 'keuken',
                        button: {
                            text: 'Bekijk de winkel',
                            look: 'arrow',
                            to: { kind: 'page', page: 'contact' },
                        },
                    },
                    {
                        drawing: 'Boodschappen',
                        title: 'Groente en fruit',
                        text: 'Elke dag vers uit de kist.',
                        photo: 'linnen-tas',
                        button: null,
                    },
                    {
                        drawing: 'Pakket',
                        title: 'Pakketpunt',
                        text: 'Haal je pakket op of geef er een af.',
                        photo: null,
                        button: null,
                    },
                ],
            },
            {
                block: 'photo-gallery',
                title: 'Kijk rond',
                text: 'Alles is getekend.',
                photos: ['zaak', 'keuken', 'linnen-tas'],
            },
            {
                block: 'counter',
                figures: [
                    {
                        before: '',
                        figure: 29,
                        after: '',
                        text: 'verzonnen gerechten',
                    },
                ],
            },
            {
                block: 'google-map',
                anchor: 'bezoek',
                title: 'Kom langs',
                text: 'We staan op een plein dat niet bestaat.',
                showsTitle: true,
                showsContact: true,
                showsHours: true,
                showsMap: true,
                showsAddress: true,
                showsPhone: true,
                showsEmail: true,
            },
        ],
    },
    {
        ...plainPage,
        key: 'catering',
        title: 'Catering',
        address: '/catering/',
        blocks: [
            {
                block: 'shop-hero',
                line: '',
                title: 'Eten voor een groep',
                text: 'Schalen vol verzonnen eten voor je feest, je werk of je familie. Wij koken, jij haalt het op.',
                dishes: [],
                buttons: [
                    {
                        text: 'Bel ons',
                        look: 'button',
                        to: { kind: 'address', address: 'tel:0200001234' },
                    },
                    {
                        text: 'Catering aanvragen',
                        look: 'button',
                        to: { kind: 'address', address: '#aanvraag' },
                    },
                ],
                photo: 'feestschaal-lantaarn',
            },
            {
                block: 'split-icon',
                title: 'Zo gaat het',
                parts: [
                    {
                        drawing: 'Groep mensen',
                        title: 'Vertel met hoeveel je bent',
                        text: 'Een schatting is genoeg.',
                        photo: null,
                        button: null,
                    },
                    {
                        drawing: 'Verjaardag',
                        title: 'Kies wat je wilt eten',
                        text: 'We denken met je mee.',
                        photo: 'schaal-kampvuur',
                        button: orderButton,
                    },
                ],
            },
            {
                block: 'form',
                anchor: 'aanvraag',
                title: 'Vraag het aan',
                text: 'Je vertelt ons wat je wilt eten. We bellen je terug om alles af te spreken. Vul het formulier in.',
                form: 'catering',
                amounts: {
                    title: 'Hoeveel heb je nodig?',
                    dishes: [
                        {
                            name: 'Schaal Kampvuur',
                            advice: 'Een schaal voor twee mensen',
                            photo: 'schaal-kampvuur',
                        },
                        {
                            name: 'Taart Honingraat',
                            advice: 'Een stuk per persoon',
                            photo: 'taart-honingraat',
                        },
                    ],
                    article: 'artikel-groep',
                },
            },
            {
                block: 'accordion',
                title: 'Vragen over catering',
                text: 'Misschien staat je antwoord hier.',
                from: 'groups',
                groups: ['groepen'],
                questions: [],
                own: [],
                photo: 'schaal-kampvuur',
                button: null,
            },
            {
                block: 'slider-quote',
                title: 'Verzonnen meningen',
                quotes: ['quote-lotte', 'quote-daan', 'quote-iris'],
                button: null,
            },
        ],
    },
    {
        ...plainPage,
        key: 'over-ons',
        title: 'Over ons',
        address: '/over-ons/',
        blocks: [
            {
                block: 'shop-hero',
                line: '',
                title: 'Wie we zijn',
                text: 'Een verzonnen familie met een verzonnen grill, midden in een verzonnen stad.',
                dishes: [],
                buttons: [
                    {
                        text: 'Bekijk het menu',
                        look: 'button',
                        to: { kind: 'address', address: '/menu/' },
                    },
                ],
                photo: 'keuken',
            },
            {
                block: 'split-icon',
                title: 'Dit doen we',
                parts: [
                    {
                        drawing: 'Grill',
                        title: 'Grill',
                        text: 'Vlees van het vuur, elke dag.',
                        photo: null,
                        button: {
                            text: 'Bekijk de winkel',
                            look: 'arrow',
                            to: { kind: 'page', page: 'contact' },
                        },
                    },
                    {
                        drawing: 'Boodschappen',
                        title: 'Winkel',
                        text: 'Alles voor je eigen keuken.',
                        photo: null,
                        button: null,
                    },
                ],
            },
            {
                block: 'photo-gallery',
                title: 'Binnen kijken',
                text: 'Drie getekende foto’s.',
                photos: ['zaak', 'keuken', 'linnen-tas'],
            },
            {
                block: 'slider-quote',
                title: 'Verzonnen meningen',
                quotes: ['quote-lotte', 'quote-daan', 'quote-iris'],
                button: null,
            },
            {
                block: 'accordion',
                title: 'Veelgestelde vragen',
                text: 'Misschien staat je antwoord hier.',
                from: 'groups',
                groups: ['afhalen', 'betalen'],
                questions: [],
                own: [],
                photo: null,
                button: {
                    text: 'Bekijk de winkel',
                    look: 'arrow',
                    to: { kind: 'page', page: 'contact' },
                },
            },
            {
                block: 'google-map',
                anchor: 'bezoek',
                title: 'Kom langs',
                text: 'We staan op een plein dat niet bestaat.',
                showsTitle: true,
                showsContact: true,
                showsHours: true,
                showsMap: true,
                showsAddress: true,
                showsPhone: true,
                showsEmail: true,
            },
        ],
    },
    {
        ...plainPage,
        key: 'contact',
        title: 'Contact',
        address: '/contact/',
        blocks: [
            {
                block: 'shop-hero',
                line: '',
                title: 'Stel je vraag',
                text: 'Bel, app of mail. We antwoorden zo snel als het kan.',
                dishes: [],
                buttons: [
                    {
                        text: 'Even bellen',
                        look: 'button',
                        to: { kind: 'address', address: 'tel:0200001234' },
                    },
                    {
                        text: 'Stuur een bericht',
                        look: 'arrow',
                        to: { kind: 'address', address: '#bericht' },
                    },
                ],
                photo: 'zaak',
            },
            {
                block: 'company-details',
                title: 'Zo bereik je ons',
                text: '',
                button: {
                    text: 'Lees meer over ons',
                    look: 'arrow',
                    to: { kind: 'page', page: 'over-ons' },
                },
            },
            {
                block: 'google-map',
                anchor: 'bezoek',
                title: 'Kom langs',
                text: 'We staan op een plein dat niet bestaat.',
                showsTitle: true,
                showsContact: true,
                showsHours: true,
                showsMap: true,
                showsAddress: true,
                showsPhone: true,
                showsEmail: true,
            },
            {
                block: 'form',
                anchor: 'bericht',
                title: 'Stuur een bericht',
                text: 'We lezen alles.',
                form: 'contact',
                amounts: null,
            },
            {
                block: 'accordion',
                title: 'Veelgestelde vragen',
                text: 'Misschien staat je antwoord hier.',
                from: 'groups',
                groups: ['afhalen', 'betalen'],
                questions: [],
                own: [],
                photo: 'keuken',
                button: null,
            },
        ],
    },
    {
        ...plainPage,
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
                amounts: null,
            },
        ],
    },
    {
        ...plainPage,
        key: 'welkom',
        title: 'Welkom',
        address: '/welkom/',
        blocks: [
            {
                block: 'shop-hero',
                line: '',
                title: 'Welkom bij de proefkeuken',
                text: 'Je eerste online bestelling krijgt korting. Kies je gerechten en haal je eten warm op.',
                dishes: [],
                buttons: [],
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
                button: orderButton,
            },
            {
                block: 'welcome-offer',
                title: 'Je eerste bestelling',
                text: 'Met korting, omdat je er nieuw bent.',
                benefits: [
                    'Geen servicekosten bij de keuken',
                    'Je spaart punten',
                    'Je kiest zelf je afhaaltijd',
                ],
            },
            { block: 'ordering-facts', title: 'Afhalen in het kort' },
        ],
    },
    {
        ...plainPage,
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
        ...plainPage,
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
        ...plainPage,
        key: 'account',
        title: 'Account',
        address: '/account/',
        blocks: [
            {
                block: 'account-dashboard',
                title: 'Je account',
                text: 'Je bestellingen en je gegevens bij elkaar.',
            },
        ],
    },
    {
        ...plainPage,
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
        blocks: [],
    },
    {
        ...plainPage,
        key: 'cookiebeleid',
        title: 'Cookiebeleid',
        address: '/cookiebeleid/',
        searchDescription: 'Welke verzonnen cookies we gebruiken.',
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
            { kind: 'block', block: 'cookie-list' },
            { kind: 'title', text: 'Je keuze' },
            { kind: 'block', block: 'consent-switches' },
        ],
        blocks: [],
    },
    {
        ...plainPage,
        key: 'vragen',
        title: 'Vragen',
        address: '/vragen/',
        searchDescription: 'Antwoorden op verzonnen vragen.',
        blocks: [
            {
                block: 'accordion',
                anchor: 'gekozen',
                title: 'Gekozen vragen',
                text: '',
                from: 'questions',
                groups: [],
                questions: ['vraag-op-tijd', 'vraag-contant'],
                own: [],
                photo: 'thee-ochtendmist',
                button: {
                    text: 'Stel je eigen vraag',
                    look: 'arrow',
                    to: { kind: 'page', page: 'contact' },
                },
            },
            {
                block: 'accordion',
                anchor: 'menu',
                title: 'Vragen uit het menu FAQ',
                text: '',
                from: 'menu',
                groups: [],
                questions: [],
                own: [],
                photo: null,
                button: null,
            },
        ],
    },
    {
        ...plainPage,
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
        ...plainPage,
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
        ...plainPage,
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

export const pageLinks = {
    order: 'eten-bestellen',
    menu: 'menu',
    shop: 'winkel',
    about: 'over-ons',
    contact: 'contact',
    catering: 'catering',
    articles: 'kennisbank',
    privacy: 'privacybeleid',
    cookies: 'cookiebeleid',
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

export const articles: readonly Article[] = [
    {
        key: 'artikel-groep',
        title: 'Hoeveel eten voor een groep?',
        address: 'hoeveel-eten-voor-een-groep',
        summary: 'Reken het rustig uit.',
        paragraphs: [
            'Begin met het aantal mensen dat zeker komt.',
            'Een Schaal Kampvuur is genoeg voor twee. Neem voor na het eten een Taart Honingraat per persoon.',
            'Houd iets over? Zet het gekoeld weg.',
        ],
        photo: 'feestschaal-lantaarn',
        topic: 'samen',
        writtenOn: { daysFromNow: -30, time: '10:00' },
        state: published,
    },
    {
        key: 'artikel-warm',
        title: 'Zo blijft je eten warm',
        address: 'zo-blijft-je-eten-warm',
        summary: 'Drie dingen die helpen.',
        paragraphs: [
            'Neem een tas mee die goed dicht kan.',
            'Zet koude dranken apart.',
            'Een Rol Noorderwind blijft in zijn papier het langst warm.',
        ],
        photo: 'rol-noorderwind',
        topic: 'koken',
        writtenOn: { daysFromNow: -18, time: '10:00' },
        state: published,
    },
    {
        key: 'artikel-aardappel',
        title: 'Een aardappel vullen',
        address: 'een-aardappel-vullen',
        summary: 'Van boter tot rode kool.',
        paragraphs: [
            'Maak de aardappel eerst los met een vork.',
            'Doe daarna de kaas erbij, dan smelt die vanzelf.',
        ],
        photo: 'kumpir-wolkenveld',
        topic: 'koken',
        writtenOn: { daysFromNow: -7, time: '10:00' },
        state: published,
    },
    {
        key: 'artikel-concept',
        title: 'Nog zonder einde',
        address: 'nog-zonder-einde',
        summary: '',
        paragraphs: ['Hier komt nog iets.'],
        photo: 'keuken',
        topic: 'koken',
        writtenOn: { daysFromNow: 0, time: '10:00' },
        state: { kind: 'draft' },
    },
    {
        key: 'artikel-gepland',
        title: 'Salade voor morgen',
        address: 'salade-voor-morgen',
        summary: 'Vandaag snijden, morgen eten.',
        paragraphs: ['Bewaar de dressing apart.'],
        photo: 'salade-vijver',
        topic: 'koken',
        writtenOn: { daysFromNow: 4, time: '10:00' },
        state: {
            kind: 'planned',
            publishAt: { daysFromNow: 4, time: '10:00' },
        },
    },
];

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
    key: string;
    name: string;
    role: string;
    text: string;
    photo: PhotoKey | null;
}[] = [
    {
        key: 'quote-lotte',
        name: 'Lotte',
        role: 'Verzonnen buurvrouw',
        text: 'Mijn aardappel had precies genoeg kaas.',
        photo: 'kumpir-wolkenveld',
    },
    {
        key: 'quote-daan',
        name: 'Daan',
        role: 'Verzonnen fietser',
        text: 'Snel klaar en nog warm toen ik thuis was.',
        photo: null,
    },
    {
        key: 'quote-iris',
        name: 'Iris',
        role: 'Verzonnen fijnproever',
        text: 'De taart was op voordat ik een foto kon maken.',
        photo: 'taart-honingraat',
    },
];

export const partnerLogos: readonly {
    key: string;
    name: string;
    picture: PhotoKey;
    address: string;
}[] = [
    {
        key: 'molen',
        name: 'De Molen',
        picture: 'logo-molen',
        address: 'https://molen.example.test',
    },
    {
        key: 'boot',
        name: 'De Boot',
        picture: 'logo-boot',
        address: 'https://boot.example.test',
    },
];

const plainItem = {
    photo: null,
    overviewText: '',
    bottomLink: null,
    showsPackages: false,
    showsMenuSections: false,
    items: [],
} as const satisfies Partial<MenuItem>;

export const menus: readonly {
    place: 'main' | 'footer' | 'legal';
    items: readonly MenuItem[];
}[] = [
    {
        place: 'main',
        items: [
            {
                ...plainItem,
                text: 'Eten bestellen',
                to: { kind: 'page', page: 'eten-bestellen' },
                photo: 'pizza-zonnewijzer',
                overviewText: 'Bekijk alles',
                bottomLink: orderButton,
                showsMenuSections: true,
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
            },
            {
                ...plainItem,
                text: 'Pakketten',
                to: { kind: 'address', address: '/pakketten/' },
                photo: 'pakket-duo',
                overviewText: 'Alle pakketten',
                showsPackages: true,
                items: [
                    {
                        text: 'Pakket Keukentafel',
                        to: { kind: 'package', package: 'gezin' },
                    },
                ],
            },
            {
                ...plainItem,
                text: 'Catering',
                to: { kind: 'page', page: 'catering' },
            },
            {
                ...plainItem,
                text: 'Kennisbank',
                to: { kind: 'page', page: 'kennisbank' },
                items: [
                    {
                        text: 'Eten voor een groep',
                        to: { kind: 'article', article: 'artikel-groep' },
                    },
                ],
            },
        ],
    },
    {
        place: 'footer',
        items: [
            {
                ...plainItem,
                text: 'Winkel',
                to: { kind: 'page', page: 'winkel' },
            },
            {
                ...plainItem,
                text: 'Over ons',
                to: { kind: 'page', page: 'over-ons' },
            },
            {
                ...plainItem,
                text: 'Contact',
                to: { kind: 'page', page: 'contact' },
            },
        ],
    },
    {
        place: 'legal',
        items: [
            {
                ...plainItem,
                text: 'Privacybeleid',
                to: { kind: 'page', page: 'privacybeleid' },
            },
            {
                ...plainItem,
                text: 'Cookiebeleid',
                to: { kind: 'page', page: 'cookiebeleid' },
            },
        ],
    },
];

export const siteTexts: {
    site: { icon: PhotoKey; socialPhoto: PhotoKey };
    footer: {
        newsletterTitle: string;
        newsletterText: string;
        showsNewsletterForm: boolean;
        showsLogo: boolean;
        showsPartnerLogos: boolean;
        showsSocials: boolean;
        partnerLogos: readonly string[];
    };
    errorPages: { notFoundTitle: string; notFoundText: string };
    packagesPage: {
        title: string;
        text: string;
        searchDescription: string;
        photoOfPackage: PackageKey;
    };
} = {
    site: { icon: 'logo-proefkeuken', socialPhoto: 'zaak' },
    footer: {
        newsletterTitle: 'Post uit de proefkeuken',
        newsletterText: 'Af en toe een verzonnen nieuwtje.',
        showsNewsletterForm: true,
        showsLogo: true,
        showsPartnerLogos: true,
        showsSocials: true,
        partnerLogos: ['molen', 'boot'],
    },
    errorPages: {
        notFoundTitle: 'Deze pagina is op',
        notFoundText: 'Kijk of je iets anders lekker vindt.',
    },
    packagesPage: {
        title: 'Pakketten van de proefkeuken',
        text: 'Handig bij elkaar gezet.',
        searchDescription: 'Bekijk de verzonnen pakketten.',
        photoOfPackage: 'gezin',
    },
};

export const redirects: readonly {
    from: string;
    to: ContentLink | { kind: 'gone' };
    kind: 'permanent' | 'temporary';
    isOn: boolean;
}[] = [
    {
        from: '/oude-winkel/',
        to: { kind: 'page', page: 'winkel' },
        kind: 'permanent',
        isOn: true,
    },
    {
        from: '/oude-pizzas/',
        to: { kind: 'category', category: 'pizzas' },
        kind: 'permanent',
        isOn: true,
    },
    {
        from: '/actie/',
        to: { kind: 'address', address: '/welkom/' },
        kind: 'temporary',
        isOn: false,
    },
    {
        from: '/voorbije-actie/',
        to: { kind: 'gone' },
        kind: 'permanent',
        isOn: true,
    },
];

export const unknownAddresses: readonly {
    address: string;
    times: number;
    firstSeen: Moment;
    lastSeen: Moment;
}[] = [
    {
        address: '/bestaat-niet/',
        times: 7,
        firstSeen: { daysFromNow: -14, time: '09:00' },
        lastSeen: { daysFromNow: -1, time: '21:10' },
    },
    {
        address: '/lang-geleden/',
        times: 1,
        firstSeen: { daysFromNow: -120, time: '09:00' },
        lastSeen: { daysFromNow: -120, time: '09:00' },
    },
];
