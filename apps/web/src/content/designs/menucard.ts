import type { MenuDesign } from '~/content/lists/designs';
import {
    categories,
    designGroup,
    products,
    text,
} from '~/features/menu-designs';

const cover = {
    menucard_cover_title: text(
        'Voorkant · Titel',
        ({ coverTitle }) => coverTitle,
    ),
    menucard_cover_intro: text(
        'Voorkant · Intro',
        ({ coverIntro }) => coverIntro,
    ),
    menucard_cover_photo: products('Voorkant · Foto met prijsbadge (product)'),
    menucard_cover_services: text(
        'Voorkant · Bovenregel onderbalk',
        ({ services }) => services,
    ),
} as const;

const pizzaPage = {
    menucard_pizza_title: text(
        'Pizzapagina · Titel',
        ({ pizzas }) => pizzas,
    ),
    menucard_pizza_categories: categories(
        'Pizzapagina · Categorieën (lopen door over twee kolommen)',
    ),
} as const;

const grillPage = {
    menucard_grill_title: text(
        'Grillpagina · Titel',
        ({ grillAndKapsalon }) => grillAndKapsalon,
    ),
    menucard_grill_left_categories: categories(
        'Grillpagina · Linkerkolom categorieën',
    ),
    menucard_grill_right_categories: categories(
        'Grillpagina · Rechterkolom categorieën (onder de foto)',
    ),
    menucard_grill_photo: products(
        'Grillpagina · Foto met prijsbadge (product)',
    ),
    menucard_halal_title: text(
        'Grillpagina · Halal kop',
        ({ halalMeat }) => halalMeat,
    ),
    menucard_halal_note: text(
        'Grillpagina · Halal regel',
        ({ preparedDaily }) => preparedDaily,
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
        ({ halalPromise }) => halalPromise,
    ),
    menucard_promise_note: text(
        'Achterkant · Halal belofte regel',
        ({ preparedSince }) => preparedSince,
    ),
    menucard_order_title: text(
        'Achterkant · Bestellen titel',
        ({ howToOrder }) => howToOrder,
    ),
    menucard_pickup_note: text(
        'Achterkant · Afhalen toelichting',
        ({ pickupNote }) => pickupNote,
    ),
    menucard_delivery_note: text(
        'Achterkant · Bezorgen toelichting',
        ({ deliveryNote }) => deliveryNote,
    ),
    menucard_address_note: text(
        'Achterkant · Adres toelichting',
        ({ addressNote }) => addressNote,
    ),
    menucard_catering_title: text(
        'Achterkant · Catering titel',
        ({ catering }) => catering,
    ),
    menucard_catering_text: text(
        'Achterkant · Catering tekst',
        ({ cateringText }) => cateringText,
    ),
    menucard_extra_note: text(
        'Achterkant · Slotregel met vinkje (leeg = verbergen)',
        ({ parcelPoint }) => parcelPoint,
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
