import { CartAction } from '~/scripts/types';
import { ajax, emit } from '~/scripts/utils';

import { triggerWooCommerceCheckoutUpdate } from './checkout-events-bridge';

interface CouponItem {
    code: string;
    label: string;
    discountHtml: string;
}

interface CouponResponse {
    coupons: CouponItem[];
    couponsHtml: string;
    discountHtml: string;
    totalHtml: string;
    taxLinesHtml: string;
    loyaltyHtml: string;
}

type CouponAction = CartAction.CouponApply | CartAction.CouponRemove;

interface CouponEnvelope {
    success: boolean;
    data: Partial<CouponResponse> & { message?: string };
}

function isCouponResponse(
    data: CouponEnvelope['data'],
): data is CouponResponse & { message?: string } {
    return (
        Array.isArray(data.coupons) &&
        typeof data.couponsHtml === 'string' &&
        typeof data.totalHtml === 'string' &&
        typeof data.loyaltyHtml === 'string' &&
        typeof data.taxLinesHtml === 'string'
    );
}

const CONTAINER_SELECTOR = '[data-mino-coupon]';
const INPUT_SELECTOR = '[data-mino-coupon-input]';
const APPLY_SELECTOR = '[data-mino-coupon-apply]';
const REMOVE_SELECTOR = '[data-mino-coupon-remove]';
const LOYALTY_SELECTOR = '[data-mino-loyalty-apply]';
const LOYALTY_SUMMARY_SELECTOR = '[data-mino-loyalty-summary]';
const SUMMARY_SELECTOR = '[data-mino-summary]';
const TAX_LINE_SELECTOR = '[data-mino-tax-line]';
const SUMMARY_TOTAL_SELECTOR = '[data-mino-summary-total]';

function getInput(container: HTMLElement): HTMLInputElement | null {
    return container.querySelector<HTMLInputElement>(INPUT_SELECTOR);
}

function showError(container: HTMLElement, msg: string): void {
    const errorEl = container.querySelector<HTMLElement>(
        '[data-mino-coupon-error]',
    );
    if (errorEl) {
        errorEl.textContent = msg;
        errorEl.hidden = false;
    }
    const input = getInput(container);
    input?.classList.add('is-error');
    input?.setAttribute('aria-invalid', 'true');
}

function clearError(container: HTMLElement): void {
    const errorEl = container.querySelector<HTMLElement>(
        '[data-mino-coupon-error]',
    );
    if (errorEl) {
        errorEl.hidden = true;
        errorEl.textContent = '';
    }
    const input = getInput(container);
    input?.classList.remove('is-error');
    input?.removeAttribute('aria-invalid');
}

function isBusy(container: HTMLElement): boolean {
    return container.getAttribute('aria-busy') === 'true';
}

function setLoading(container: HTMLElement, on: boolean): void {
    if (on) {
        container.setAttribute('aria-busy', 'true');
    } else {
        container.removeAttribute('aria-busy');
    }
}

function replaceLoyaltySummaries(container: HTMLElement, html: string): void {
    const template = document.createElement('template');
    template.innerHTML = html.trim();
    const next = template.content.querySelector<HTMLElement>(
        LOYALTY_SUMMARY_SELECTOR,
    );

    document
        .querySelectorAll<HTMLElement>(LOYALTY_SUMMARY_SELECTOR)
        .forEach((el) => {
            const hadFocus = el.contains(document.activeElement);

            if (!next) {
                el.remove();
                if (hadFocus)
                    getInput(container)?.focus({ preventScroll: true });
                return;
            }

            el.className = next.className;
            el.replaceChildren(...Array.from(next.cloneNode(true).childNodes));
            if (hadFocus) el.focus({ preventScroll: true });
        });
}

function replaceTaxLines(html: string): void {
    document
        .querySelectorAll<HTMLElement>(SUMMARY_SELECTOR)
        .forEach((summary) => {
            const totalLine = summary.querySelector<HTMLElement>(
                SUMMARY_TOTAL_SELECTOR,
            );
            if (!totalLine) {
                return;
            }

            summary
                .querySelectorAll<HTMLElement>(TAX_LINE_SELECTOR)
                .forEach((line) => line.remove());
            totalLine.insertAdjacentHTML('beforebegin', html);
        });
}

