import { isOwnAddress } from '@minomarkt/shared/own-address';
import type { Condition, Field, GroupField, SelectField } from 'payload';

import { adminOf, type FieldSettings } from './settings';
import { shopItem, ShopItemKind } from './shop-items';

export const LinkKind = {
    Page: 'page',
    Article: 'article',
    Dish: ShopItemKind.Dish,
    Category: ShopItemKind.Category,
    Package: ShopItemKind.Package,
    File: 'file',
    ReviewGrill: 'review_grill',
    ReviewShop: 'review_shop',
    OwnAddress: 'own_address',
} as const;

export type LinkKind = (typeof LinkKind)[keyof typeof LinkKind];

export const FieldView = { Link: 'link' } as const;

const KINDS = [
    { label: 'Pagina', value: LinkKind.Page },
    { label: 'Artikel', value: LinkKind.Article },
    { label: 'Gerecht', value: LinkKind.Dish },
    { label: 'Categorie', value: LinkKind.Category },
    { label: 'Pakket', value: LinkKind.Package },
    { label: 'Bestand', value: LinkKind.File },
    { label: 'Google-review: eten en catering', value: LinkKind.ReviewGrill },
    { label: 'Google-review: winkel en slager', value: LinkKind.ReviewShop },
    { label: 'Eigen adres', value: LinkKind.OwnAddress },
];

const WRONG_ADDRESS =
    'Begin het adres met /, #, https://, mailto: of tel:, zonder spaties. Bijvoorbeeld /contact/ of https://www.example.com/.';

export function ownAddress(condition?: Condition): Field {
    return {
        admin: {
            ...adminOf({ condition }),
            description:
                'Voor een andere website, een telefoonnummer, een e-mailadres of een plek op een pagina, zoals /contact/#bezoek.',
        },
        hooks: {
            beforeValidate: [
                ({ value }): unknown =>
                    typeof value === 'string' ? value.trim() : value,
            ],
        },
        label: 'Eigen adres',
        name: 'url',
        required: true,
        type: 'text',
        validate: (value: unknown) =>
            (typeof value === 'string' && isOwnAddress(value)) || WRONG_ADDRESS,
    };
}

function isKind(kind: LinkKind): Condition {
    return (_, siblingData) => siblingData.kind === kind;
}

export function linkTarget(required: boolean): Field[] {
    const kind: SelectField = {
        admin: { isClearable: !required },
        enumName: 'link_kind',
        label: 'Gaat naar',
        name: 'kind',
        options: KINDS,
        required,
        type: 'select',
    };
    return [
        kind,
        {
            admin: { condition: isKind(LinkKind.Page) },
            label: 'Pagina',
            name: 'page',
            relationTo: 'pages',
            required: true,
            type: 'relationship',
        },
        {
            admin: { condition: isKind(LinkKind.Article) },
            label: 'Artikel',
            name: 'article',
            relationTo: 'articles',
            required: true,
            type: 'relationship',
        },
        shopItem({
            condition: isKind(LinkKind.Dish),
            kind: ShopItemKind.Dish,
            label: 'Gerecht',
            name: 'dish',
            required: true,
        }),
        shopItem({
            condition: isKind(LinkKind.Category),
            kind: ShopItemKind.Category,
            label: 'Categorie',
            name: 'category',
            required: true,
        }),
        shopItem({
            condition: isKind(LinkKind.Package),
            kind: ShopItemKind.Package,
            label: 'Pakket',
            name: 'package',
            required: true,
        }),
        {
            admin: { condition: isKind(LinkKind.File) },
            label: 'Bestand',
            name: 'file',
            relationTo: 'media',
            required: true,
            type: 'upload',
        },
        ownAddress(isKind(LinkKind.OwnAddress)),
    ];
}

export const hasTarget: Condition = (_, siblingData) =>
    Boolean(siblingData.kind);

export function newTab(): Field {
    return {
        admin: { condition: hasTarget },
        defaultValue: false,
        label: 'Openen in een nieuw tabblad',
        name: 'newTab',
        type: 'checkbox',
    };
}

export function link(
    {
        condition,
        description,
        label = 'Link',
        name = 'link',
        required = false,
    }: Partial<FieldSettings> = {},
    extraFields: Field[] = [],
): GroupField {
    return {
        admin: adminOf({ condition, description }),
        custom: { view: FieldView.Link },
        fields: [
            {
                admin: { condition: hasTarget },
                label: 'Tekst',
                localized: true,
                name: 'text',
                required: true,
                type: 'text',
            },
            ...linkTarget(required),
            newTab(),
            ...extraFields,
        ],
        label,
        name,
        type: 'group',
    };
}
