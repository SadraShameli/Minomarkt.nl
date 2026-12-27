import type { MenuDesign } from '~/content/lists/designs';
import {
    categories,
    designGroup,
    products,
    text,
} from '~/features/menu-designs';

const flap = {
    trifold_flap_eyebrow: text(
        'Buitenkant links · Bovenregel',
        ({ quick }) => quick,
    ),
    trifold_flap_title: text(
        'Buitenkant links · Titel (leeg = eerste categorie)',
    ),
    trifold_flap_categories: categories('Buitenkant links · Categorieën'),
} as const;

const ordering = {
    trifold_order_title: text(
        'Buitenkant · Bestellen titel',
        ({ howToOrderTitle }) => howToOrderTitle,
    ),
    trifold_address_note: text(
        'Buitenkant · Adres toelichting',
        ({ addressNote }) => addressNote,
    ),
    trifold_qr_label: text(
        'Buitenkant · QR-kaart label',
        ({ qrLabel }) => qrLabel,
    ),
    trifold_qr_title: text(
        'Buitenkant · QR-kaart titel',
        ({ qrTitle }) => qrTitle,
    ),
    trifold_qr_rating: text(
        'Buitenkant · QR-kaart beoordeling (leeg = verbergen)',
    ),
    trifold_qr_note: text('Buitenkant · QR-kaart notitie'),
} as const;

const cover = {
    trifold_cover_title: text(
        'Voorkant · Titel',
        ({ everyDay }) => everyDay,
    ),
    trifold_cover_accent: text(
        'Voorkant · Titel accent',
        ({ everyDayAccent }) => everyDayAccent,
    ),
    trifold_cover_intro: text(
        'Voorkant · Intro',
        ({ servicesInTown }) => servicesInTown,
    ),
    trifold_cover_tagline: text(
        'Voorkant · Slogan',
        ({ slogan }) => slogan,
    ),
} as const;

const insideLeft = {
    trifold_left_eyebrow: text(
        'Binnenkant links · Bovenregel',
        ({ oven }) => oven,
    ),
    trifold_left_title: text(
        'Binnenkant links · Titel (leeg = eerste categorie)',
    ),
    trifold_left_categories: categories('Binnenkant links · Categorieën'),
    trifold_left_note: text(
        'Binnenkant links · Notitie onder stijl',
        ({ onlineMenu }) => onlineMenu,
    ),
} as const;

const insideMiddle = {
    trifold_middle_eyebrow: text(
        'Binnenkant midden · Bovenregel',
        ({ halal }) => halal,
    ),
    trifold_middle_title: text(
        'Binnenkant midden · Titel (leeg = eerste categorie)',
    ),
    trifold_middle_categories: categories('Binnenkant midden · Categorieën'),
    trifold_middle_panel_title: text(
        'Binnenkant midden · Donker paneel titel',
        ({ spareribs }) => spareribs,
    ),
    trifold_middle_panel_products: products(
        'Binnenkant midden · Donker paneel producten',
    ),
} as const;

const insideRight = {
    trifold_right_eyebrow: text(
        'Binnenkant rechts · Bovenregel',
        ({ freshDaily }) => freshDaily,
    ),
    trifold_right_title: text(
        'Binnenkant rechts · Titel (leeg = eerste categorie)',
    ),
    trifold_right_categories: categories('Binnenkant rechts · Categorieën'),
    trifold_right_box_title: text(
        'Binnenkant rechts · Kader titel',
        ({ donerBox }) => donerBox,
    ),
    trifold_right_box_products: products('Binnenkant rechts · Kader producten'),
} as const;

export const trifoldSettings = {
    ...flap,
    ...ordering,
    ...cover,
    ...insideLeft,
    ...insideMiddle,
    ...insideRight,
} as const;

export const trifold: MenuDesign = {
    fields: [
        designGroup('Buitenkant links', flap),
        designGroup('Buitenkant · Bestellen', ordering),
        designGroup('Voorkant', cover),
        designGroup('Binnenkant links', insideLeft),
        designGroup('Binnenkant midden', insideMiddle),
        designGroup('Binnenkant rechts', insideRight),
    ],
    label: 'Drukwerk · Tri-fold A4',
    slug: 'trifold',
};
