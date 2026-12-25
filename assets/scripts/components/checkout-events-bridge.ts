import { emit, MOTION_QUERY, on, Patience } from '~/scripts/utils';

type JQueryEventHandler = (event: unknown, ...args: unknown[]) => void;

interface MinoJQueryElement {
    on(eventName: string, handler: JQueryEventHandler): unknown;
    stop(clearQueue: boolean): unknown;
    trigger(eventName: string, extraParameters?: unknown[]): unknown;
    unblock?(): unknown;
}

interface MinoJQueryRequest {
    timeout?: number;
    url?: string;
}

interface MinoJQueryFactory {
    (target: Document | HTMLElement | string): MinoJQueryElement;
    ajaxPrefilter?: (limit: (request: MinoJQueryRequest) => void) => void;
    fx?: { off: boolean };
}

declare global {
    interface Window {
        jQuery?: MinoJQueryFactory;
    }
}

const BRIDGED_EVENTS = ['updated_checkout', 'checkout_error'] as const;
const UPDATE_EVENT = 'update_checkout';
const UPDATE_REQUEST = 'update_order_review';
const ORDER_REQUEST = 'wc-ajax=checkout';
const ACCEPTED = 'success';
const ABORTED = 'abort';
const TOO_SLOW = 'timeout';
const FORM_SELECTOR = 'form.checkout';
const PAYMENT_SELECTOR = '.woocommerce-checkout-payment';

let isOwnUpdate = false;

function bridgeEvent(
    element: MinoJQueryElement,
    name: (typeof BRIDGED_EVENTS)[number],
): void {
    element.on(name, (_event: unknown, ...args: unknown[]) => {
        document.dispatchEvent(new CustomEvent(name, { detail: args }));
    });
}

function textIn(value: unknown, name: string): string {
    const text: unknown =
        typeof value === 'object' && value !== null
            ? Reflect.get(value, name)
            : null;

    return typeof text === 'string' ? text : '';
}

function bridgeOrders(jQueryFactory: MinoJQueryFactory): void {
    jQueryFactory(document).on(
        'ajaxComplete',
        (_event: unknown, request: unknown, settings: unknown) => {
            if (textIn(settings, 'url').endsWith(ORDER_REQUEST)) {
                emit('mino:checkout:answered', {
                    isRefused:
                        textIn(
                            Reflect.get(Object(request), 'responseJSON'),
                            'result',
                        ) !== ACCEPTED,
                });
            }
        },
    );
}

function bridgeUpdates(jQueryFactory: MinoJQueryFactory): void {
    let isArrival = true;
    let isUpdated = false;
    jQueryFactory(document.body).on('updated_checkout', () => {
        isUpdated = true;
    });
    jQueryFactory(document.body).on(UPDATE_EVENT, () => {
        if (!isArrival && !isOwnUpdate) {
            emit('mino:checkout:updating', {});
        }
    });
    jQueryFactory(document).on(
        'ajaxComplete',
        (_event: unknown, request: unknown, settings: unknown) => {
            if (
                !textIn(settings, 'url').includes(UPDATE_REQUEST) ||
                textIn(request, 'statusText') === ABORTED
            ) {
                return;
            }

            const isFailed = !isUpdated;
            isArrival = false;
            isUpdated = false;
            if (isFailed) {
                jQueryFactory(PAYMENT_SELECTOR).unblock?.();
            }
            emit('mino:checkout:settled', {
                isFailed,
                isTooSlow: textIn(request, 'statusText') === TOO_SLOW,
            });
        },
    );
}

function init(): void {
    const jQueryFactory = window.jQuery;
    if (typeof jQueryFactory !== 'function') {
        return;
    }

    jQueryFactory.ajaxPrefilter?.((request) => {
        if (request.url?.includes(UPDATE_REQUEST)) {
            request.timeout = Patience.Usual;
        }
    });
    const body = jQueryFactory(document.body);
    BRIDGED_EVENTS.forEach((name) => bridgeEvent(body, name));
    bridgeUpdates(jQueryFactory);
    bridgeOrders(jQueryFactory);
}

if (document.readyState !== 'loading') {
    init();
} else {
    document.addEventListener('DOMContentLoaded', init);
}

export function updateWooCommerceCheckout(): Promise<void> {
    const jQueryFactory = window.jQuery;
    if (
        typeof jQueryFactory !== 'function' ||
        !document.querySelector(FORM_SELECTOR)
    ) {
        return Promise.resolve();
    }

    return new Promise((resolve) => {
        const stop = on('mino:checkout:settled', () => {
            stop();
            resolve();
        });
        isOwnUpdate = true;
        jQueryFactory(document.body).trigger(UPDATE_EVENT);
        isOwnUpdate = false;
    });
}

export function stopFoldingWithoutMotion(): void {
    const effects = window.jQuery?.fx;
    if (effects) {
        effects.off = !window.matchMedia(MOTION_QUERY).matches;
    }
}

export function stopWooCommerceScroll(): void {
    window.jQuery?.('html, body').stop(true);
}