function updateDOM(container: HTMLElement, data: CouponResponse): void {
    const list = container.querySelector<HTMLElement>(
        '[data-mino-coupon-list]',
    );
    const discountLine = document.querySelector<HTMLElement>(
        '[data-mino-coupon-discount-line]',
    );
    const discountAmount = document.querySelector<HTMLElement>(
        '[data-mino-coupon-discount-amount]',
    );

    if (list) {
        const hadFocus = list.contains(document.activeElement);
        list.hidden = data.coupons.length === 0;
        list.innerHTML = data.couponsHtml;
        if (hadFocus) {
            container
                .querySelector<HTMLElement>(APPLY_SELECTOR)
                ?.focus({ preventScroll: true });
        }
    }
    if (discountLine) {
        discountLine.hidden = !data.discountHtml;
        if (discountAmount) discountAmount.innerHTML = data.discountHtml;
    }
    document
        .querySelectorAll<HTMLElement>('[data-mino-cart-total]')
        .forEach((el) => {
            el.innerHTML = data.totalHtml;
        });
    replaceTaxLines(data.taxLinesHtml);
    replaceLoyaltySummaries(container, data.loyaltyHtml);
}

async function post(
    action: CouponAction,
    code: string,
): Promise<CouponEnvelope> {
    return ajax<CouponEnvelope>(action, { code });
}

async function applyAction(
    container: HTMLElement,
    code: string,
    clearInput: boolean,
): Promise<void> {
    if (isBusy(container)) {
        return;
    }
    clearError(container);
    setLoading(container, true);
    try {
        const json = await post(CartAction.CouponApply, code);
        if (isCouponResponse(json.data)) {
            updateDOM(container, json.data);
        }
        if (!json.success) {
            emit('mino:coupon:rejected', {});
            showError(
                container,
                json.data?.message ?? window.MinoData.i18n.error,
            );
        } else {
            emit('mino:coupon:applied', {});
            emit('mino:coupon:updated', {});
            if (clearInput) {
                const input = getInput(container);
                if (input) input.value = '';
            }
            triggerWooCommerceCheckoutUpdate();
        }
    } catch {
        showError(container, window.MinoData.i18n.error);
    }
    setLoading(container, false);
}

async function removeAction(
    container: HTMLElement,
    code: string,
): Promise<void> {
    try {
        const json = await post(CartAction.CouponRemove, code);
        if (isCouponResponse(json.data)) {
            updateDOM(container, json.data);
        }
        if (json.success) {
            emit('mino:coupon:updated', {});
            triggerWooCommerceCheckoutUpdate();
            return;
        }
        emit('mino:toast', {
            type: 'error',
            message: json.data?.message ?? window.MinoData.i18n.error,
        });
    } catch {
        emit('mino:toast', {
            type: 'error',
            message: window.MinoData.i18n.error,
        });
    }
}

function onApplyClick(button: HTMLElement): void {
    const container = button.closest<HTMLElement>(CONTAINER_SELECTOR);
    if (!container) {
        return;
    }

    const code = getInput(container)?.value.trim() ?? '';
    if (!code) {
        showError(container, 'Voer een kortingscode in.');
        getInput(container)?.focus({ preventScroll: true });
        return;
    }

    void applyAction(container, code, true);
}

function onRemoveClick(button: HTMLElement): void {
    const container = button.closest<HTMLElement>(CONTAINER_SELECTOR);
    const code = button.getAttribute('data-mino-coupon-remove') ?? '';
    if (container && code) {
        void removeAction(container, code);
    }
}

function onLoyaltyClick(button: HTMLElement): void {
    const code = button.dataset.minoLoyaltyApply ?? '';
    const container = document.querySelector<HTMLElement>(CONTAINER_SELECTOR);
    if (!container || !code) {
        return;
    }

    void applyAction(container, code, false);
}

document.addEventListener('click', (event) => {
    const target = event.target as HTMLElement | null;
    if (!target) {
        return;
    }

    const applyButton = target.closest<HTMLElement>(APPLY_SELECTOR);
    if (applyButton) {
        onApplyClick(applyButton);
        return;
    }

    const removeButton = target.closest<HTMLElement>(REMOVE_SELECTOR);
    if (removeButton) {
        onRemoveClick(removeButton);
        return;
    }

    const loyaltyButton = target.closest<HTMLElement>(LOYALTY_SELECTOR);
    if (loyaltyButton) {
        onLoyaltyClick(loyaltyButton);
    }
});

document.addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') {
        return;
    }

    const target = event.target as HTMLElement | null;
    const input = target?.closest<HTMLInputElement>(INPUT_SELECTOR);
    const container = input?.closest<HTMLElement>(CONTAINER_SELECTOR);
    if (!input || !container) {
        return;
    }

    event.preventDefault();
    const code = input.value.trim();
    if (code) {
        void applyAction(container, code, true);
    }
});
