import { ShopItemKind } from '~/content/fields/shop-items';

export const RedirectTarget = {
    Content: 'reference',
    Shop: 'shop',
    OwnAddress: 'custom',
    Gone: 'gone',
} as const;

export type RedirectTarget =
    (typeof RedirectTarget)[keyof typeof RedirectTarget];

export const RedirectPeriod = {
    Lasting: '308',
    Temporary: '307',
} as const;

export type RedirectPeriod =
    (typeof RedirectPeriod)[keyof typeof RedirectPeriod];

export const MadeBy = {
    Owner: 'owner',
    Itself: 'itself',
    Move: 'move',
} as const;

export type MadeBy = (typeof MadeBy)[keyof typeof MadeBy];

export const REDIRECT_SHOP_ITEMS = [
    { kind: ShopItemKind.Dish, label: 'Gerecht' },
    { kind: ShopItemKind.Category, label: 'Categorie' },
    { kind: ShopItemKind.Package, label: 'Pakket' },
    { kind: ShopItemKind.Tag, label: 'Label' },
    { kind: ShopItemKind.Term, label: 'Allergeen, ingrediënt of dieet' },
] as const;

function decode(path: string): string {
    try {
        return decodeURI(path);
    } catch {
        return path;
    }
}

export function cleanOldAddress(text: string): string {
    const path = text
        .trim()
        .replace(/^https?:\/\/[^/?#]*/i, '')
        .replace(/[?#].*$/s, '');
    const parts = decode(path)
        .toLowerCase()
        .split('/')
        .filter((part) => part !== '');
    const slash = parts.at(-1)?.includes('.') ? '' : '/';
    return parts.length === 0 ? '/' : `/${parts.join('/')}${slash}`;
}
