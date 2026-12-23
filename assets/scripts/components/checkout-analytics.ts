import {
    Ga4Event,
    on,
    pushEcommerce,
    pushEvent,
    readAnalyticsBasket,
} from '~/scripts/utils';

enum CheckoutSelector {
    Basket = '[data-mino-analytics-basket]',
    Form = 'form.checkout',
    SelectedPayment = 'input[name="payment_method"]:checked',
    ReasonTag = '[data-reason]',
    FieldTag = '[data-id]',
}

enum FallbackReason {
    Field = 'field_invalid',
    Unknown = 'other',
}

const REASON_PATTERN = /^[a-z_]+$/;

let started = false;

function beginCheckout(): void {
    const { checkout } = window.MinoData.analytics;
    if (started || checkout === null) {
        return;
    }

    started = true;
    pushEcommerce(Ga4Event.BeginCheckout, checkout);
}

function addPaymentInfo(form: HTMLFormElement): void {
    const shown = document.querySelector<HTMLElement>(CheckoutSelector.Basket);
    const checkout =
        (shown && readAnalyticsBasket(shown)) ??
        window.MinoData.analytics.checkout;
    if (checkout === null) {
        return;
    }

    const payment = form.querySelector<HTMLInputElement>(
        CheckoutSelector.SelectedPayment,
    )?.value;
    pushEcommerce(Ga4Event.AddPaymentInfo, {
        ...checkout,
        ...(payment ? { payment_type: payment } : {}),
    });
}

function rejectionReason(noticesHtml: unknown): string {
    if (typeof noticesHtml !== 'string') {
        return FallbackReason.Unknown;
    }

    const notices = new DOMParser().parseFromString(noticesHtml, 'text/html');
    const reason = notices.querySelector<HTMLElement>(
        CheckoutSelector.ReasonTag,
    )?.dataset.reason;
    if (reason && REASON_PATTERN.test(reason)) {
        return reason;
    }

    return notices.querySelector(CheckoutSelector.FieldTag)
        ? FallbackReason.Field
        : FallbackReason.Unknown;
}

function onCheckoutError(event: Event): void {
    if (window.MinoData.analytics.checkout === null) {
        return;
    }

    const detail =
        event instanceof CustomEvent ? (event.detail as unknown) : [];
    const [noticesHtml] = Array.isArray(detail) ? (detail as unknown[]) : [];
    pushEvent(Ga4Event.CheckoutRejected, {
        reason: rejectionReason(noticesHtml),
    });
}

function onSubmit(event: Event): void {
    const target = event.target;
    if (
        target instanceof HTMLFormElement &&
        target.matches(CheckoutSelector.Form)
    ) {
        addPaymentInfo(target);
    }
}

on('mino:coupon:applied', () => pushEvent(Ga4Event.CouponApplied, {}));
on('mino:coupon:rejected', () => pushEvent(Ga4Event.CouponRejected, {}));
on('mino:slot:selected', () => pushEvent(Ga4Event.SelectPickupSlot, {}));

document.addEventListener('submit', onSubmit, true);
document.addEventListener('checkout_error', onCheckoutError);

if (document.readyState !== 'loading') {
    beginCheckout();
} else {
    document.addEventListener('DOMContentLoaded', beginCheckout);
}
