export const LONGEST_ORIGIN_DETAIL = 80;

export const BrowserEventName = {
    ViewItemList: 'view_item_list',
    SelectItem: 'select_item',
    ViewItem: 'view_item',
    AddToCart: 'add_to_cart',
    RemoveFromCart: 'remove_from_cart',
    ViewCart: 'view_cart',
    BeginCheckout: 'begin_checkout',
    AddPaymentInfo: 'add_payment_info',
    CheckoutRejected: 'checkout_rejected',
    SelectPickupSlot: 'select_pickup_slot',
    CouponApplied: 'coupon_applied',
    CouponRejected: 'coupon_rejected',
    AddToWishlist: 'add_to_wishlist',
    RemoveFromWishlist: 'remove_from_wishlist',
    FilterMenu: 'filter_menu',
    Search: 'search',
    Login: 'login',
    SignUp: 'sign_up',
    ReviewSubmit: 'review_submit',
    GenerateLead: 'generate_lead',
    FormError: 'form_error',
    DeliveryClick: 'delivery_click',
    WebVital: 'web_vital',
} as const;
export type BrowserEventName =
    (typeof BrowserEventName)[keyof typeof BrowserEventName];

export const ListName = {
    Catalogue: 'catalogue',
    ProductSelection: 'product_selection',
    RelatedProducts: 'related_products',
    SearchResults: 'search_results',
    Wishlist: 'wishlist',
} as const;
export type ListName = (typeof ListName)[keyof typeof ListName];

export const FilterName = {
    ProductCategory: 'product_category',
    ProductIngredients: 'product_ingredients',
    ProductLabels: 'product_labels',
    MenuLabel: 'menu_label',
    SiteType: 'site_type',
    BundleSearch: 'bundle_search',
    BundleCategory: 'bundle_category',
} as const;
export type FilterName = (typeof FilterName)[keyof typeof FilterName];

export const RejectReason = {
    ShoppingDisabled: 'shopping_disabled',
    PickupSlotMissing: 'pickup_slot_missing',
    PickupSlotFull: 'pickup_slot_full',
    PickupSlotNotOffered: 'pickup_slot_not_offered',
    PickupSlotInvalid: 'pickup_slot_invalid',
    PickupAckMissing: 'pickup_ack_missing',
    InvalidPhone: 'invalid_phone',
    OrderLimit: 'order_limit',
    PreorderCartIssue: 'preorder_cart_issue',
    RateLimited: 'rate_limited',
    CouponUsageLimit: 'coupon_usage_limit',
    FieldInvalid: 'field_invalid',
    Other: 'other',
} as const;
export type RejectReason = (typeof RejectReason)[keyof typeof RejectReason];

export const PaymentType = {
    Ideal: 'mollie_wc_gateway_ideal',
    CreditCard: 'mollie_wc_gateway_creditcard',
    Bancontact: 'mollie_wc_gateway_bancontact',
    ApplePay: 'mollie_wc_gateway_applepay',
    GooglePay: 'mollie_wc_gateway_googlepay',
    PayPal: 'mollie_wc_gateway_paypal',
    Cash: 'cod',
} as const;
export type PaymentType = (typeof PaymentType)[keyof typeof PaymentType];

export const DeliveryPlace = {
    Home: 'home',
    Menu: 'menu',
    Catalogue: 'catalogue',
    OrderBar: 'order_bar',
    Welcome: 'welcome',
    Other: 'other',
} as const;
export type DeliveryPlace = (typeof DeliveryPlace)[keyof typeof DeliveryPlace];

export const WebVital = {
    TimeToFirstByte: 'TTFB',
    LargestContentfulPaint: 'LCP',
    CumulativeLayoutShift: 'CLS',
    InteractionToNextPaint: 'INP',
} as const;
export type WebVital = (typeof WebVital)[keyof typeof WebVital];

export const VitalRating = {
    Good: 'good',
    NeedsImprovement: 'needs-improvement',
    Poor: 'poor',
} as const;
export type VitalRating = (typeof VitalRating)[keyof typeof VitalRating];

export const NavigationType = {
    Navigate: 'navigate',
    Reload: 'reload',
    BackForward: 'back-forward',
    BackForwardCache: 'back-forward-cache',
    Prerender: 'prerender',
    Restore: 'restore',
} as const;
export type NavigationType =
    (typeof NavigationType)[keyof typeof NavigationType];

export const DeviceType = {
    Mobile: 'mobile',
    Tablet: 'tablet',
    Desktop: 'desktop',
} as const;
export type DeviceType = (typeof DeviceType)[keyof typeof DeviceType];

export const PageType = {
    Home: 'home',
    Catalogue: 'catalogue',
    Menu: 'menu',
    Product: 'product',
    Cart: 'cart',
    Checkout: 'checkout',
    Account: 'account',
    Search: 'search',
    Article: 'article',
    KnowledgeBase: 'knowledge_base',
    Bundle: 'bundle',
    Bundles: 'bundles',
    MenuTv: 'menu_tv',
    Form: 'form',
    WelcomeOffer: 'welcome_offer',
    Legal: 'legal',
    Store: 'store',
    About: 'about',
    Contact: 'contact',
    Catering: 'catering',
    NotFound: '404',
    Notice: 'notice',
    Page: 'page',
    Other: 'other',
} as const;
export type PageType = (typeof PageType)[keyof typeof PageType];
