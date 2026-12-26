import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { Access, Method } from './types.ts';
import type { PartRules } from './types.ts';

export const customers: PartRules = {
    rules: [
        {
            action: StaffAction.PointsCorrect,
            address: '/admin/shop/customers/:id/points',
            method: Method.Post,
            role: Access.Owner,
        },
        {
            action: StaffAction.CouponMake,
            address: '/admin/shop/coupons',
            method: Method.Post,
            role: Access.Owner,
        },
        {
            action: StaffAction.CouponMake,
            address: '/admin/shop/coupons/:id',
            method: Method.Post,
            role: Access.Owner,
        },
        {
            action: StaffAction.CouponStop,
            address: '/admin/shop/coupons/:id',
            method: Method.Delete,
            role: Access.Owner,
        },
        {
            action: StaffAction.CouponStop,
            address: '/admin/shop/coupons/:id/stop',
            method: Method.Post,
            role: Access.Owner,
        },
        {
            action: StaffAction.CouponMake,
            address: '/admin/promotions',
            method: Method.Post,
            role: Access.Owner,
        },
        {
            action: StaffAction.CouponMake,
            address: '/admin/promotions/:id',
            method: Method.Post,
            role: Access.Owner,
        },
        {
            action: StaffAction.CouponStop,
            address: '/admin/promotions/:id',
            method: Method.Delete,
            role: Access.Owner,
        },
        {
            address: '/admin/shop/coupons',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/shop/coupons/:id',
            method: Method.Get,
            role: Access.Owner,
        },
        {
            address: '/admin/shop/reviews',
            method: Method.Get,
            role: Access.Staff,
            view: true,
        },
        {
            action: StaffAction.ReviewHandle,
            address: '/admin/shop/reviews/:id',
            method: Method.Post,
            role: Access.Owner,
        },
    ],
};
