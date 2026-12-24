import { updateWooCommerceCheckout } from '~/scripts/components/checkout-events-bridge';
import { on } from '~/scripts/utils';

import { showCardErrorAsToast } from './card-error';
import { CheckoutDraft } from './checkout-draft';
import { CheckoutErrors } from './checkout-errors';
import { coverCheckoutUpdates } from './checkout-skeleton';
import { CheckoutSteps } from './checkout-steps';
import { OrderContents } from './order-contents';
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

export function init(root: HTMLElement): void {
    showCardErrorAsToast();

    const form = root.querySelector<HTMLFormElement>(CheckoutSelector.Form);
    if (!form) {
        return;
    }

    const picker = form.querySelector<HTMLElement>(CheckoutSelector.SlotPicker);
    const slots = picker && new SlotPicker(picker);
    new CheckoutDraft(form, slots).keep();
    new PaymentState(form).keep();
    coverCheckoutUpdates();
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
        new OrderContents(summary, contents);
    }

    on('mino:cart:elsewhere', () => void updateWooCommerceCheckout());

    const steps = document.querySelector<HTMLElement>(CheckoutSelector.Steps);
    if (steps) {
        new CheckoutSteps(steps, form).watch();
    }
}
