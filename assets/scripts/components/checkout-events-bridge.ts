type JQueryEventHandler = (event: unknown, ...args: unknown[]) => void;

interface MinoJQueryElement {
    on(eventName: string, handler: JQueryEventHandler): unknown;
    stop(clearQueue: boolean): unknown;
    trigger(eventName: string, extraParameters?: unknown[]): unknown;
}

type MinoJQueryFactory = (
    target: Document | HTMLElement | string,
) => MinoJQueryElement;

declare global {
    interface Window {
        jQuery?: MinoJQueryFactory;
    }
}

const BRIDGED_EVENTS = ['updated_checkout', 'checkout_error'] as const;

function bridgeEvent(
    element: MinoJQueryElement,
    name: (typeof BRIDGED_EVENTS)[number],
): void {
    element.on(name, (_event: unknown, ...args: unknown[]) => {
        document.dispatchEvent(new CustomEvent(name, { detail: args }));
    });
}

function init(): void {
    const jQueryFactory = window.jQuery;
    if (typeof jQueryFactory !== 'function') {
        return;
    }

    const body = jQueryFactory(document.body);
    BRIDGED_EVENTS.forEach((name) => bridgeEvent(body, name));
}

if (document.readyState !== 'loading') {
    init();
} else {
    document.addEventListener('DOMContentLoaded', init);
}

export function triggerWooCommerceCheckoutUpdate(): void {
    const jQueryFactory = window.jQuery;
    if (typeof jQueryFactory !== 'function') {
        return;
    }

    jQueryFactory(document.body).trigger('update_checkout');
}

export function stopWooCommerceScroll(): void {
    window.jQuery?.('html, body').stop(true);
}
