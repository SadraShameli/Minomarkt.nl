import { SHOP_NAME } from '@minomarkt/shared/shop-name';
import { ConsentKind } from '@minomarkt/shared/values/people';

import type { CartDays } from '@minomarkt/shared/cart-days';
import { cartPeriod } from '~/lib/cart-period';

import type { AskedKind } from './choice';

import { CHOICE_COOKIE, MAP_COOKIE, OLD_CHOICE_COOKIE } from './choice';

export const ServiceStart = {
    Always: 'always',
    UntilRefused: 'until_refused',
    AfterYes: 'after_yes',
} as const;
export type ServiceStart = (typeof ServiceStart)[keyof typeof ServiceStart];

export const StorePlace = {
    Cookie: 'cookie',
    Tab: 'tab',
    Browser: 'browser',
} as const;
export type StorePlace = (typeof StorePlace)[keyof typeof StorePlace];

type Period = ((days: CartDays) => string) | string;

export type StoredValue = {
    readonly name: string;
    readonly place: StorePlace;
    readonly purpose: string;
    readonly period: Period;
};

export type ConsentService = {
    readonly name: string;
    readonly kind: ConsentKind;
    readonly start: ServiceStart;
    readonly use: string;
    readonly sharing: string;
    readonly stored: readonly StoredValue[];
};

const NOT_SHARED = 'Deze gegevens worden niet gedeeld met derden.';
const UNTIL_BROWSER_CLOSES = 'Tot je de browser sluit';
const UNTIL_CLEARED = 'Tot je ze wist';
const ANY_ENDING = '*';

function sharedWith(company: string): string {
    return `Deze gegevens gaan naar ${company}.`;
}

function cookie(name: string, purpose: string, period: Period): StoredValue {
    return { name, place: StorePlace.Cookie, purpose, period };
}

function inTab(name: string, purpose: string, period: string): StoredValue {
    return { name, place: StorePlace.Tab, purpose, period };
}

function inBrowser(name: string, purpose: string, period: string): StoredValue {
    return { name, place: StorePlace.Browser, purpose, period };
}

function ofMenuBoard(name: string): StoredValue {
    return inBrowser(
        name,
        'Onthoudt je keuzes op de pagina Menu TV',
        UNTIL_CLEARED,
    );
}

