import type { ScriptPart } from '~/scripts/types';

import { fitWholeWords } from '~/scripts/utils';

import './checkout-events-bridge';
import './focus-ring';
import './form-sender';
import './cart-links';
import './consent-gate';
import './consent-notice';
import './coupon-form';
import './cart-analytics';
import './checkout-analytics';
import './delivery-analytics';
import './flash-analytics';
import './list-analytics';
import './modal-scroll';
import './search-analytics';
import './wishlist-analytics';
import './product-analytics';
import './postcode-lookup';
import './product-options';
import './qty-stepper';
import './quick-view';
import './search-field';
import './search-start';
import './toast';
import './web-vitals-start';

async function loadedPart(
    part: ScriptPart,
    script: Promise<unknown> | null,
): Promise<void> {
    try {
        await script;
    } catch (error) {
        window.minoEarlyClicks?.failed(part);
        throw error;
    }
    window.minoEarlyClicks?.ready(part);
}

void loadedPart('app', null);
void fitWholeWords(document.body);
if (document.querySelector('[data-mino-form-check]')) {
    void import('./form-check');
}
if (document.querySelector('[data-mino-form-place]')) {
    void import('./form-place');
}
if (document.querySelector('[data-mino-opening-status]')) {
    void import('./opening-status');
}
void loadedPart(
    'header',
    document.querySelector('[data-mino-header-bar]') && import('./header-bar'),
);
if (document.querySelector('[data-mino-missing-dish]')) {
    void import('~/scripts/missing');
}
if (document.querySelector('[data-mino-legal]')) {
    void import('~/scripts/legal');
}
if (!document.querySelector('[data-mino-home]')) {
    void import('~/scripts/footer').then(({ initFooter }) => initFooter());
}
if (
    document.querySelector(
        '[data-mino-marked-list], .mino-account, .mino-login',
    )
) {
    void import('~/scripts/account');
}
const page = document.querySelector<HTMLElement>('[data-mino-page]');
void loadedPart(
    'page',
    page && import('~/scripts/pages').then(({ initPage }) => initPage(page)),
);
if (document.querySelector('[data-mino-home]')) {
    void import('~/scripts/home');
} else if (document.querySelector('[data-mino-order-bar]')) {
    void import('~/scripts/order-bar').then(({ initOrderBar }) =>
        initOrderBar(),
    );
}
