import { MenuDesignKind } from '@minomarkt/web/src/content/collections/menu-designs';

import type { CategoryKey, DishKey, PhotoKey } from './catalogue.ts';
import { GONE_DISH } from './pages.ts';

export interface InventedDesign {
    readonly design: MenuDesignKind;
    readonly name: string;
    readonly settings: Readonly<
        Record<
            string,
            | boolean
            | string
            | readonly (CategoryKey | DishKey | typeof GONE_DISH)[]
        >
    >;
}

const LONG_TITLE =
    'Dönerbox van de proefkeuken met alles wat er vandaag in de keuken staat';

const BACKGROUND: PhotoKey = 'keuken';

export const menuDesigns: readonly InventedDesign[] = [
    {
        design: MenuDesignKind.Classic,
        name: 'Proefscherm klassiek',
        settings: {
            classic_background_image: BACKGROUND,
            classic_show_allergens: true,
            classic_show_images: true,
            classic_uppercase_names: true,
        },
    },
    {
        design: MenuDesignKind.Creme,
        name: 'Proefscherm crème',
        settings: {
            creme_classic_categories: ['aardappels'],
            creme_drinks_categories: ['dranken'],
            creme_grill_box_products: ['bak-driehoog', 'bak-groentedek'],
            creme_grill_box_title: LONG_TITLE,
            creme_grill_left_categories: ['schalen'],
            creme_grill_panel_products: [
                'gehakt-per-kilo',
                GONE_DISH,
                'feestschaal-lantaarn',
            ],
            creme_grill_panel_title: 'Om te delen',
            creme_grill_photos: ['schaal-kampvuur', 'gemiste-feestschaal'],
            creme_grill_right_categories: ['bakken'],
            creme_snacks_left_categories: ['rollen'],
            creme_snacks_middle_categories: ['plaatbroden'],
            creme_snacks_photos: ['rol-noorderwind', 'burger-tractor'],
            creme_snacks_right_categories: ['burgers'],
            creme_special_categories: ['pizzas'],
            creme_special_panel_categories: ['gevouwen'],
            creme_trio_one_left_categories: ['salades'],
            creme_trio_one_middle_categories: ['winkeltje'],
        },
    },
    {
        design: MenuDesignKind.Trifold,
        name: 'Proeffolder',
        settings: {
            trifold_flap_categories: ['rollen', 'burgers'],
            trifold_left_categories: ['pizzas'],
            trifold_middle_categories: ['gevouwen', 'aardappels'],
            trifold_middle_panel_products: ['schaal-kampvuur'],
            trifold_right_box_products: ['taart-honingraat'],
            trifold_right_categories: ['schalen', 'dranken'],
        },
    },
    {
        design: MenuDesignKind.Table,
        name: 'Proefkaart voor op tafel',
        settings: {
            table_drinks_categories: ['dranken'],
            table_grill_box_products: ['gehakt-per-kilo'],
            table_grill_categories: ['schalen'],
            table_grill_photo: ['schaal-kampvuur'],
            table_kapsalon_box_products: ['bak-groentedek'],
            table_kapsalon_categories: ['bakken'],
            table_kapsalon_photo: ['bak-driehoog'],
            table_second_categories: ['plaatbroden'],
        },
    },
    {
        design: MenuDesignKind.GrillMenu,
        name: 'Proefmenu van de grill',
        settings: {
            grillmenu_back_left_categories: ['rollen'],
            grillmenu_back_middle_categories: ['burgers', 'bakken'],
            grillmenu_back_photo: ['burger-moestuin'],
            grillmenu_back_right_categories: ['dranken'],
            grillmenu_front_categories: ['schalen'],
            grillmenu_front_photo: ['feestschaal-lantaarn'],
        },
    },
    {
        design: MenuDesignKind.MenuCard,
        name: 'Proefmenukaart',
        settings: {
            menucard_back_categories: ['salades', 'dranken'],
            menucard_back_photo: ['salade-boomgaard'],
            menucard_back_split_categories: ['burgers'],
            menucard_cover_photo: ['pizza-zonnewijzer'],
            menucard_described_categories: ['pizzas'],
            menucard_grill_left_categories: ['schalen'],
            menucard_grill_photo: ['schaal-kampvuur'],
            menucard_grill_right_categories: ['bakken', 'rollen'],
            menucard_pizza_categories: ['pizzas', 'gevouwen'],
        },
    },
];
