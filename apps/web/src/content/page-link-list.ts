export const PageLink = {
    Order: 'order',
    Menu: 'menu',
    Shop: 'shop',
    About: 'about',
    Contact: 'contact',
    Catering: 'catering',
    Articles: 'articles',
    Privacy: 'privacy',
    Cookies: 'cookies',
    Welcome: 'welcome',
} as const;

export type PageLink = (typeof PageLink)[keyof typeof PageLink];

export const PAGE_LINKS: Readonly<
    Record<
        PageLink,
        {
            readonly help: string;
            readonly label: string;
            readonly usualAddress: string;
        }
    >
> = {
    [PageLink.Order]: {
        help: 'Alle knoppen "Bestel online" gaan naar deze pagina.',
        label: 'Bestelpagina',
        usualAddress: 'producten',
    },
    [PageLink.Menu]: {
        help: 'De knoppen en links naar het menu gaan naar deze pagina.',
        label: 'Menupagina',
        usualAddress: 'menu',
    },
    [PageLink.Shop]: {
        help: 'Deze pagina krijgt het ontwerp van Winkel. Je mag de pagina een ander adres geven.',
        label: 'Winkelpagina',
        usualAddress: 'winkel',
    },
    [PageLink.About]: {
        help: 'Deze pagina krijgt het ontwerp van Over ons. Je mag de pagina een ander adres geven.',
        label: 'Pagina Over ons',
        usualAddress: 'over-ons',
    },
    [PageLink.Contact]: {
        help: 'Deze pagina krijgt het ontwerp van Contact. De knoppen Contact in de menubalk, bij het afrekenen en op meldingen gaan hierheen.',
        label: 'Contactpagina',
        usualAddress: 'contact',
    },
    [PageLink.Catering]: {
        help: 'Deze pagina krijgt het ontwerp van Catering, met het aanvraagformulier.',
        label: 'Cateringpagina',
        usualAddress: 'catering',
    },
    [PageLink.Articles]: {
        help: 'De pagina met alle artikelen. Artikelen tonen deze pagina in hun kruimelpad.',
        label: 'Kennisbank',
        usualAddress: 'kennisbank',
    },
    [PageLink.Privacy]: {
        help: 'Deze pagina krijgt het ontwerp met de inhoudslijst. Formulieren en het afrekenen linken ernaar.',
        label: 'Privacybeleid',
        usualAddress: 'privacybeleid',
    },
    [PageLink.Cookies]: {
        help: 'Deze pagina krijgt het ontwerp met de inhoudslijst, en de cookiemelding linkt ernaar.',
        label: 'Cookiebeleid',
        usualAddress: 'cookiebeleid',
    },
    [PageLink.Welcome]: {
        help: 'De pagina waar de QR-codes op de tasjes en kaartjes naartoe linken.',
        label: 'Welkomstpagina',
        usualAddress: 'welkom',
    },
};
