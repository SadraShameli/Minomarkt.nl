export const CouponState = {
    Active: 'active',
    Planned: 'planned',
    Expired: 'expired',
    LimitReached: 'limit_reached',
    Off: 'off',
} as const;

export type CouponState = (typeof CouponState)[keyof typeof CouponState];
