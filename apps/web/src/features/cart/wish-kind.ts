export const WishKind = {
    AddCoupon: 'add_coupon',
    AddDish: 'add_dish',
    AddPackage: 'add_package',
    ChangeLine: 'change_line',
    ChangePackage: 'change_package',
    OpenOrder: 'open_order',
    OrderAgain: 'order_again',
    RememberWelcome: 'remember_welcome',
    RemoveCoupon: 'remove_coupon',
    RemoveLine: 'remove_line',
    RemovePackage: 'remove_package',
    Restore: 'restore',
    SetPoints: 'set_points',
} as const;

export type WishKind = (typeof WishKind)[keyof typeof WishKind];
