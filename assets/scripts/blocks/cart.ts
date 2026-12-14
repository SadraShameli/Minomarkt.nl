import type { CartResponse } from '~/scripts/types';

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

let mutationSequence = 0;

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

        const row = btn.closest<HTMLElement>(LINE_KEY_SELECTOR);
        const item = row === null ? null : readAnalyticsItem(row);
        const sequence = ++mutationSequence;
        await withLoading(btn, async () => {
            try {
                const response = await ajax<CartResponse>(
                    CartAction.Remove,
                    { cart_item_key: key },
                    { dedupe: true },
                );
                applyResponse(response, sequence);
                if (item !== null) {
                    emit('mino:cart:removed', {
                        productId: Number(item.item_id),
                        quantity: item.quantity,
                        name: item.item_name,
                        unitPrice: item.price,
                    });
                }
            } catch (err) {
                if (sequence === mutationSequence) emitCartErrorToast(err);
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

        const sequence = ++mutationSequence;
        await withLoading(btn, async () => {
            try {
                const response = await ajax<CartResponse>(
                    CartAction.BundleRemove,
                    { bundle_token: token },
                    { dedupe: true },
                );
                applyResponse(response, sequence);
            } catch (err) {
                if (sequence === mutationSequence) emitCartErrorToast(err);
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

        const sequence = ++mutationSequence;
        void ajax<CartResponse>(
            CartAction.Update,
            {
                cart_item_key: detail.key,
                quantity: detail.value,
            },
            { dedupe: true },
        )
            .then((response) => applyResponse(response, sequence))
            .catch((error: unknown) => {
                if (sequence === mutationSequence) emitCartErrorToast(error);
            });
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
