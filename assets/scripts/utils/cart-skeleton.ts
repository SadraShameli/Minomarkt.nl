import { CartAction } from '~/scripts/types';

import { Skeleton } from './skeleton';

export enum ChangingPart {
    Count = 'count',
    Subtotal = 'subtotal',
    Deposit = 'deposit',
    Discount = 'discount',
    PackageDiscount = 'package-discount',
    Tax = 'tax',
    Total = 'total',
    Coupon = 'coupon',
    Points = 'points',
    Redeem = 'redeem',
}

const ROW_PART = 'row';
const PART_ATTRIBUTE = 'data-mino-change';
const DISH_PARTS = [
    ChangingPart.Count,
    ChangingPart.Subtotal,
    ChangingPart.Deposit,
    ChangingPart.Discount,
    ChangingPart.Tax,
    ChangingPart.Total,
    ChangingPart.Coupon,
    ChangingPart.Points,
];
const PACKAGE_PARTS = [...DISH_PARTS, ChangingPart.PackageDiscount];
const COUPON_PARTS = [
    ChangingPart.Discount,
    ChangingPart.Tax,
    ChangingPart.Total,
    ChangingPart.Coupon,
    ChangingPart.Points,
    ChangingPart.Redeem,
];

const PARTS: Readonly<Record<CartAction, readonly ChangingPart[]>> = {
    [CartAction.Get]: [...PACKAGE_PARTS, ChangingPart.Redeem],
    [CartAction.Add]: DISH_PARTS,
    [CartAction.Change]: DISH_PARTS,
    [CartAction.Update]: DISH_PARTS,
    [CartAction.Remove]: DISH_PARTS,
    [CartAction.Restore]: PACKAGE_PARTS,
    [CartAction.BundleAdd]: PACKAGE_PARTS,
    [CartAction.BundleChange]: PACKAGE_PARTS,
    [CartAction.BundleUpdate]: PACKAGE_PARTS,
    [CartAction.BundleRemove]: PACKAGE_PARTS,
    [CartAction.CouponApply]: COUPON_PARTS,
    [CartAction.CouponRemove]: COUPON_PARTS,
};

export function coverParts(
    parts: readonly ChangingPart[],
    rowKey = '',
): Skeleton {
    const selectors = parts.map((part) => `[${PART_ATTRIBUTE}="${part}"]`);
    if (rowKey !== '') {
        selectors.push(
            `[data-mino-cart-row="${CSS.escape(rowKey)}"] [${PART_ATTRIBUTE}="${ROW_PART}"]`,
        );
    }

    return Skeleton.start({
        marks: () => document.querySelectorAll(selectors.join()),
    });
}

export function coverCart(action: CartAction, rowKey = ''): Skeleton {
    return coverParts(PARTS[action], rowKey);
}
