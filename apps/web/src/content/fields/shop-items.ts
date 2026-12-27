import type { TextField } from 'payload';

import { adminOf, type FieldSettings } from './settings';

export const ShopItemKind = {
    Category: 'category',
    ChoiceGroup: 'choice_group',
    Dish: 'dish',
    Package: 'package',
} as const;

export type ShopItemKind = (typeof ShopItemKind)[keyof typeof ShopItemKind];

interface OneShopItem extends FieldSettings {
    readonly kind: ShopItemKind;
}

interface MoreShopItems extends OneShopItem {
    readonly maximum?: number;
    readonly minimum?: number;
}

function fieldOf({
    condition,
    description,
    kind,
    label,
    name,
    required = false,
}: OneShopItem) {
    return {
        admin: {
            ...adminOf({ condition, description }),
            components: {
                Field: {
                    path: '/content/admin/shop-items#ShopItems',
                    serverProps: { kind },
                },
            },
            disableListColumn: true,
            disableListFilter: true,
        },
        custom: { shopItems: kind },
        label,
        name,
        required,
        type: 'text',
    } as const;
}

export function shopItem(settings: OneShopItem): TextField {
    return fieldOf(settings);
}

export function shopItems({
    maximum,
    minimum,
    ...settings
}: MoreShopItems): TextField {
    return {
        ...fieldOf(settings),
        hasMany: true,
        ...(maximum !== undefined && { maxRows: maximum }),
        ...(minimum !== undefined && { minRows: minimum }),
    };
}
