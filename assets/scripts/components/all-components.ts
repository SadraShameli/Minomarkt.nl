import './analytics-consent';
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
if (document.querySelector('[data-mino-pwd-confirm]')) {
    void import('./account-auth');
}
if (document.querySelector('[data-mino-checkout-addr]')) {
    void import('./checkout-address-selector');
}
