import type { CartResponse, MinoAnalyticsItem } from '~/scripts/types';

import { CART_PAGE_BODY_SELECTOR, CartAction } from '~/scripts/types';
import {
    ajax,
    applyCartResponse,
    emit,
    emitCartErrorToast,
    on,
    readAnalyticsItem,
    withLoading,
} from '~/scripts/utils';

const STATUS_SELECTOR = '[data-mino-cart-status]';
const HEADING_SELECTOR = '[data-mino-cart-heading]';
const LINE_KEY_SELECTOR = '[data-mino-cart-line-key]';
const FOCUSABLE_CONTROLS = [
    '[data-mino-qty-decrease]',
    '[data-mino-qty-increase]',
    '[data-mino-qty-input]',
    '[data-mino-cart-remove]',
] as const;

interface FocusSnapshot {
    key: string;
    control: (typeof FOCUSABLE_CONTROLS)[number] | null;
}

const confirmedQuantities = new Map<string, number>();
const burstBaselines = new Map<string, number>();
const pendingRequests = new Map<string, number>();
const reportedSequences = new Map<string, number>();

let mutationSequence = 0;

interface CartLine {
    key: string;
    item: MinoAnalyticsItem;
}

function lineOf(row: Element | null): CartLine | null {
    if (!(row instanceof HTMLElement)) {
        return null;
    }

    const item = readAnalyticsItem(row);
    const key = row.dataset.minoCartLineKey;

    return item !== null && key ? { key, item } : null;
}

function linesOf(rows: Iterable<Element | null>): CartLine[] {
    return Array.from(rows)
        .map(lineOf)
        .filter((line): line is CartLine => line !== null);
}

function beginBurst(lines: CartLine[]): void {
    lines.forEach(({ key, item }) => {
        const pending = pendingRequests.get(key) ?? 0;
        if (pending === 0) {
            burstBaselines.set(key, item.quantity);
        }
        pendingRequests.set(key, pending + 1);
    });
}

function endBurst(lines: CartLine[]): void {
    lines.forEach(({ key }) => {
        const pending = (pendingRequests.get(key) ?? 1) - 1;
        if (pending > 0) {
            pendingRequests.set(key, pending);

            return;
        }
        pendingRequests.delete(key);
        burstBaselines.delete(key);
        confirmedQuantities.delete(key);
    });
}

function quantityBefore({ key, item }: CartLine): number {
    return (
        confirmedQuantities.get(key) ?? burstBaselines.get(key) ?? item.quantity
    );
}

function quantityAfter(
    response: CartResponse,
    key: string,
    before: number,
): number {
    const line = response.items.find((candidate) => candidate.key === key);
    const quantity = line === undefined ? 0 : Math.trunc(line.qty ?? before);
    if (quantity > 0) {
        confirmedQuantities.set(key, quantity);
    } else {
        confirmedQuantities.delete(key);
    }

    return quantity;
}

function reportQuantityChange(
    line: CartLine,
    before: number,
    after: number,
): void {
    const delta = after - before;
    if (delta > 0) {
        emit('mino:cart:added', {
            productId: Number(line.item.item_id),
            variationId: 0,
            quantity: delta,
            name: line.item.item_name,
            unitPrice: line.item.price,
        });
    } else if (delta < 0) {
        emit('mino:cart:removed', {
            item: { ...line.item, quantity: -delta },
        });
    }
}

function isStale(key: string, sequence: number): boolean {
    if (sequence < (reportedSequences.get(key) ?? 0)) {
        return true;
    }
    reportedSequences.set(key, sequence);

    return false;
}

function reportResponse(
    lines: CartLine[],
    response: CartResponse,
    sequence: number,
): void {
    lines.forEach((line) => {
        if (isStale(line.key, sequence)) {
            return;
        }

        const before = quantityBefore(line);
        reportQuantityChange(
            line,
            before,
            quantityAfter(response, line.key, before),
        );
    });
}

function reportBundleRemoval(
    bundle: Element | null,
    lines: CartLine[],
    sequence: number,
): void {
    lines.forEach(({ key }) => {
        confirmedQuantities.delete(key);
        reportedSequences.set(key, sequence);
    });

    const item =
        bundle instanceof HTMLElement ? readAnalyticsItem(bundle) : null;
    if (item !== null) {
        emit('mino:cart:removed', { item });
    }
}

function getBody(): HTMLElement | null {
    return document.querySelector<HTMLElement>(CART_PAGE_BODY_SELECTOR);
}

function captureFocus(): FocusSnapshot | null {
    const body = getBody();
    const active = document.activeElement;
    if (!body || !(active instanceof HTMLElement) || !body.contains(active)) {
        return null;
    }

    const row = active.closest<HTMLElement>(LINE_KEY_SELECTOR);

    return {
        key: row?.dataset.minoCartLineKey ?? '',
        control:
            FOCUSABLE_CONTROLS.find((selector) => active.matches(selector)) ??
            null,
    };
}

