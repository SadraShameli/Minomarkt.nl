import { CouponState } from '../../../workflows/customers/coupon-state.ts';

export const STATE_COLORS = {
    [CouponState.Active]: 'green',
    [CouponState.Expired]: 'grey',
    [CouponState.LimitReached]: 'orange',
    [CouponState.Off]: 'grey',
    [CouponState.Planned]: 'blue',
} as const satisfies Readonly<Record<CouponState, string>>;
