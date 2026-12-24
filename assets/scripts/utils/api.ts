import type { CartResponse } from '~/scripts/types';

import {
    CART_PAGE_BODY_SELECTOR,
    CartAction,
    CartActionPolicy,
    cartResponseSchema,
    ToastSource,
} from '~/scripts/types';

import { MinoCache } from './cache';
import { CartMutationQueue } from './cart-mutation-queue';
import { coverCart } from './cart-skeleton';
import { CartWork } from './cart-work';
import { emit } from './events';
import { forgetFailures } from './failures';
import { Patience, requestJson } from './request';

export class MinoApiError extends Error {
    constructor(
        message: string,
        public status: number,
        public payload: unknown,
    ) {
        super(message);
        this.name = 'MinoApiError';
    }
}

interface ApiOptions {
    dedupe?: boolean;
}

const NonceFailureCode = {
    Ajax: 'invalid_nonce',
    RestCookie: 'rest_cookie_invalid_nonce',
} as const;

interface NonceResponse {
    ok: true;
    nonce: string;
}

const NONCE_ACTION = 'mino_nonce';
const NONCE_FAILURE_STATUS = 403;

const dedupeCache = new MinoCache<unknown>({ namespace: 'api-dedupe' });
const nonceRefreshCache = new MinoCache<string>({ namespace: 'api-nonce' });
const cartMutations = new CartMutationQueue(async () => {
    const response = await doAjax<CartResponse>(CartAction.Get, {});
    emit('mino:cart:synchronized', response);
});
const nonceFailureCodes: readonly unknown[] = Object.values(NonceFailureCode);

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
}

function isNonceFailure(status: number, payload: unknown): boolean {
    return (
        status === NONCE_FAILURE_STATUS &&
        isRecord(payload) &&
        (nonceFailureCodes.includes(payload['error']) ||
            nonceFailureCodes.includes(payload['code']))
    );
}

function isNonceResponse(payload: unknown): payload is NonceResponse {
    return (
        isRecord(payload) &&
        payload['ok'] === true &&
        typeof payload['nonce'] === 'string' &&
        payload['nonce'] !== ''
    );
}

async function requestNonce(): Promise<string> {
    const form = new FormData();
    form.append('action', NONCE_ACTION);

    const { payload, response } = await requestJson(window.MinoData.ajaxUrl, {
        method: 'POST',
        credentials: 'same-origin',
        body: form,
    });

    if (!response.ok || !isNonceResponse(payload)) {
        throw new MinoApiError(
            `mino-ajax ${NONCE_ACTION} failed`,
            response.status,
            payload,
        );
    }

    window.MinoData.nonces.mino = payload.nonce;

    return payload.nonce;
}

function refreshNonce(): Promise<string> {
    return nonceRefreshCache.dedupe(NONCE_ACTION, requestNonce);
}

async function shouldRetryWithFreshNonce(
    retried: boolean,
    status: number,
    payload: unknown,
): Promise<boolean> {
    if (retried || !isNonceFailure(status, payload)) {
        return false;
    }

    try {
        await refreshNonce();
        return true;
    } catch {
        return false;
    }
}

async function changeCart<T>(
    action: CartAction,
    rowKey: string,
    workName: string,
    request: () => Promise<T>,
): Promise<T> {
    const skeleton = coverCart(action, rowKey);
    const finish = CartWork.begin(workName);
    try {
        const result = await cartMutations.run(request);
        const isRefused = isRecord(result) && result['success'] === false;
        finish(isRefused);
        if (!isRefused) {
            forgetFailures(ToastSource.CartChange);
        }
        window.setTimeout(() => void skeleton.end());

        return result;
    } catch (error) {
        finish(true);
        await skeleton.end();
        throw error;
    }
}

export function refreshCart(): Promise<void> {
    return cartMutations.refreshNow();
}

