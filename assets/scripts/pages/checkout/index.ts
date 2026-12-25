import { updateWooCommerceCheckout } from '~/scripts/components/checkout-events-bridge';
import { cartCount, on } from '~/scripts/utils';

import { showCardErrorAsToast } from './card-error';
import { CheckoutDraft } from './checkout-draft';
import { CheckoutErrors } from './checkout-errors';
import { coverCheckoutUpdates } from './checkout-skeleton';
import { CheckoutSteps } from './checkout-steps';
import { bindOrderContents } from './order-contents';
import { explainOrderFailure } from './order-failure';
import { holdChosenPayment } from './payment-fold';
import { PaymentState } from './payment-state';
import { bindSavedAddresses } from './saved-addresses';
import { SlotPicker } from './slot-picker';

enum CheckoutSelector {
    Contents = '[data-mino-summary-details]',
    Form = '[data-mino-checkout]',
    SavedAddresses = '[data-mino-saved-addresses]',
    SlotPicker = '[data-mino-slot-picker]',
    Steps = '[data-mino-checkout-steps]',
    Summary = '[data-mino-checkout-summary]',
}

const SENDING_CLASS = 'processing';
const EXPIRED = 'wc-backward';

function leaveWhenEmpty(form: HTMLFormElement): boolean {
    const [cart] = window.MinoData.cart.pages;
    if (
        cart === undefined ||
        form.classList.contains(SENDING_CLASS) ||
        (form.isConnected && cartCount() > 0)
    ) {
        return false;
    }
    window.location.replace(cart);

    return true;
}

export function init(root: HTMLElement): void {
    showCardErrorAsToast();
    holdChosenPayment(root);

    const form = root.querySelector<HTMLFormElement>(CheckoutSelector.Form);
    if (!form) {
        return;
    }

    const picker = form.querySelector<HTMLElement>(CheckoutSelector.SlotPicker);
    const slots = picker && new SlotPicker(picker);
    new CheckoutDraft(form, slots).keep();
    new PaymentState(form).keep();
    coverCheckoutUpdates(form);
    explainOrderFailure(form);
    new CheckoutErrors(form).watch();

    const addresses = form.querySelector<HTMLElement>(
        CheckoutSelector.SavedAddresses,
    );
    if (addresses) {
        bindSavedAddresses(addresses);
    }

    const summary = form.querySelector<HTMLElement>(CheckoutSelector.Summary);
    const contents = form.querySelector<HTMLDetailsElement>(
        CheckoutSelector.Contents,
    );
    if (summary && contents) {
        bindOrderContents(summary, contents);
    }

    let isUncertain = false;
    on('mino:cart:elsewhere', () => {
        if (!isUncertain && !leaveWhenEmpty(form)) {
            void updateWooCommerceCheckout();
        }
    });
    document.addEventListener('updated_checkout', () => leaveWhenEmpty(form));
    document.addEventListener('checkout_error', (event) => {
        const isExpired =
            event instanceof CustomEvent &&
            String(event.detail).includes(EXPIRED);
        isUncertain = !isExpired && cartCount() === 0;
        if (isExpired) {
            leaveWhenEmpty(form);
        }
    });

    const steps = document.querySelector<HTMLElement>(CheckoutSelector.Steps);
    if (steps) {
        new CheckoutSteps(steps, form).watch();
    }
}
