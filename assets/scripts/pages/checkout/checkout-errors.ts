import { stopWooCommerceScroll } from '~/scripts/components/checkout-events-bridge';
import { type MinoToastType, ToastSource, ToastType } from '~/scripts/types';
import { emit, MOTION_QUERY } from '~/scripts/utils';

import { explain, hasMessage, rowOf } from './field-message';

enum ErrorSelector {
    Field = 'input, select, textarea',
    Invalid = ':is(input, select, textarea)[aria-invalid="true"]:not(:disabled)',
    ItemOfField = 'li[data-id]',
    NoticeGroup = '.woocommerce-NoticeGroup',
    NoticeText = 'li, .mino-notice__message, .woocommerce-error',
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

function typeOf(text: Element): MinoToastType {
    if (text.closest('.mino-notice--success')) {
        return ToastType.Success;
    }

    return text.closest('.mino-notice--info')
        ? ToastType.Info
        : ToastType.Error;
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
    public constructor(private readonly form: HTMLFormElement) {}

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
        this.showFirstMistake();
    }

    private showFirstMistake(): void {
        const mistake = this.form.querySelector<HTMLElement>(
            ErrorSelector.Invalid,
        );
        if (mistake) {
            bringIntoView(mistake);
        }
    }

    private report(): void {
        this.collectRefusals();
        this.forgetUnexplained();
        this.showFirstMistake();
    }

    private collectRefusals(): boolean {
        const groups = [
            ...this.form.querySelectorAll<HTMLElement>(
                ErrorSelector.NoticeGroup,
            ),
        ];
        if (groups.length === 0) {
            return false;
        }

        const texts = groups
            .flatMap((group) => [
                ...group.querySelectorAll<HTMLElement>(
                    ErrorSelector.NoticeText,
                ),
            ])
            .filter((text) => !this.isUnderField(text))
            .filter(({ textContent }) => textContent.trim() !== '');
        const messages = [
            ToastType.Success,
            ToastType.Info,
            ToastType.Error,
        ].flatMap((type) => {
            const own = texts.filter((text) => typeOf(text) === type);

            return own.length === 0
                ? []
                : [
                      {
                          lines: [
                              ...new Set(
                                  own.map(({ innerHTML }) => innerHTML.trim()),
                              ),
                          ],
                          message: own
                              .map(({ textContent }) => textContent.trim())
                              .join(' '),
                          type,
                      },
                  ];
        });
        groups.forEach((group) => group.remove());
        emit('mino:toasts:replaced', {
            messages,
            source: ToastSource.Checkout,
        });

        return true;
    }

    private isUnderField(text: HTMLElement): boolean {
        const field = text.matches(ErrorSelector.ItemOfField)
            ? document.getElementById(text.dataset.id ?? '')
            : null;

        return field !== null && hasMessage(field);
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
