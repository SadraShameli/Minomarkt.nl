import type { Block } from 'payload';

import { anchor } from '~/content/fields/anchor';
import {
    shopItem,
    ShopItemKind,
    shopItems,
} from '~/content/fields/shop-items';
import { forPages } from '~/content/page-fields';

import { SelectionMode } from './menu-settings';

export const menuBook: Block = {
    slug: 'menu-book',
    fields: forPages('menu-book', [
        {
            admin: {
                description:
                    'Automatisch: alle categorieën, in de volgorde van de webshop. Zelf kiezen: de lijst hieronder bepaalt de volgorde, de maten en de gerechten. Een categorie met gerechten die niet in de lijst staat, komt vanzelf achteraan. Een categorie weglaten doe je bij de categorie zelf, met Hier niet tonen.',
                isClearable: false,
            },
            defaultValue: SelectionMode.Automatic,
            enumName: 'menu_selection_mode',
            label: 'Welke categorieën',
            name: 'selectionMode',
            options: [
                {
                    label: 'Automatisch (alle categorieën)',
                    value: SelectionMode.Automatic,
                },
                { label: 'Zelf kiezen', value: SelectionMode.Manual },
            ],
            required: true,
            type: 'select',
        },
        {
            admin: {
                condition: (_, siblingData) =>
                    siblingData.selectionMode === SelectionMode.Manual,
                description: 'Staan op de menukaart, in deze volgorde.',
            },
            fields: [
                shopItem({
                    description: 'De naam staat boven de gerechten.',
                    kind: ShopItemKind.Category,
                    label: 'Categorie',
                    name: 'category',
                    required: true,
                }),
                shopItem({
                    description:
                        'De keuzes die als kolommen met prijzen naast de gerechten staan. Leeg: de keuzes van de groep Formaat.',
                    kind: ShopItemKind.ChoiceGroup,
                    label: 'Kolom met keuzes',
                    name: 'columnGroup',
                }),
                shopItems({
                    description:
                        'Staan bij de categorie, bijvoorbeeld sauzen.',
                    kind: ShopItemKind.ChoiceGroup,
                    label: 'Extra keuzes',
                    name: 'extraGroups',
                }),
                shopItems({
                    description:
                        'Alleen deze gerechten, in deze volgorde. Leeg: alle gerechten van de categorie.',
                    kind: ShopItemKind.Dish,
                    label: 'Gerechten',
                    name: 'dishes',
                }),
                {
                    admin: {
                        description:
                            'Wordt bewaard, maar geen enkel ontwerp voor het scherm in de zaak gebruikt dit nu.',
                    },
                    defaultValue: false,
                    label: 'Hoog vak op het scherm',
                    name: 'isTall',
                    type: 'checkbox',
                },
            ],
            label: 'Categorieën',
            labels: { plural: 'Categorieën', singular: 'Categorie' },
            name: 'categories',
            type: 'array',
        },
        {
            admin: { description: 'Staan onder de naam van het gerecht.' },
            defaultValue: true,
            label: 'Ingrediënten tonen',
            name: 'showIngredients',
            type: 'checkbox',
        },
        {
            admin: { description: 'De allergenen op de menukaart.' },
            defaultValue: true,
            label: 'Allergenen tonen',
            name: 'showAllergens',
            type: 'checkbox',
        },
        anchor(),
    ]),
    labels: { plural: 'Menukaarten', singular: 'Menukaart' },
};
