const CHOSEN_METHOD = 'input[name="payment_method"]:checked';
const PAID_AT_PICKUP = 'cod';

declare global {
    interface Window {
        wc_checkout_params?: { i18n_checkout_error?: string };
    }
}

export function explainOrderFailure(form: HTMLFormElement): void {
    form.addEventListener(
        'submit',
        () => {
            const { minoOrderFailed, minoPaymentFailed } = form.dataset;
            const method =
                form.querySelector<HTMLInputElement>(CHOSEN_METHOD)?.value;
            const text =
                method === PAID_AT_PICKUP ? minoOrderFailed : minoPaymentFailed;
            if (window.wc_checkout_params && text !== undefined) {
                window.wc_checkout_params.i18n_checkout_error = text;
            }
        },
        true,
    );
}