export const SERVICES: readonly ConsentService[] = [
    {
        name: SHOP_NAME,
        kind: ConsentKind.Functional,
        start: ServiceStart.Always,
        use: 'Winkelmandje, bestellen, inloggen in je account en je keuze voor cookies.',
        sharing: NOT_SHARED,
        stored: [
            cookie('__Host-mino_cart', 'Bewaart je winkelmandje', cartPeriod),
            cookie(
                'mino_cart_count',
                'Toont hoeveel er in je winkelmandje ligt',
                cartPeriod,
            ),
            cookie(
                '__Host-mino_welcome',
                'Onthoudt dat je op de welkomstpagina was, zodat je de welkomstkorting krijgt',
                cartPeriod,
            ),
            cookie(
                '__Host-mino_told_coupons',
                'Onthoudt welke vervallen kortingscode je na het inloggen al hebt gelezen',
                '30 minuten',
            ),
            cookie(
                '__Host-mino_customer',
                'Houdt je ingelogd',
                '14 dagen met "Ingelogd blijven", anders tot je de browser sluit, hooguit 2 dagen',
            ),
            cookie(
                'mino_signed_in',
                'Onthoudt dat je bent ingelogd, zonder gegevens over jou',
                'Even lang als je ingelogd blijft',
            ),
            cookie(
                '__Host-mino_account_link',
                'Bewaart de link uit je e-mail tot je op de knop klikt',
                'Tot je de link gebruikt, hooguit 1 uur',
            ),
            cookie(
                'mino_messages',
                'Brengt een bericht naar de volgende pagina, zoals wat er na het inloggen in je winkelmandje veranderde',
                'Tot je het hebt gezien, hooguit 10 minuten',
            ),
            cookie(
                'mino_page_*',
                'Onthoudt dat je het wachtwoord van een beveiligde pagina hebt ingevuld',
                '10 dagen',
            ),
            cookie(CHOICE_COOKIE, 'Onthoudt je keuze voor cookies', '1 jaar'),
            cookie(
                OLD_CHOICE_COOKIE,
                'Onthoudt je keuze voor de vorige winkel',
                '1 jaar',
            ),
            cookie(
                '__Host-mino_order_pass',
                'Laat de eigenaar één testbestelling plaatsen terwijl bestellen uit staat. Bezoekers krijgen deze cookie niet',
                '60 minuten, of tot de bestelling er is',
            ),
            inTab(
                'mino-checkout-draft',
                'Bewaart wat je bij het afrekenen invult',
                'Tot je bestelt of het tabblad sluit',
            ),
            inTab(
                'mino-order-again',
                'Bewaart wat er bij opnieuw bestellen in je winkelmandje kwam',
                'Tot je winkelmandje het toont, of tot je het tabblad sluit',
            ),
            inTab(
                'mino-order-again-*',
                'Zorgt dat een link om opnieuw te bestellen maar één keer bestelt',
                'Tot de gerechten in je winkelmandje liggen, of tot je het tabblad sluit',
            ),
            inTab(
                'mino-form-draft',
                'Bewaart wat je in een formulier van je account invult',
                '1 uur, of tot je het tabblad sluit',
            ),
            ofMenuBoard('mino-tv-theme-choice'),
            ofMenuBoard('mino-tv-print'),
            ofMenuBoard('mino-tv-last-download'),
        ],
    },
    {
        name: 'Inloggen met Google',
        kind: ConsentKind.Functional,
        start: ServiceStart.Always,
        use: "Knop om met je Google-account in te loggen, op de pagina's Account en Afrekenen.",
        sharing: sharedWith('Google'),
        stored: [
            cookie(
                '__Host-mino_google_state',
                'Zorgt dat alleen jij de aanmelding bij Google afmaakt',
                '20 minuten',
            ),
        ],
    },
    {
        name: 'Mollie',
        kind: ConsentKind.Functional,
        start: ServiceStart.Always,
        use: 'Betalen met iDEAL of kaart. De velden voor je kaart komen van Mollie en laden pas als je kaart kiest. Mollie krijgt dan je IP-adres.',
        sharing: sharedWith('Mollie'),
        stored: [],
    },
    {
        name: 'Zoeken met Algolia',
        kind: ConsentKind.Functional,
        start: ServiceStart.Always,
        use: 'Zoekt gerechten en pagina’s als jij een zoekwoord typt. Algolia krijgt dan je zoekwoorden en je IP-adres.',
        sharing: sharedWith('Algolia'),
        stored: [],
    },
    {
        name: 'Google Tag Manager',
        kind: ConsentKind.Statistics,
        start: ServiceStart.UntilRefused,
        use: 'Start Google Analytics en Clarity en geeft je keuze voor cookies door aan Google. Laadt vanaf je eerste bezoek, tot je statistieken en marketing weigert. Google krijgt dan je IP-adres en gegevens van je browser.',
        sharing: sharedWith('Google'),
        stored: [],
    },
    {
        name: 'Google Analytics',
        kind: ConsentKind.Statistics,
        start: ServiceStart.UntilRefused,
        use: 'Telt bezoekers en bestellingen. Loopt tot je weigert.',
        sharing: sharedWith('Google'),
        stored: [
            cookie('_ga', 'Herkent een terugkerende bezoeker', '2 jaar'),
            cookie('_ga_*', 'Herkent een terugkerende bezoeker', '2 jaar'),
            cookie(
                'mino_analytics_flash',
                'Telt inloggen, een nieuw account, een beoordeling of opnieuw bestellen na een nieuwe pagina',
                '2 minuten',
            ),
        ],
    },
    {
        name: 'Herkomst van bestellingen',
        kind: ConsentKind.Statistics,
        start: ServiceStart.UntilRefused,
        use: 'Bewaart bij een bestelling via welke site je kwam. Loopt tot je weigert.',
        sharing: NOT_SHARED,
        stored: [
            cookie(
                'mino_origin',
                'Onthoudt via welke site je kwam',
                UNTIL_BROWSER_CLOSES,
            ),
        ],
    },
    {
        name: 'Clarity',
        kind: ConsentKind.Statistics,
        start: ServiceStart.AfterYes,
        use: 'Laat zien hoe bezoekers een pagina gebruiken. Start pas na je toestemming.',
        sharing: sharedWith('Microsoft'),
        stored: [
            cookie('_clck', 'Herkent een terugkerende bezoeker', '1 jaar'),
            cookie('_clsk', 'Voegt pagina’s van een bezoek samen', '1 dag'),
        ],
    },
    {
        name: 'Algolia-metingen',
        kind: ConsentKind.Statistics,
        start: ServiceStart.AfterYes,
        use: 'Meet welke zoekresultaten worden gekozen en welke gerechten daarna worden besteld. Start pas na je toestemming.',
        sharing: sharedWith('Algolia'),
        stored: [
            cookie('_ALGOLIA', 'Herkent een bezoeker die zoekt', '6 maanden'),
            cookie(
                'mino_algolia_attribution',
                'Onthoudt welk zoekresultaat je koos',
                '14 dagen',
            ),
            inBrowser(
                'AlgoliaObjectQueryCache',
                'Onthoudt bij welk zoekwoord je een zoekresultaat koos',
                'Tot je statistieken weigert of het zelf wist',
            ),
        ],
    },
    {
        name: 'Sentry-opnamen',
        kind: ConsentKind.Statistics,
        start: ServiceStart.AfterYes,
        use: 'Neemt soms op hoe een pagina werkt, zodat we fouten vinden. Alle tekst en alles wat je invult, is verborgen. Start pas na je toestemming. Foutmeldingen en metingen van de snelheid kunnen ook zonder toestemming naar Sentry gaan. Wat daarin staat, lees je in ons privacybeleid.',
        sharing: sharedWith('Sentry'),
        stored: [
            inTab(
                'sentryReplaySession',
                'Houdt de opname van een bezoek bij elkaar',
                'Tot je het tabblad sluit',
            ),
        ],
    },
    {
        name: 'Google-advertenties',
        kind: ConsentKind.Marketing,
        start: ServiceStart.AfterYes,
        use: 'Google mag gegevens over je bezoek en je bestelling gebruiken om een profiel te maken, advertenties op andere sites op jou af te stemmen en te meten of ze werken. Op onze site staan geen advertenties. Start pas na je toestemming.',
        sharing: sharedWith('Google'),
        stored: [],
    },
    {
        name: 'Google Maps',
        kind: ConsentKind.Marketing,
        start: ServiceStart.AfterYes,
        use: 'Toont de kaart met onze winkel. Laadt pas na je toestemming, of als je op Kaart tonen klikt. Google krijgt dan je IP-adres.',
        sharing: sharedWith('Google'),
        stored: [
            cookie(MAP_COOKIE, 'Onthoudt dat je de kaart wilt zien', '1 jaar'),
        ],
    },
    {
        name: 'Google klantbeoordelingen',
        kind: ConsentKind.Marketing,
        start: ServiceStart.AfterYes,
        use: 'Vraagt na een bestelling of Google je om een beoordeling mag mailen. Start pas na je toestemming.',
        sharing: sharedWith('Google'),
        stored: [],
    },
    {
        name: 'Alleen voor medewerkers',
        kind: ConsentKind.Functional,
        start: ServiceStart.Always,
        use: 'Inloggen en werken in het beheer. Bezoekers krijgen deze cookies niet.',
        sharing: NOT_SHARED,
        stored: [
            cookie('__Host-staff', 'Houdt een medewerker ingelogd', '10 uur'),
            cookie('__Host-medusa', 'Houdt een medewerker ingelogd', '10 uur'),
            cookie(
                '__Host-staff_state',
                'Verbindt het inloggen met deze browser',
                '10 minuten',
            ),
            cookie(
                '__Host-mino_preview',
                'Toont een gerecht voordat het online staat',
                '1 uur',
            ),
            cookie(
                '__prerender_bypass',
                'Toont een pagina voordat die online staat',
                UNTIL_BROWSER_CLOSES,
            ),
            cookie(
                'payload-*',
                'Onthoudt taal en kleuren van het beheer',
                '1 jaar',
            ),
            inBrowser('lng', 'Onthoudt de taal van het beheer', UNTIL_CLEARED),
            inBrowser(
                'medusa_admin_theme',
                'Onthoudt licht of donker in het beheer',
                UNTIL_CLEARED,
            ),
            inBrowser(
                'notificationsLastReadAt',
                'Onthoudt welke meldingen in het beheer gelezen zijn',
                UNTIL_CLEARED,
            ),
            inTab(
                'medusa_preload_error_reloaded_at',
                'Voorkomt dat het beheer steeds opnieuw laadt',
                'Tot je het tabblad sluit',
            ),
        ],
    },
];

function storedBy(kind: AskedKind, place: StorePlace): string[] {
    return SERVICES.filter((service) => service.kind === kind)
        .flatMap(({ stored }) => stored)
        .filter((value) => value.place === place)
        .map(({ name }) => name);
}

export function cookiesToClear(kind: AskedKind): (string | RegExp)[] {
    return storedBy(kind, StorePlace.Cookie).map((name) =>
        name.endsWith(ANY_ENDING)
            ? new RegExp(`^${name.slice(0, -1)}`)
            : name,
    );
}

export function tabValuesToClear(kind: AskedKind): string[] {
    return storedBy(kind, StorePlace.Tab);
}

export function browserValuesToClear(kind: AskedKind): string[] {
    return storedBy(kind, StorePlace.Browser);
}

export function startedAfterYes(kind: AskedKind): string[] {
    return SERVICES.filter(
        (service) =>
            service.kind === kind && service.start === ServiceStart.AfterYes,
    ).map(({ name }) => name);
}
