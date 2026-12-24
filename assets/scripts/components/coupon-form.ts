import { CartAction, ToastSource } from '~/scripts/types';
import {
    ajax,
    coverCart,
    emit,
    failureText,
    fold,
    holdPress,
    withLoading,
    Outcome,
} from '~/scripts/utils';

import { announceTotals } from './cart-status';
import { updateWooCommerceCheckout } from './checkout-events-bridge';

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
const LIST_SELECTOR = '[data-mino-coupon-list]';
const WAITING_SELECTOR = '[data-mino-coupon-waiting]';
const DISCOUNT_LINE_SELECTOR = '[data-mino-coupon-discount-line]';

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
    const list = container.querySelector<HTMLElement>(LIST_SELECTOR);
    const line = discountLine();
    const discountAmount = document.querySelector<HTMLElement>(
        '[data-mino-coupon-discount-amount]',
    );

    if (list) {
        list.hidden = data.coupons.length === 0;
        list.innerHTML = data.couponsHtml;
    }
    if (line) {
        line.hidden = !data.discountHtml;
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

function glide(
    box: HTMLElement | null,
    opens: boolean,
    settle?: () => void,
): void {
    if (box && box.hidden === opens) {
        fold({
            box,
            opens,
            settle,
            show: (visible) => {
                box.hidden = !visible;
            },
        });
    }
}

function discountLine(): HTMLElement | null {
    return document.querySelector<HTMLElement>(DISCOUNT_LINE_SELECTOR);
}

function waitingTag(container: HTMLElement): HTMLElement | null {
    const list = container.querySelector<HTMLElement>(LIST_SELECTOR);
    const template =
        container.querySelector<HTMLTemplateElement>(WAITING_SELECTOR);
    const tag = template
        ? document.importNode(template.content, true).firstElementChild
        : null;
    if (!list || !(tag instanceof HTMLElement)) {
        return null;
    }
    tag.hidden = !list.hidden;
    list.append(tag);

    return tag;
}

function makeRoom(container: HTMLElement): () => void {
    const list = container.querySelector<HTMLElement>(LIST_SELECTOR);
    const line = discountLine();
    const wasHidden = line?.hidden ?? true;
    const tag = waitingTag(container);
    const isFirst = list?.hidden === true;
    glide(isFirst ? list : tag, true);
    glide(line, true);

    return () => {
        glide(isFirst ? list : tag, false, () => tag?.remove());
        if (wasHidden) {
            glide(line, false);
        }
    };
}

function closeRoom(container: HTMLElement, code: string): () => void {
    const list = container.querySelector<HTMLElement>(LIST_SELECTOR);
    const tag =
        list
            ?.querySelector(`[data-mino-coupon-remove="${CSS.escape(code)}"]`)
            ?.closest('li') ?? null;
    const isLast = list?.childElementCount === 1;
    const line = isLast ? discountLine() : null;
    const box = isLast ? list : tag;
    glide(box, false);
    glide(line, false);

    return () => {
        glide(box, true);
        glide(line, true);
    };
}

async function change(
    container: HTMLElement,
    action: CouponAction,
    code: string,
): Promise<string | null> {
    const skeleton = coverCart(action);
    const restoreRoom =
        action === CartAction.CouponApply
            ? makeRoom(container)
            : closeRoom(container, code);
    try {
        const { data, success } = await ajax<CouponEnvelope>(action, { code });
        await skeleton.shown;
        if (!success) {
            restoreRoom();
            await skeleton.end();

            return data.message ?? window.MinoData.i18n.error;
        }

        if (isCouponResponse(data)) {
            updateDOM(container, data);
        }
        emit('mino:coupon:updated', {});
        await updateWooCommerceCheckout();
        await skeleton.end();
        announceTotals(window.MinoData.i18n.cartUpdated);

        return null;
    } catch (error) {
        restoreRoom();
        await skeleton.end();

        return failureText(error);
    }
}

const busy = new WeakSet<HTMLElement>();

async function once(
    container: HTMLElement,
    run: () => Promise<void>,
): Promise<void> {
    if (busy.has(container)) {
        return;
    }
    busy.add(container);
    const releasePress = holdPress();
    try {
        await run();
    } finally {
        busy.delete(container);
        releasePress();
    }
}

async function apply(
    container: HTMLElement,
    code: string,
    button: HTMLElement,
): Promise<boolean> {
    const hadFocus = document.activeElement === button;
    clearError(container);
    const message = await withLoading(
        button,
        () => change(container, CartAction.CouponApply, code),
        {
            outcomeOf: (refusal) =>
                refusal === null ? Outcome.Done : Outcome.Left,
        },
    );
    if (hadFocus) {
        (button.isConnected
            ? button
            : (document.querySelector<HTMLElement>(LOYALTY_SUMMARY_SELECTOR) ??
              getInput(container))
        )?.focus({ preventScroll: true });
    }
    if (message !== null) {
        emit('mino:coupon:rejected', {});
        showError(container, message);

        return false;
    }
    emit('mino:coupon:applied', {});

    return true;
}

async function applyTyped(container: HTMLElement): Promise<void> {
    const input = getInput(container);
    const button = container.querySelector<HTMLElement>(APPLY_SELECTOR);
    if (!input || !button) {
        return;
    }

    const code = input.value.trim();
    if (!code) {
        showError(container, window.MinoData.i18n.couponMissing);
        input.focus({ preventScroll: true });

        return;
    }

    if (await apply(container, code, button)) {
        input.value = '';
    }
}

async function remove(
    container: HTMLElement,
    code: string,
    button: HTMLElement,
): Promise<void> {
    const hadFocus = document.activeElement === button;
    const message = await change(container, CartAction.CouponRemove, code);
    if (hadFocus) {
        (button.isConnected
            ? button
            : container.querySelector<HTMLElement>(APPLY_SELECTOR)
        )?.focus({ preventScroll: true });
    }
    if (message !== null) {
        emit('mino:toast', {
            message,
            source: ToastSource.CartChange,
            type: 'error',
        });
    }
}

document.addEventListener('click', ({ target }) => {
    if (!(target instanceof Element)) {
        return;
    }

    const applyButton = target.closest(APPLY_SELECTOR);
    const removeButton = target.closest<HTMLElement>(REMOVE_SELECTOR);
    const loyaltyButton = target.closest<HTMLElement>(LOYALTY_SELECTOR);
    const container =
        target.closest<HTMLElement>(CONTAINER_SELECTOR) ??
        (loyaltyButton
            ? document.querySelector<HTMLElement>(CONTAINER_SELECTOR)
            : null);
    const code =
        removeButton?.dataset.minoCouponRemove ??
        loyaltyButton?.dataset.minoLoyaltyApply ??
        '';
    if (!container) {
        return;
    }

    if (applyButton) {
        void once(container, () => applyTyped(container));
    } else if (removeButton && code) {
        void once(container, () => remove(container, code, removeButton));
    } else if (loyaltyButton && code) {
        void once(container, async () => {
            await apply(container, code, loyaltyButton);
        });
    }
});

document.addEventListener('keydown', (event) => {
    const input =
        event.key === 'Enter' && event.target instanceof Element
            ? event.target.closest(INPUT_SELECTOR)
            : null;
    const container = input?.closest<HTMLElement>(CONTAINER_SELECTOR);
    if (!container) {
        return;
    }

    event.preventDefault();
    void once(container, () => applyTyped(container));
});
