import type { MenuDesign } from '~/content/lists/make-lists';
import {
    categories,
    designGroup,
    products,
    text,
} from '~/features/menu-designs';

const cover = {
    menucard_cover_title: text('Voorkant · Titel', 'Vers van de grill.'),
    menucard_cover_intro: text(
        'Voorkant · Intro',
        'Pizza, döner, kapsalon en schotels. Elke dag vers bereid met 100% halal vlees en kip.',
    ),
    menucard_cover_photo: products('Voorkant · Foto met prijsbadge (product)'),
    menucard_cover_services: text(
        'Voorkant · Bovenregel onderbalk',
        'Afhalen · Bezorgen · Catering',
    ),
} as const;

const pizzaPage = {
    menucard_pizza_title: text('Pizzapagina · Titel', 'Pizza’s'),
    menucard_pizza_categories: categories(
        'Pizzapagina · Categorieën (lopen door over twee kolommen)',
    ),
} as const;

const grillPage = {
    menucard_grill_title: text('Grillpagina · Titel', 'Grill en kapsalon'),
    menucard_grill_left_categories: categories(
        'Grillpagina · Linkerkolom categorieën',
    ),
    menucard_grill_right_categories: categories(
        'Grillpagina · Rechterkolom categorieën (onder de foto)',
    ),
    menucard_grill_photo: products(
        'Grillpagina · Foto met prijsbadge (product)',
    ),
    menucard_halal_title: text('Grillpagina · Halal kop', '100% halal vlees'),
    menucard_halal_note: text(
        'Grillpagina · Halal regel',
        'Dagelijks vers bereid',
    ),
} as const;

const back = {
    menucard_back_categories: categories('Achterkant · Categorieën'),
    menucard_back_split_categories: categories(
        'Achterkant · Categorieën in twee kolommen (zoals dranken)',
    ),
    menucard_back_photo: products(
        'Achterkant · Foto in het donkere paneel (product)',
    ),
    menucard_promise_title: text(
        'Achterkant · Halal belofte kop',
        '100% halal gecertificeerd vlees',
    ),
    menucard_promise_note: text(
        'Achterkant · Halal belofte regel',
        'Dagelijks vers bereid, sinds 2019',
    ),
    menucard_order_title: text('Achterkant · Bestellen titel', 'Zo bestel je'),
    menucard_pickup_note: text(
        'Achterkant · Afhalen toelichting',
        'Bestel online en kies je afhaalmoment',
    ),
    menucard_delivery_note: text(
        'Achterkant · Bezorgen toelichting',
        'Zoek op Mino Grill & Toast',
    ),
    menucard_address_note: text(
        'Achterkant · Adres toelichting',
        'ruim gratis parkeren',
    ),
    menucard_catering_title: text('Achterkant · Catering titel', 'Catering'),
    menucard_catering_text: text(
        'Achterkant · Catering tekst',
        'Voor kleine en grote groepen, dagelijks 12:00 tot 21:00. Vanaf 5 personen vooraf bestellen aanbevolen.',
    ),
    menucard_extra_note: text(
        'Achterkant · Slotregel met vinkje (leeg = verbergen)',
        'DHL- en Mondial Relay-punt',
    ),
} as const;

const descriptions = {
    menucard_described_categories: categories(
        'Categorieën met hun beschrijving onder de titel',
    ),
} as const;

export const menucardSettings = {
    ...cover,
    ...pizzaPage,
    ...grillPage,
    ...back,
    ...descriptions,
} as const;

export const menucard: MenuDesign = {
    fields: [
        designGroup('Voorkant', cover),
        designGroup('Pizzapagina', pizzaPage),
        designGroup('Grillpagina', grillPage),
        designGroup('Achterkant', back),
        designGroup('Beschrijvingen', descriptions),
    ],
    label: 'Drukwerk · Menukaart A4',
    slug: 'menucard',
};
