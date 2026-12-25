import type { BrowserContext, Request } from '@playwright/test';

const READING = new Set(['GET', 'HEAD']);
const CHANGING_PARAMETERS = [
    'action',
    'add-to-cart',
    'apply_coupon',
    'cancel_order',
    'pay_for_order',
    'remove_item',
    'wc-ajax',
] as const;
const AJAX_PATH = '/wp-admin/admin-ajax.php';
const AJAX_ACTION = /name="action"\r?\n\r?\n([^\r\n]*)/g;
const ALLOWED_ACTIONS = new Set([
    'mino_bundle_configure',
    'mino_cart_add',
    'mino_cart_get',
    'mino_nonce',
    'mino_quick_view',
]);
const CHECKOUT_REFRESH = '?wc-ajax=update_order_review';
const ORDER_WINDOW_FORM = '[data-mino-quick-view-form]';

export class Lock {
    public readonly refused: string[] = [];

    private constructor(private readonly origin: string) {}

    public static async on(
        context: BrowserContext,
        origin: string,
    ): Promise<Lock> {
        const lock = new Lock(origin);
        await context.route('**/*', async (route) => {
            const request = route.request();
            if (lock.allows(request)) {
                await route.fallback();
            } else {
                lock.refused.push(request.url());
                await route.abort('blockedbyclient');
            }
        });
        await context.addInitScript((allowedForm) => {
            const refuse = (event: SubmitEvent): void => {
                const { target } = event;
                if (
                    target instanceof HTMLFormElement &&
                    !target.matches(allowedForm)
                ) {
                    event.preventDefault();
                    event.stopImmediatePropagation();
                }
            };
            window.addEventListener('submit', refuse, { capture: true });
            HTMLFormElement.prototype.submit = (): void => undefined;
        }, ORDER_WINDOW_FORM);

        return lock;
    }

    public explains(fault: string): boolean {
        return this.refused.some((url) => fault.includes(url));
    }

    private allows(request: Request): boolean {
        const url = new URL(request.url());
        if (url.protocol === 'data:' || url.protocol === 'blob:') {
            return true;
        }
        if (url.origin !== this.origin) {
            return false;
        }
        if (READING.has(request.method())) {
            return !CHANGING_PARAMETERS.some((name) =>
                url.searchParams.has(name),
            );
        }

        return (
            request.method() === 'POST' &&
            (this.refreshesCheckout(url) || this.asksForCart(url, request))
        );
    }

    private refreshesCheckout({ pathname, search }: URL): boolean {
        return pathname === '/' && search === CHECKOUT_REFRESH;
    }

    private asksForCart({ pathname, search }: URL, request: Request): boolean {
        const actions = [
            ...(request.postData() ?? '').matchAll(AJAX_ACTION),
        ].map(([, action]) => action ?? '');

        return (
            pathname === AJAX_PATH &&
            search === '' &&
            actions.length === 1 &&
            actions.every((action) => ALLOWED_ACTIONS.has(action))
        );
    }
}
