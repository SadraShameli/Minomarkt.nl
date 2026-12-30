import { DEFAULT_LOCALE, type Locale, LOCALES } from './values/locale.ts';

type Words = Readonly<Record<Locale, string>>;

const ANY_PART = '*';
const TOP = '';

export function words(
    nl: string,
    en: string,
    de: string,
    tr: string,
    pl: string,
): Words {
    return { nl, en, de, tr, ar: en, fa: en, pl, uk: en };
}

export const ADDRESS_WORDS: Readonly<Record<string, readonly Words[]>> = {
    [TOP]: [
        words('aanbiedingen', 'offers', 'aktionen', 'kampanyalar', 'promocje'),
        words('account', 'account', 'konto', 'hesap', 'konto'),
        words(
            'afmelden',
            'unsubscribe',
            'abmelden',
            'abonelikten-cik',
            'wypisz-sie',
        ),
        words('afrekenen', 'checkout', 'kasse', 'odeme', 'kasa'),
        words('allergeen', 'allergen', 'allergen', 'alerjen', 'alergen'),
        words('winkelmandje', 'cart', 'warenkorb', 'sepet', 'koszyk'),
        words('contact', 'contact', 'kontakt', 'iletisim', 'kontakt'),
        words(
            'cookiebeleid',
            'cookie-policy',
            'cookie-richtlinie',
            'cerez-politikasi',
            'polityka-cookies',
        ),
        words('dieet', 'diet', 'ernaehrung', 'beslenme', 'dieta'),
        words('ingredient', 'ingredient', 'zutat', 'malzeme', 'skladnik'),
        words('kennisbank', 'food-guide', 'ratgeber', 'rehber', 'poradnik'),
        words('menu', 'menu', 'speisekarte', 'menu', 'menu'),
        words(
            'mijn-gegevens',
            'my-data',
            'meine-daten',
            'verilerim',
            'moje-dane',
        ),
        words(
            'nieuwsbrief',
            'newsletter',
            'newsletter',
            'bulten',
            'newsletter',
        ),
        words('over-ons', 'about-us', 'ueber-uns', 'hakkimizda', 'o-nas'),
        words('pakketten', 'deals', 'angebote', 'firsat-menuleri', 'zestawy'),
        words(
            'privacybeleid',
            'privacy-policy',
            'datenschutz',
            'gizlilik-politikasi',
            'polityka-prywatnosci',
        ),
        words('gerecht', 'dish', 'gericht', 'yemek', 'danie'),
        words('categorie', 'category', 'kategorie', 'kategori', 'kategoria'),
        words('kenmerk', 'tag', 'merkmal', 'etiket', 'etykieta'),
        words('producten', 'order-food', 'bestellen', 'siparis', 'zamow'),
        words(
            'voorraadmelding',
            'stock-alert',
            'verfuegbarkeit',
            'stok-bildirimi',
            'powiadomienie-o-dostepnosci',
        ),
        words(
            'winkelmail',
            'shop-mail',
            'ladenpost',
            'magaza-postasi',
            'poczta',
        ),
        words('zoeken', 'search', 'suche', 'arama', 'szukaj'),
        words('welkom', 'welcome', 'willkommen', 'hos-geldin', 'witaj'),
        words('winkel', 'shop', 'laden', 'market', 'sklep'),
    ],
    account: [
        words('adres', 'address', 'adresse', 'adres', 'adres'),
        words(
            'bestelgegevens',
            'order-details',
            'bestelldetails',
            'siparis-detaylari',
            'szczegoly-zamowienia',
        ),
        words(
            'bestellingen',
            'orders',
            'bestellungen',
            'siparislerim',
            'zamowienia',
        ),
        words('bewerken', 'details', 'meine-angaben', 'bilgilerim', 'dane'),
        words('link', 'link', 'link', 'baglanti', 'link'),
        words('loyaliteit', 'points', 'punkte', 'puanlar', 'punkty'),
        words(
            'opnieuw',
            'order-again',
            'nochmal-bestellen',
            'tekrar-siparis',
            'zamow-ponownie',
        ),
        words(
            'verlanglijst',
            'saved-dishes',
            'merkliste',
            'favoriler',
            'ulubione',
        ),
        words(
            'voorkeuren',
            'preferences',
            'einstellungen',
            'tercihler',
            'preferencje',
        ),
        words(
            'wachtwoord-vergeten',
            'forgot-password',
            'passwort-vergessen',
            'sifremi-unuttum',
            'nie-pamietam-hasla',
        ),
    ],
    'account/link': [words('open', 'open', 'oeffnen', 'ac', 'otworz')],
    afrekenen: [
        words('betalen', 'pay', 'bezahlen', 'ode', 'zaplac'),
        words(
            'bestelling-ontvangen',
            'order-received',
            'bestellung-erhalten',
            'siparis-alindi',
            'zamowienie-przyjete',
        ),
        words(
            'testbestelling',
            'test-order',
            'testbestellung',
            'test-siparisi',
            'zamowienie-testowe',
        ),
    ],
    'afrekenen/bestelling-ontvangen/*': [
        words('bon', 'receipt', 'beleg', 'fis', 'paragon'),
    ],
    nieuwsbrief: [
        words(
            'bevestigd',
            'confirmed',
            'bestaetigt',
            'onaylandi',
            'potwierdzony',
        ),
    ],
};

function entryOf(
    part: string,
    folder: string,
    known: readonly Locale[],
): Words | undefined {
    const word = part.toLowerCase();
    return ADDRESS_WORDS[folder]?.find(
        (entry) =>
            entry.nl === word || known.some((locale) => entry[locale] === word),
    );
}

function translate(
    path: string,
    known: readonly Locale[],
    wordOf: (entry: Words) => string,
): string {
    let folder = TOP;
    return path
        .split('/')
        .map((part) => {
            if (part === '') {
                return part;
            }
            const entry = entryOf(part, folder, known);
            const dutch = entry?.nl ?? ANY_PART;
            folder = folder === TOP ? dutch : `${folder}/${dutch}`;
            return entry === undefined ? part : wordOf(entry);
        })
        .join('/');
}

export function hasOnlyFixedWords(dutchPath: string): boolean {
    let folder = TOP;
    return dutchPath.split('/').every((part) => {
        if (part === '') {
            return true;
        }
        const isFixed = entryOf(part, folder, [DEFAULT_LOCALE]) !== undefined;
        folder = folder === TOP ? part : `${folder}/${part}`;
        return isFixed;
    });
}

export function dutchWords(
    path: string,
    known: readonly Locale[] = LOCALES,
): string {
    return translate(path, known, ({ nl }) => nl);
}

export function pathInWords(path: string, locale: Locale): string {
    return translate(path, [], (entry) => entry[locale]);
}