export async function ajax<T>(
    action: string,
    body: Record<
        string,
        string | number | string[] | Record<string, string>
    > = {},
    opts: ApiOptions = {},
): Promise<T> {
    if (CartActionPolicy.mutates(action)) {
        const key = body['cart_item_key'] ?? body['bundle_token'];
        const rowKey = typeof key === 'string' ? key : '';
        const added = body['product_id'] ?? body['bundle_id'] ?? body['code'];

        return changeCart(
            action,
            rowKey,
            rowKey || `${action}:${String(added ?? '')}`,
            () => doAjax<T>(action, body),
        );
    }

    if (opts.dedupe) {
        return dedupeCache.dedupe(
            `ajax:${action}:${JSON.stringify(body)}`,
            () => doAjax<T>(action, body),
        ) as Promise<T>;
    }

    return doAjax<T>(action, body);
}

async function doAjax<T>(
    action: string,
    body: Record<string, string | number | string[] | Record<string, string>>,
    retried = false,
): Promise<T> {
    const data = window.MinoData;
    const form = new FormData();
    form.append('action', action);
    form.append('_wpnonce', data.nonces.mino);
    if (
        CartActionPolicy.returnsCart(action) &&
        !document.querySelector(CART_PAGE_BODY_SELECTOR)
    ) {
        form.append('mino_cart_response', 'summary');
    }

    for (const [key, value] of Object.entries(body)) {
        if (Array.isArray(value)) {
            value.forEach((v, i) => form.append(`${key}[${i}]`, String(v)));
        } else if (typeof value === 'object' && value !== null) {
            for (const [k, v] of Object.entries(value)) {
                form.append(`${key}[${k}]`, String(v));
            }
        } else {
            form.append(key, String(value));
        }
    }

    const { payload, response } = await requestJson(data.ajaxUrl, {
        method: 'POST',
        credentials: 'same-origin',
        body: form,
        keepalive: CartActionPolicy.mutates(action),
        patience:
            action === String(CartAction.Get) ? Patience.Quiet : Patience.Usual,
    });

    if (!response.ok || (isRecord(payload) && payload['ok'] === false)) {
        if (
            await shouldRetryWithFreshNonce(retried, response.status, payload)
        ) {
            return doAjax<T>(action, body, true);
        }

        throw new MinoApiError(
            `mino-ajax ${action} failed`,
            response.status,
            payload,
        );
    }

    if (CartActionPolicy.returnsCart(action)) {
        cartResponseSchema.parse(payload);
    }

    return payload as T;
}

export async function rest<T>(
    path: string,
    options: {
        method?: string;
        body?: unknown;
        query?: Record<string, string | number>;
    } = {},
    opts: ApiOptions = {},
): Promise<T> {
    if (opts.dedupe) {
        const method = options.method ?? 'GET';
        return dedupeCache.dedupe(
            `rest:${method}:${path}:${JSON.stringify(options.body ?? null)}:${JSON.stringify(options.query ?? null)}`,
            () => doRest<T>(path, options),
        ) as Promise<T>;
    }

    return doRest<T>(path, options);
}

async function doRest<T>(
    path: string,
    options: {
        method?: string;
        body?: unknown;
        query?: Record<string, string | number>;
    },
    retried = false,
): Promise<T> {
    const data = window.MinoData;
    const url = new URL(data.restRoot + path.replace(/^\//, ''));

    if (options.query) {
        for (const [k, v] of Object.entries(options.query)) {
            url.searchParams.set(k, String(v));
        }
    }

    const { payload, response } = await requestJson(url, {
        method: options.method ?? 'GET',
        credentials: 'same-origin',
        headers: {
            'Content-Type': 'application/json',
            'X-WP-Nonce': data.nonces.mino,
        },
        body:
            options.body !== undefined
                ? JSON.stringify(options.body)
                : undefined,
    });

    if (!response.ok) {
        if (
            await shouldRetryWithFreshNonce(retried, response.status, payload)
        ) {
            return doRest<T>(path, options, true);
        }

        throw new MinoApiError(
            `mino-rest ${path} failed`,
            response.status,
            payload,
        );
    }

    return payload as T;
}
