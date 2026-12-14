import type { CartResponse } from '~/scripts/types';

import { CART_PAGE_BODY_SELECTOR, cartResponseSchema } from '~/scripts/types';

import { MinoApiError } from './api';
import { emit, on } from './events';

interface ApplyCartResponseOptions {
    updateCartPage?: boolean;
}

const CART_COUNT_SELECTOR = '[data-cart-count]';

export function applyCartResponse(
    response: CartResponse,
    options: ApplyCartResponseOptions = {},
): void {
    document
        .querySelectorAll<HTMLElement>(CART_COUNT_SELECTOR)
        .forEach((node) => {
            node.textContent = String(response.cartCount);
            node.dataset.cartCount = String(response.cartCount);
            node.hidden = response.cartCount <= 0;
        });

    if (options.updateCartPage) {
        const body = document.querySelector<HTMLElement>(
            CART_PAGE_BODY_SELECTOR,
        );
        if (body && response.cartPageHtml) {
            body.innerHTML = response.cartPageHtml;
        }
    }

    emit('mino:cart:updated', {
        count: response.cartCount,
        totalHtml: response.cartTotalHtml,
    });
    emit('mino:cart:responded', response);

    if (response.toast) {
        emit('mino:toast', response.toast);
    }
}

export function emitCartErrorToast(error: unknown): void {
    if (error instanceof MinoApiError) {
        const parsed = cartResponseSchema.safeParse(error.payload);
        if (parsed.success && parsed.data.toast) {
            emit('mino:toast', parsed.data.toast);
            return;
        }
    }
    emit('mino:toast', { type: 'error', message: window.MinoData.i18n.error });
}

on('mino:cart:synchronized', (response) =>
    applyCartResponse(response, { updateCartPage: true }),
);
