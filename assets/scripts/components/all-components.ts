import './web-vitals';
import './newsletter-scripts';
import './checkout-events-bridge';
import './checkout-summary-details';
import './confirm-submit';
import './consent-banner';
import './coupon-form';
import './form-analytics';
import './gravity-forms-datepicker';
import './header-search';
import './back-to-top';
import './cart-analytics';
import './checkout-analytics';
import './delivery-analytics';
import './facet-analytics';
import './flash-analytics';
import './list-analytics';
import './modal-scroll';
import './search-analytics';
import './wishlist-analytics';
import './product-analytics';
import './postcode-lookup';
import './product-detail-header';
import './product-options';
import './qty-stepper';
import './quick-view';
import './search-field';
import './search-suggestions';
import './slot-picker';
import './toast';

if (document.querySelector('[data-mino-facet-overview]')) {
    void import('./catalogue');
}
if (document.querySelector('[data-mino-form-check]')) {
    void import('./form-check');
}
if (document.querySelector('[data-mino-checkout-addr]')) {
    void import('./checkout-address-selector');
}
if (document.querySelector('[data-mino-opening-status]')) {
    void import('./opening-status');
}
if (document.querySelector('[data-mino-header-bar]')) {
    void import('./header-bar');
}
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
if (page) {
    void import('~/scripts/pages').then(({ initPage }) => initPage(page));
}
if (document.querySelector('[data-mino-home]')) {
    void import('~/scripts/home');
} else if (document.querySelector('[data-mino-order-bar]')) {
    void import('~/scripts/order-bar').then(({ initOrderBar }) =>
        initOrderBar(),
    );
}
