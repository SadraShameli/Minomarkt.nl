import { confirmedQuantity } from './quantity-field';

export interface RemovedRow {
    name: string;
    quantity: number;
    keys: string[];
    beforeKey: string;
}

const TEMPLATE_SELECTOR = '[data-mino-cart-undo]';
const NAME_SELECTOR = '[data-mino-cart-undo-name]';
const ROWS_SELECTOR = '[data-mino-cart-rows]';
const KEYS_ATTRIBUTE = 'data-mino-cart-keys';
const ROW_KEYS_SELECTOR = `[${KEYS_ATTRIBUTE}]`;

export function keysOf(row: Element | null): string[] {
    return (row?.getAttribute(KEYS_ATTRIBUTE) ?? '')
        .split(' ')
        .filter((key) => key !== '');
}

export function removedRowOf(row: HTMLElement): RemovedRow {
    let following = row.nextElementSibling;
    while (following && !following.matches(ROW_KEYS_SELECTOR)) {
        following = following.nextElementSibling;
    }

    return {
        beforeKey: keysOf(following)[0] ?? '',
        keys: keysOf(row),
        name: row.dataset.minoCartName ?? '',
        quantity: confirmedQuantity(row),
    };
}

function undoRow(removed: RemovedRow): DocumentFragment | null {
    const template = document.querySelector(TEMPLATE_SELECTOR);
    if (!(template instanceof HTMLTemplateElement)) {
        return null;
    }
    const fragment = document.importNode(template.content, true);
    const name = fragment.querySelector(NAME_SELECTOR);
    if (name) {
        name.textContent = removed.name;
    }

    return fragment;
}

function emptyRows(page: Element): Element {
    const rows = document.createElement('ul');
    rows.className = 'mino-cart__rows';
    rows.dataset.minoCartPart = 'undo';
    page.prepend(rows);

    return rows;
}

export function showUndo(page: Element, removed: RemovedRow): void {
    const row = undoRow(removed);
    if (!row) {
        return;
    }
    const rows = page.querySelector(ROWS_SELECTOR) ?? emptyRows(page);
    const following = Array.from(rows.children).find((candidate) =>
        keysOf(candidate).includes(removed.beforeKey),
    );
    rows.insertBefore(row, following ?? null);
}
