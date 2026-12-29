import { STORE_NAME } from '@minomarkt/shared/shop-name';

export const PageLink = {
    Order: 'order',
    Menu: 'menu',
    Shop: 'shop',
    Butcher: 'butcher',
    Bread: 'bread',
    Parcels: 'parcels',
    About: 'about',
    Contact: 'contact',
    Catering: 'catering',
    Articles: 'articles',
    Privacy: 'privacy',
    Cookies: 'cookies',
    Welcome: 'welcome',
} as const;

export type PageLink = (typeof PageLink)[keyof typeof PageLink];

export const STORE_PAGES = [
    PageLink.Shop,
    PageLink.Butcher,
    PageLink.Bread,
    PageLink.Parcels,
] as const;

export const PAGE_LINKS: Readonly<
    Record<
        PageLink,
        {
            readonly help: string;
            readonly label: string;
        }
    >
> = {
    [PageLink.Order]: {
        help: 'Alle knoppen "Bestel online" gaan naar deze pagina.',
        label: 'Bestelpagina',
    },
    [PageLink.Menu]: {
        help: 'De knoppen en links naar het menu gaan naar deze pagina.',
        label: 'Menupagina',
    },
    [PageLink.Shop]: {
        help: 'Deze pagina krijgt het ontwerp van Winkel. Je mag de pagina een ander adres geven.',
        label: 'Winkelpagina',
    },
    [PageLink.Butcher]: {
        help: `Google leest op deze pagina de openingstijden van ${STORE_NAME}, en de route gaat naar de winkel.`,
        label: 'Pagina van de slager',
    },
    [PageLink.Bread]: {
        help: `Google leest op deze pagina de openingstijden van ${STORE_NAME}, en de route gaat naar de winkel.`,
        label: 'Pagina over brood',
    },
    [PageLink.Parcels]: {
        help: `Google leest op deze pagina de openingstijden van ${STORE_NAME}, en de route gaat naar de winkel.`,
        label: 'Pagina van het pakketpunt',
    },
    [PageLink.About]: {
        help: 'Deze pagina krijgt het ontwerp van Over ons. Je mag de pagina een ander adres geven.',
        label: 'Pagina Over ons',
    },
    [PageLink.Contact]: {
        help: 'De knoppen Contact in de menubalk, bij het afrekenen en op meldingen gaan hierheen.',
        label: 'Contactpagina',
    },
    [PageLink.Catering]: {
        help: 'De links onder artikelen over catering gaan naar deze pagina.',
        label: 'Cateringpagina',
    },
    [PageLink.Articles]: {
        help: 'De pagina met alle artikelen. Artikelen tonen deze pagina in hun kruimelpad.',
        label: 'Kennisbank',
    },
    [PageLink.Privacy]: {
        help: 'Deze pagina krijgt het ontwerp met de inhoudslijst. Formulieren en het afrekenen linken ernaar.',
        label: 'Privacybeleid',
    },
    [PageLink.Cookies]: {
        help: 'Deze pagina krijgt het ontwerp met de inhoudslijst, en de cookiemelding linkt ernaar.',
        label: 'Cookiebeleid',
    },
    [PageLink.Welcome]: {
        help: 'De pagina waar de QR-codes op de tasjes en kaartjes naartoe linken.',
        label: 'Welkomstpagina',
    },
};
