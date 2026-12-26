import type { MenuDesign } from '~/content/lists/make-lists';
import {
    categories,
    designFields,
    products,
    text,
} from '~/features/menu-designs';

export const tableSettings = {
    table_grill_title: text('Grillkaart · Titel', 'Van de'),
    table_grill_accent: text('Grillkaart · Titel accent', 'grill.'),
    table_grill_photo: products('Grillkaart · Foto (product)'),
    table_grill_categories: categories('Grillkaart · Categorieën'),
    table_grill_aside: text(
        'Grillkaart · Tekst naast sectietitel',
        '100% halal vlees',
    ),
    table_grill_box_products: products('Grillkaart · Kader producten'),
    table_kapsalon_eyebrow: text(
        'Kapsalonkaart · Bovenregel',
        'Klein of groot',
    ),
    table_kapsalon_title: text(
        'Kapsalonkaart · Titel (leeg = eerste categorie)',
    ),
    table_kapsalon_photo: products('Kapsalonkaart · Foto (product)'),
    table_kapsalon_categories: categories(
        'Kapsalonkaart · Hoofdlijst categorieën',
    ),
    table_kapsalon_box_title: text('Kapsalonkaart · Kader titel', 'Dönerbox'),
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
