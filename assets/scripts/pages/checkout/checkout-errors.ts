import { stopWooCommerceScroll } from '~/scripts/components/checkout-events-bridge';
import { MOTION_QUERY } from '~/scripts/utils';

import { explain, hasMessage, rowOf } from './field-message';

enum ErrorSelector {
    Field = 'input, select, textarea',
    Invalid = ':is(input, select, textarea)[aria-invalid="true"]:not(:disabled)',
    ItemOfField = 'li[data-id]',
    Notices = '[data-mino-checkout-notices]',
    NoticeError = '.mino-notice--error',
    NoticeGroup = '.woocommerce-NoticeGroup',
    NoticeText = 'li, .mino-notice__message, .woocommerce-error',
    Refusal = '[data-mino-checkout-refusal]',
}

const INVALID_CLASSES = [
    'woocommerce-invalid',
    'woocommerce-invalid-required-field',
    'woocommerce-invalid-phone',
];
const PHONE = 'billing_phone';
const FEWEST_PHONE_DIGITS = 9;
const PHONE_CHARACTERS = /^\+?[\d\s().\-/]+$/;

type Field = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;

function isPossiblePhone(value: string): boolean {
    return (
        PHONE_CHARACTERS.test(value) &&
        value.replace(/\D/g, '').length >= FEWEST_PHONE_DIGITS
    );
}

function unmark(field: Element): void {
    field.removeAttribute('aria-invalid');
    field.removeAttribute('aria-describedby');
    rowOf(field)?.classList.remove(...INVALID_CLASSES);
}

function bringIntoView(element: HTMLElement): void {
    element.focus({ preventScroll: true });
    element.scrollIntoView({
        behavior: window.matchMedia(MOTION_QUERY).matches
            ? 'smooth'
            : 'instant',
        block: 'center',
    });
}

export class CheckoutErrors {
    public constructor(
        private readonly root: HTMLElement,
        private readonly form: HTMLFormElement,
    ) {}

    public watch(): void {
        document.addEventListener('checkout_error', () => {
            stopWooCommerceScroll();
            window.setTimeout(() => this.report());
        });
        document.addEventListener('updated_checkout', () => {
            if (this.collectRefusals()) {
                stopWooCommerceScroll();
            }
            this.forgetUnexplained();
        });
        for (const type of ['focusout', 'change']) {
            document.addEventListener(type, ({ target }) => {
                if (target instanceof Element && this.form.contains(target)) {
                    this.settle(target);
                }
            });
        }
        this.showArrivalError();
    }

    private showArrivalError(): void {
        const arrival =
            this.form.querySelector<HTMLElement>(ErrorSelector.Invalid) ??
            this.root.querySelector<HTMLElement>(
                `${ErrorSelector.Notices} ${ErrorSelector.NoticeError}`,
            );
        if (arrival?.matches(ErrorSelector.NoticeError)) {
            arrival.tabIndex = -1;
        }
        if (arrival) {
            bringIntoView(arrival);
        }
    }

    private report(): void {
        const hasRefusal = this.collectRefusals();
        this.forgetUnexplained();

        const target =
            this.form.querySelector<HTMLElement>(ErrorSelector.Invalid) ??
            (hasRefusal
                ? this.form.querySelector<HTMLElement>(ErrorSelector.Refusal)
                : null);
        if (target) {
            bringIntoView(target);
        }
    }

    private collectRefusals(): boolean {
        const place = this.form.querySelector<HTMLElement>(
            ErrorSelector.Refusal,
        );
        const group = [
            ...this.form.querySelectorAll<HTMLElement>(
                ErrorSelector.NoticeGroup,
            ),
        ].find((candidate) => !place?.contains(candidate));
        if (!place || !group) {
            return false;
        }

        for (const item of group.querySelectorAll<HTMLElement>(
            ErrorSelector.ItemOfField,
        )) {
            const field = document.getElementById(item.dataset.id ?? '');
            if (field && hasMessage(field)) {
                item.remove();
            }
        }
        const hasText = group.querySelector(ErrorSelector.NoticeText) !== null;
        place.replaceChildren(...(hasText ? [group] : []));
        if (!hasText) {
            group.remove();
        }

        return hasText;
    }

    private forgetUnexplained(): void {
        this.form.querySelectorAll(ErrorSelector.Invalid).forEach((field) => {
            if (!hasMessage(field)) {
                unmark(field);
            }
        });
    }

    private settle(field: Element): void {
        if (!field.matches(ErrorSelector.Field) || hasMessage(field)) {
            return;
        }

        const { id, value } = field as Field;
        if (
            id === PHONE &&
            value.trim() !== '' &&
            !isPossiblePhone(value.trim())
        ) {
            explain(field, this.form.dataset.minoPhoneMessage ?? '');
        } else if (field.getAttribute('aria-invalid') === 'true') {
            unmark(field);
        }
    }
}
