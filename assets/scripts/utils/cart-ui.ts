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
        emit('mino:cart:received', response);
    }

    emit('mino:cart:updated', {
        count: response.cartCount,
        totalHtml: response.cartTotalHtml,
    });

    if (response.toast) {
        const { message, type } = response.toast;
        const isCartPage =
            document.querySelector(CART_PAGE_BODY_SELECTOR) !== null;
        emit('mino:toast', isCartPage ? { message, type } : response.toast);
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
