export enum CartAction {
    Get = 'mino_cart_get',
    Add = 'mino_cart_add',
    Change = 'mino_cart_change',
    Update = 'mino_cart_update',
    Remove = 'mino_cart_remove',
    Restore = 'mino_cart_restore',
    BundleAdd = 'mino_bundle_add',
    BundleChange = 'mino_bundle_change',
    BundleUpdate = 'mino_bundle_update',
    BundleRemove = 'mino_bundle_remove',
    CouponApply = 'mino_coupon_apply',
    CouponRemove = 'mino_coupon_remove',
}

export const CART_PAGE_BODY_SELECTOR = '[data-mino-cart-page-body]';

export class CartActionPolicy {
    static mutates(action: string): action is CartAction {
        return this.recognizes(action) && action !== CartAction.Get;
    }

    static returnsCart(action: string): boolean {
        return (
            this.recognizes(action) &&
            action !== CartAction.CouponApply &&
            action !== CartAction.CouponRemove
        );
    }

    private static recognizes(action: string): action is CartAction {
        return Object.values(CartAction).some(
            (candidate) => candidate === action,
        );
    }
}
