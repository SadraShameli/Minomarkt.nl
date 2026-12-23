import type { CartResponse, ToastMessage } from '~/scripts/types';

import {
    CART_PAGE_BODY_SELECTOR,
    CartAction,
    cartResponseSchema,
    ToastSource,
} from '~/scripts/types';

import { ajax, MinoApiError } from './api';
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

    showCartMessages(response);

    if (response.toast) {
        emit('mino:toast', withDish(response.toast, response));
    }
}

function showCartMessages({ messages = [] }: CartResponse): void {
    emit('mino:toasts:replaced', { messages, source: ToastSource.Cart });
}

function withDish(
    { link, ...toast }: ToastMessage,
    { addedItemKey, items }: CartResponse,
): ToastMessage {
    const isCartPage = document.querySelector(CART_PAGE_BODY_SELECTOR) !== null;
    const photo =
        toast.photo ??
        (addedItemKey
            ? items.find(({ key }) => key === addedItemKey)?.image
            : undefined);

    return {
        ...toast,
        ...(link && !isCartPage ? { link } : {}),
        ...(photo ? { photo } : {}),
    };
}

async function putBack(keys: readonly string[]): Promise<void> {
    try {
        const response = await ajax<CartResponse>(CartAction.Restore, {
            before_key: '',
            cart_item_keys: [...keys],
        });
        applyCartResponse(response, { updateCartPage: true });
        const item = response.items.find(({ key }) => keys.includes(key));
        if (item) {
            emit('mino:cart:restored', { item });
            emit('mino:cart:added', {
                name: item.name ?? '',
                productId: item.productId,
                quantity: item.qty ?? 1,
                unitPrice: item.unitPrice,
                variationId: item.variationId ?? 0,
            });
        }
    } catch (error) {
        emitCartErrorToast(error);
    }
}

export function emitCartErrorToast(error: unknown): void {
    if (error instanceof MinoApiError) {
        const parsed = cartResponseSchema.safeParse(error.payload);
        if (parsed.success && parsed.data.toast) {
            showCartMessages(parsed.data);
            emit('mino:toast', parsed.data.toast);
            return;
        }
    }
    emit('mino:toast', { type: 'error', message: window.MinoData.i18n.error });
}

on('mino:cart:undo', ({ keys }) => void putBack(keys));
on('mino:cart:synchronized', (response) =>
    applyCartResponse(response, { updateCartPage: true }),
);
