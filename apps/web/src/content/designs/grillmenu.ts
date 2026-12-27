import type { MenuDesign } from '~/content/lists/make-lists';
import {
    categories,
    designFields,
    products,
    text,
} from '~/features/menu-designs';

export const grillmenuSettings = {
    grillmenu_front_eyebrow: text(
        'Voorkant · Bovenregel',
        'Menukaart · Afhalen en bezorgen',
    ),
    grillmenu_front_title: text('Voorkant · Titel (leeg = categorienamen)'),
    grillmenu_front_intro: text(
        'Voorkant · Intro',
        'Elke dag vers bereid met 100% halal vlees en kip.',
    ),
    grillmenu_front_categories: categories(
        'Voorkant · Categorieën (eerste in donker kader)',
    ),
    grillmenu_front_photo: products(
        'Voorkant · Foto naast laatste categorie (product)',
    ),
    grillmenu_back_left_categories: categories(
        'Achterkant · Linkerkolom categorieën',
    ),
    grillmenu_back_middle_categories: categories(
        'Achterkant · Middenkolom categorieën',
    ),
    grillmenu_back_right_categories: categories(
        'Achterkant · Rechterkolom categorieën',
    ),
    grillmenu_back_photo: products('Achterkant · Uitgelichte foto (product)'),
    grillmenu_tagline: text(
        'Achterkant · Slotregel',
        '100% halal vlees · dagelijks vers bereid',
    ),
} as const;

export const grillmenu: MenuDesign = {
    fields: designFields(grillmenuSettings),
    label: 'Drukwerk · Grill-menu A4',
    slug: 'grillmenu',
};
