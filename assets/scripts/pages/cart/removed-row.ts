import { confirmedQuantity } from './quantity-field';

export interface RemovedRow {
    quantity: number;
    keys: string[];
    beforeKey: string;
}

const KEYS_ATTRIBUTE = 'data-mino-cart-keys';

function keysOf(row: Element | null): string[] {
    return (row?.getAttribute(KEYS_ATTRIBUTE) ?? '')
        .split(' ')
        .filter((key) => key !== '');
}

export function removedRowOf(row: HTMLElement): RemovedRow {
    return {
        beforeKey: keysOf(row.nextElementSibling)[0] ?? '',
        keys: keysOf(row),
        quantity: confirmedQuantity(row),
    };
}
