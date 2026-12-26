import { PageLink } from './page-link-list';

export const EditedPage = {
    ...PageLink,
    Home: 'home',
    HomeShopPart: 'home_shop_part',
} as const;

export type EditedPage = (typeof EditedPage)[keyof typeof EditedPage];

export const ANCHOR = 'anchor';

type PerPage<Value> = Partial<Readonly<Record<EditedPage, Value>>>;

export interface BlockRules {
    readonly hidden?: PerPage<readonly string[]>;
    readonly notes?: PerPage<Readonly<Record<string, string>>>;
    readonly onlyOn?: Readonly<Record<string, readonly EditedPage[]>>;
}

const {
    About,
    Articles,
    Catering,
    Contact,
    Home,
    HomeShopPart,
    Menu,
    Order,
    Shop,
    Welcome,
} = EditedPage;

const PHOTO_IN_SEARCH =
    'Staat niet op de pagina zelf. Het is het plaatje van deze pagina in de zoekfunctie van de site.';

const HOME_SPLIT_NOTES = {
    button: 'De knop van het deel over catering. Laat de link naar de cateringpagina gaan: daaraan herkent de homepage dit deel.',
    photo: 'De grote foto van dit deel van de homepage. Leeg: geen foto, dan gebruikt de tekst de hele breedte.',
    text: 'Gewone tekst op de homepage, zonder opmaak. Bij catering: de tekst onder de kop. Bij onze winkel: deze tekst komt na de zin met het adres, die de site zelf maakt. Leeg: er staat geen tekst.',
    title: 'De kop van het deel over catering op de homepage.',
} as const;

const RULES: Readonly<Record<string, BlockRules>> = {
    'accordion': {
        hidden: {
            [About]: ['button.look', ANCHOR],
            [Catering]: ['button.look', ANCHOR],
            [Contact]: ['button.look', ANCHOR],
        },
        onlyOn: { photo: [Contact, Catering] },
    },
    'company-details': {
        hidden: { [Contact]: ['text', 'button.look', ANCHOR] },
    },
    'counter': {
        hidden: { [Home]: ['items.prefix', 'items.suffix', ANCHOR] },
        notes: {
            [Home]: {
                items: 'Alleen het cijfer waarbij Google in de tekst staat komt op de homepage, met de sterren boven de beoordelingen.',
            },
        },
    },
    'form': {
        notes: {
            [Catering]: {
                text: 'Schrijf drie zinnen. De eerste twee staan als stappen onder het formulier, de derde staat onder de kop. Bij meer of minder zinnen staat alles onder de kop.',
            },
        },
        onlyOn: {
            amountsArticle: [Catering],
            amountsTitle: [Catering],
            portions: [Catering],
        },
    },
    'google-map': {
        hidden: {
            [Contact]: [
                'showContact',
                'showAddress',
                'showPhone',
                'showEmail',
            ],
        },
    },
    'hero-header-compact': { hidden: { [Order]: [ANCHOR] } },
    'image-grid': {
        hidden: { [Home]: [ANCHOR] },
        notes: {
            [Home]: {
                title: 'Dit hele blok staat niet op de homepage. Alleen de zoekfunctie van de site leest deze titel, de tekst en de namen van de links.',
            },
        },
    },
    'knowledge-base': { hidden: { [Articles]: [ANCHOR] } },
    'latest-articles': {
        hidden: { [Home]: ['text', 'button', 'count', ANCHOR] },
    },
    'ordering-facts': { hidden: { [Welcome]: [ANCHOR] } },
    'photo-gallery': { hidden: { [About]: [ANCHOR], [Shop]: [ANCHOR] } },
    'product-overview': { hidden: { [Order]: [ANCHOR] } },
    'product-selection': {
        hidden: {
            [Home]: ['title', 'text', 'button', ANCHOR],
            [Welcome]: ['button.look', ANCHOR],
        },
        notes: {
            [Home]: {
                dishes: 'De groep Favorieten, bovenaan de homepage. Sleep de gerechten in de gewenste volgorde. Alleen zichtbare gerechten die op voorraad zijn staan erin.',
            },
        },
    },
    'shop-hero': {
        hidden: {
            [About]: ['eyebrow', ANCHOR],
            [Articles]: ['eyebrow', 'buttons.button.look', ANCHOR],
            [Catering]: ['eyebrow', 'buttons.button.look', ANCHOR],
            [Contact]: ['eyebrow', 'buttons.button.look', ANCHOR],
            [Home]: ['eyebrow', 'text', 'buttons', ANCHOR],
            [Menu]: ['eyebrow', 'buttons', ANCHOR],
            [Shop]: ['eyebrow', ANCHOR],
            [Welcome]: ['eyebrow', 'buttons', ANCHOR],
        },
        notes: {
            [Articles]: {
                buttons: 'Staan als link onder de artikelen.',
                photo: PHOTO_IN_SEARCH,
            },
            [Catering]: {
                buttons:
                    'De knop met de link #aanvragen is de knop van het kleine formulier bovenaan. De andere knop staat onder de tekst.',
                photo: PHOTO_IN_SEARCH,
            },
            [Contact]: {
                buttons:
                    'De tekst van de belknop staat op het vak met het telefoonnummer. De andere knop staat onder de vakken.',
                photo: PHOTO_IN_SEARCH,
            },
            [Home]: {
                photo: PHOTO_IN_SEARCH,
                title: 'Niet zichtbaar op de homepage. Google en schermlezers lezen deze kop wel.',
            },
            [Menu]: { photo: PHOTO_IN_SEARCH },
            [Welcome]: {
                photo: 'Staat lager op de pagina, naast de praktische informatie.',
            },
        },
        onlyOn: { dishes: [Menu] },
    },
    'slider-quote': {
        hidden: {
            [About]: ['button.look', ANCHOR],
            [Catering]: ['button.look', ANCHOR],
            [Home]: ['title', 'button', ANCHOR],
        },
    },
    'split-content': {
        hidden: {
            [Home]: ['button.look', ANCHOR],
            [HomeShopPart]: ['title', 'button', ANCHOR],
            [Menu]: ['photo', 'button.look', ANCHOR],
        },
        notes: {
            [Home]: HOME_SPLIT_NOTES,
            [HomeShopPart]: HOME_SPLIT_NOTES,
        },
        onlyOn: { dishes: [Menu], facts: [Home, HomeShopPart] },
    },
    'split-icon': {
        hidden: {
            [About]: ['parts.button.look', ANCHOR],
            [Catering]: ['parts.button.look', ANCHOR],
            [Home]: ['parts.drawing', 'parts.button', ANCHOR],
            [Menu]: ['parts.button.look', ANCHOR],
            [Order]: ['parts.button.look', ANCHOR],
            [Shop]: ['parts.button.look', ANCHOR],
        },
        onlyOn: { 'parts.photo': [Shop] },
    },
    'welcome-offer': { hidden: { [Welcome]: [ANCHOR] } },
};

export function rulesOf(block: string): BlockRules {
    return RULES[block] ?? {};
}
