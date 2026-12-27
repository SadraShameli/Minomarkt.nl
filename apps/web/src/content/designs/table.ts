import type { MenuDesign } from '~/content/lists/designs';
import {
    categories,
    designFields,
    products,
    text,
} from '~/features/menu-designs';

export const tableSettings = {
    table_grill_title: text(
        'Grillkaart · Titel',
        ({ tableTitle }) => tableTitle,
    ),
    table_grill_accent: text(
        'Grillkaart · Titel accent',
        ({ tableTitleAccent }) => tableTitleAccent,
    ),
    table_grill_photo: products('Grillkaart · Foto (product)'),
    table_grill_categories: categories('Grillkaart · Categorieën'),
    table_grill_aside: text(
        'Grillkaart · Tekst naast sectietitel',
        ({ halalMeat }) => halalMeat,
    ),
    table_grill_box_products: products('Grillkaart · Kader producten'),
    table_kapsalon_eyebrow: text(
        'Kapsalonkaart · Bovenregel',
        ({ smallOrLarge }) => smallOrLarge,
    ),
    table_kapsalon_title: text(
        'Kapsalonkaart · Titel (leeg = eerste categorie)',
    ),
    table_kapsalon_photo: products('Kapsalonkaart · Foto (product)'),
    table_kapsalon_categories: categories(
        'Kapsalonkaart · Hoofdlijst categorieën',
    ),
    table_kapsalon_box_title: text(
        'Kapsalonkaart · Kader titel',
        ({ donerBox }) => donerBox,
    ),
    table_kapsalon_box_products: products('Kapsalonkaart · Kader producten'),
    table_second_categories: categories(
        'Kapsalonkaart · Tweede lijst categorieën',
    ),
    table_drinks_categories: categories('Kapsalonkaart · Dranken categorieën'),
} as const;

export const table: MenuDesign = {
    fields: designFields(tableSettings),
    label: 'Drukwerk · Tafelmenu A5',
    slug: 'table',
};