function restoreFocus(body: HTMLElement, snapshot: FocusSnapshot): void {
    const row =
        snapshot.key !== ''
            ? body.querySelector<HTMLElement>(
                  `[data-mino-cart-line-key="${CSS.escape(snapshot.key)}"]`,
              )
            : null;
    const control =
        row && snapshot.control
            ? row.querySelector<HTMLElement>(snapshot.control)
            : null;

    (control ?? document.querySelector<HTMLElement>(HEADING_SELECTOR))?.focus({
        preventScroll: true,
    });
}

function announce(message: string): void {
    const status = document.querySelector<HTMLElement>(STATUS_SELECTOR);
    if (!status) {
        return;
    }
    status.textContent = '';
    window.requestAnimationFrame(() => {
        status.textContent = message;
    });
}

function applyResponse(response: CartResponse, sequence: number): void {
    if (sequence !== mutationSequence) return;
    const snapshot = captureFocus();
    applyCartResponse(response, { updateCartPage: true });
    announce(window.MinoData.i18n.cartUpdated);
    const body = getBody();
    if (snapshot && body) {
        restoreFocus(body, snapshot);
    }
}

function bindRemove(): void {
    document.addEventListener('click', async (event) => {
        const target = event.target as HTMLElement | null;
        const btn = target?.closest<HTMLElement>('[data-mino-cart-remove]');
        if (!btn) {
            return;
        }
        if (!btn.closest(CART_PAGE_BODY_SELECTOR)) {
            return;
        }

        event.preventDefault();
        const key = btn.getAttribute('data-mino-cart-remove') ?? '';
        if (key === '') {
            return;
        }

        const lines = linesOf([btn.closest(LINE_KEY_SELECTOR)]);
        const sequence = ++mutationSequence;
        beginBurst(lines);
        await withLoading(btn, async () => {
            try {
                const response = await ajax<CartResponse>(
                    CartAction.Remove,
                    { cart_item_key: key },
                    { dedupe: true },
                );
                reportResponse(lines, response, sequence);
                applyResponse(response, sequence);
            } catch (err) {
                if (sequence === mutationSequence) emitCartErrorToast(err);
            } finally {
                endBurst(lines);
            }
        });
    });
}

function bindBundleRemove(): void {
    document.addEventListener('click', async (event) => {
        const target = event.target as HTMLElement | null;
        const btn = target?.closest<HTMLElement>(
            '[data-mino-cart-bundle-remove]',
        );
        if (!btn) {
            return;
        }
        if (!btn.closest(CART_PAGE_BODY_SELECTOR)) {
            return;
        }

        event.preventDefault();
        const token = btn.getAttribute('data-mino-cart-bundle-remove') ?? '';
        if (token === '') {
            return;
        }

        const bundle = btn.closest('[data-mino-cart-bundle]');
        const lines = linesOf(
            bundle?.querySelectorAll(LINE_KEY_SELECTOR) ?? [],
        );
        const sequence = ++mutationSequence;
        beginBurst(lines);
        await withLoading(btn, async () => {
            try {
                const response = await ajax<CartResponse>(
                    CartAction.BundleRemove,
                    { bundle_token: token },
                    { dedupe: true },
                );
                reportBundleRemoval(bundle, lines, sequence);
                applyResponse(response, sequence);
            } catch (err) {
                if (sequence === mutationSequence) emitCartErrorToast(err);
            } finally {
                endBurst(lines);
            }
        });
    });
}

function bindQty(): void {
    on('mino:qty:change', (detail) => {
        if (!detail.key) {
            return;
        }
        const body = getBody();
        if (!body) {
            return;
        }
        const owner = body.querySelector(
            `[data-mino-cart-line-key="${CSS.escape(detail.key)}"]`,
        );
        if (!owner) {
            return;
        }

        const lines = linesOf([owner]);
        const sequence = ++mutationSequence;
        beginBurst(lines);
        void ajax<CartResponse>(
            CartAction.Update,
            {
                cart_item_key: detail.key,
                quantity: detail.value,
            },
            { dedupe: true },
        )
            .then((response) => {
                reportResponse(lines, response, sequence);
                applyResponse(response, sequence);
            })
            .catch((error: unknown) => {
                if (sequence === mutationSequence) emitCartErrorToast(error);
            })
            .finally(() => endBurst(lines));
    });
}

function init(): void {
    if (!getBody()) {
        return;
    }
    bindRemove();
    bindBundleRemove();
    bindQty();
}

if (document.readyState !== 'loading') {
    init();
} else {
    document.addEventListener('DOMContentLoaded', init);
}
