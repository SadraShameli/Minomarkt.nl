import { foldDetails } from '~/scripts/utils';

const DETAILS_SELECTOR = '[data-mino-summary-details]';
const DESKTOP_QUERY = '(min-width: 992px)';

export class CheckoutSummaryDetails {
    public constructor(
        private readonly details: HTMLDetailsElement,
        desktop: MediaQueryList,
    ) {
        this.details.open = desktop.matches;
        foldDetails([this.details]);
        desktop.addEventListener('change', (event) => {
            this.details.open = event.matches;
        });
    }
}

function initCheckoutSummaryDetails(): void {
    const details =
        document.querySelector<HTMLDetailsElement>(DETAILS_SELECTOR);
    if (!details) {
        return;
    }

    new CheckoutSummaryDetails(details, window.matchMedia(DESKTOP_QUERY));
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initCheckoutSummaryDetails);
} else {
    initCheckoutSummaryDetails();
}
