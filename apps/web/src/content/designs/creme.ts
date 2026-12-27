import type { MenuDesign } from '~/content/lists/designs';
import {
    categories,
    designGroup,
    products,
    text,
} from '~/features/menu-designs';

const specialPizzas = {
    creme_special_title: text('Scherm 1 · Titel (leeg = categorienamen)'),
    creme_special_eyebrow: text(
        'Scherm 1 · Bovenregel',
        ({ ovenHalal }) => ovenHalal,
    ),
    creme_special_categories: categories('Scherm 1 · Hoofdlijst categorieën'),
    creme_special_panel_categories: categories(
        'Scherm 1 · Donker paneel categorieën',
    ),
    creme_special_panel_intro: text(
        'Scherm 1 · Donker paneel intro',
        ({ foldedPizza }) => foldedPizza,
    ),
} as const;

const pizzas = {
    creme_classic_title: text('Scherm 2 · Titel (leeg = categorienamen)'),
    creme_classic_eyebrow: text(
        'Scherm 2 · Bovenregel',
        ({ ovenHalal }) => ovenHalal,
    ),
    creme_classic_categories: categories(
        'Scherm 2 · Categorieën (twee kolommen)',
    ),
} as const;

const firstTrio = {
    creme_trio_one_title: text('Scherm 3 · Titel (leeg = categorienamen)'),
    creme_trio_one_eyebrow: text(
        'Scherm 3 · Bovenregel',
        ({ halal }) => halal,
    ),
    creme_trio_one_left_categories: categories(
        'Scherm 3 · Linkerkolom categorieën',
    ),
    creme_trio_one_middle_categories: categories(
        'Scherm 3 · Middenkolom categorieën',
    ),
    creme_trio_one_right_categories: categories(
        'Scherm 3 · Rechterkolom categorieën',
    ),
} as const;

const secondTrio = {
    creme_trio_two_title: text('Scherm 4 · Titel (leeg = categorienamen)'),
    creme_trio_two_eyebrow: text(
        'Scherm 4 · Bovenregel',
        ({ halal }) => halal,
    ),
    creme_trio_two_left_categories: categories(
        'Scherm 4 · Linkerkolom categorieën',
    ),
    creme_trio_two_middle_categories: categories(
        'Scherm 4 · Middenkolom categorieën',
    ),
    creme_trio_two_right_categories: categories(
        'Scherm 4 · Rechterkolom categorieën',
    ),
} as const;

const thirdTrio = {
    creme_trio_three_title: text('Scherm 5 · Titel (leeg = categorienamen)'),
    creme_trio_three_eyebrow: text(
        'Scherm 5 · Bovenregel',
        ({ halal }) => halal,
    ),
    creme_trio_three_left_categories: categories(
        'Scherm 5 · Linkerkolom categorieën',
    ),
    creme_trio_three_middle_categories: categories(
        'Scherm 5 · Middenkolom categorieën',
    ),
    creme_trio_three_right_categories: categories(
        'Scherm 5 · Rechterkolom categorieën',
    ),
} as const;

const grill = {
    creme_grill_title: text('Grillscherm · Titel (leeg = categorienamen)'),
    creme_grill_eyebrow: text(
        'Grillscherm · Bovenregel',
        ({ grillHalal }) => grillHalal,
    ),
    creme_grill_left_categories: categories(
        'Grillscherm · Linkerkolom categorieën',
    ),
    creme_grill_left_intro: text(
        'Grillscherm · Linkerkolom intro',
        ({ withRiceOrFries }) => withRiceOrFries,
    ),
    creme_grill_panel_title: text(
        'Grillscherm · Donker paneel titel',
        ({ spareribs }) => spareribs,
    ),
    creme_grill_panel_products: products(
        'Grillscherm · Donker paneel producten',
    ),
    creme_grill_photos: products("Grillscherm · Foto's (twee producten)"),
    creme_grill_right_categories: categories(
        'Grillscherm · Rechterkolom categorieën',
    ),
    creme_grill_right_intro: text(
        'Grillscherm · Rechterkolom intro',
        ({ withFries }) => withFries,
    ),
    creme_grill_box_title: text(
        'Grillscherm · Kader titel',
        ({ donerBox }) => donerBox,
    ),
    creme_grill_box_note: text(
        'Grillscherm · Kader notitie',
        ({ withFriesAndSalad }) => withFriesAndSalad,
    ),
    creme_grill_box_products: products('Grillscherm · Kader producten'),
} as const;

const snacks = {
    creme_snacks_title: text('Snackscherm · Titel (leeg = categorienamen)'),
    creme_snacks_eyebrow: text(
        'Snackscherm · Bovenregel',
        ({ halal }) => halal,
    ),
    creme_snacks_left_categories: categories(
        'Snackscherm · Linkerkolom categorieën',
    ),
    creme_snacks_left_intro: text(
        'Snackscherm · Linkerkolom intro',
        ({ withSalad }) => withSalad,
    ),
    creme_snacks_box_title: text(
        'Snackscherm · Kader titel',
        ({ fries }) => fries,
    ),
    creme_snacks_box_products: products('Snackscherm · Kader producten'),
    creme_snacks_middle_categories: categories(
        'Snackscherm · Middenkolom categorieën',
    ),
    creme_snacks_middle_intro: text(
        'Snackscherm · Middenkolom intro',
        ({ turkishPizza }) => turkishPizza,
    ),
    creme_snacks_photos: products("Snackscherm · Foto's (twee producten)"),
    creme_snacks_right_categories: categories(
        'Snackscherm · Rechterkolom categorieën',
    ),
    creme_snacks_right_intro: text(
        'Snackscherm · Rechterkolom intro',
        ({ burgerIntro }) => burgerIntro,
    ),
} as const;

const extraScreens = {
    creme_extra_eyebrow: text(
        'Extra schermen · Bovenregel',
        ({ halal }) => halal,
    ),
    creme_drinks_categories: categories(
        'Dranken als compacte prijslijst (vrije kolom op het laatste scherm 3 tot 5, anders een extra scherm)',
    ),
} as const;

export const cremeSettings = {
    ...specialPizzas,
    ...pizzas,
    ...firstTrio,
    ...secondTrio,
    ...thirdTrio,
    ...grill,
    ...snacks,
    ...extraScreens,
} as const;

export const creme: MenuDesign = {
    fields: [
        designGroup('Scherm 1', specialPizzas),
        designGroup('Scherm 2', pizzas),
        designGroup('Scherm 3', firstTrio),
        designGroup('Scherm 4', secondTrio),
        designGroup('Scherm 5', thirdTrio),
        designGroup('Grillscherm', grill),
        designGroup('Snackscherm', snacks),
        designGroup('Extra schermen en dranken', extraScreens),
    ],
    label: 'TV · Crème',
    slug: 'creme',
};
