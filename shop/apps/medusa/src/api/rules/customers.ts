import { LimitName } from '@minomarkt/shared/limits';
import { Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { hide, inOrder } from '../../modules/staff/access/layouts.ts';
import { Access, Method } from './types.ts';
import type { Address, PartRules, StaffRule } from './types.ts';

function ownerRow(
    method: Method,
    address: Address,
    action: StaffAction,
): StaffRule {
    return { action, address, method, role: Access.Owner };
}

function staffView(address: Address): StaffRule {
    return { address, method: Method.Get, role: Access.Staff, view: true };
}

export const customers: PartRules = {
    layouts: [
        {
            roles: Object.values(Role),
            widgets: hide('core:PromotionListTable'),
            zone: 'promotion.list',
        },
        {
            roles: Object.values(Role),
            widgets: hide(
                'core:CampaignSection',
                'core:JsonViewSection',
                'core:MetadataSection',
                'core:PromotionConditionsSection:buy-rules',
                'core:PromotionConditionsSection:rules',
                'core:PromotionConditionsSection:target-rules',
                'core:PromotionGeneralSection',
            ),
            zone: 'promotion.details',
        },
        {
            roles: Object.values(Role),
            widgets: {
                ...hide(
                    'core:CustomerAddressSection',
                    'core:CustomerGeneralSection',
                    'core:CustomerGroupSection',
                    'core:CustomerOrderSection',
                    'core:JsonViewSection',
                    'core:MetadataSection',
                ),
                ...inOrder(
                    'customer-contact',
                    'customer-orders',
                    'customer-points',
                    'customer-dishes',
                    'customer-allergens',
                ),
            },
            zone: 'customer.details',
        },
    ],
    rules: [
        {
            address: '/admin/shop/people/find',
            limit: [LimitName.AdminPersonalData],
            method: Method.Post,
            role: Access.Staff,
        },
        {
            action: StaffAction.PersonExport,
            address: '/admin/shop/people/export',
            limit: [LimitName.AdminPersonalData],
            method: Method.Post,
            role: Access.Staff,
        },
        {
            action: StaffAction.PersonErase,
            address: '/admin/shop/people/erase',
            method: Method.Post,
            role: Access.Staff,
        },
        staffView('/admin/shop/people/requests'),
        staffView('/admin/shop/points'),
        staffView('/admin/shop/reviews'),
        ownerRow(
            Method.Post,
            '/admin/shop/reviews/:id',
            StaffAction.ReviewHandle,
        ),
        ownerRow(
            Method.Post,
            '/admin/shop/customers/:id',
            StaffAction.CustomerCorrect,
        ),
        ownerRow(
            Method.Post,
            '/admin/shop/customers/:id/password-link',
            StaffAction.CustomerCorrect,
        ),
        ownerRow(
            Method.Post,
            '/admin/shop/customers/:id/sign-out',
            StaffAction.CustomerCorrect,
        ),
        ownerRow(
            Method.Post,
            '/admin/shop/customers/:id/address-block',
            StaffAction.CustomerCorrect,
        ),
        ownerRow(
            Method.Post,
            '/admin/shop/customers/:id/addresses',
            StaffAction.CustomerCorrect,
        ),
        ownerRow(
            Method.Post,
            '/admin/shop/customers/:id/addresses/:address',
            StaffAction.CustomerCorrect,
        ),
        ownerRow(
            Method.Delete,
            '/admin/shop/customers/:id/addresses/:address',
            StaffAction.CustomerCorrect,
        ),
        ownerRow(
            Method.Post,
            '/admin/shop/customers/:id/orders',
            StaffAction.CustomerClaim,
        ),
        ownerRow(
            Method.Post,
            '/admin/shop/customers/:id/points',
            StaffAction.PointsCorrect,
        ),
        {
            address: '/admin/shop/coupons',
            method: Method.Get,
            role: Access.Owner,
        },
        ownerRow(Method.Post, '/admin/shop/coupons', StaffAction.CouponMake),
        {
            address: '/admin/shop/coupons/:id',
            method: Method.Get,
            role: Access.Owner,
        },
        ownerRow(
            Method.Post,
            '/admin/shop/coupons/:id',
            StaffAction.CouponMake,
        ),
        ownerRow(
            Method.Delete,
            '/admin/shop/coupons/:id',
            StaffAction.CouponRemove,
        ),
        ownerRow(
            Method.Post,
            '/admin/shop/coupons/:id/stop',
            StaffAction.CouponStop,
        ),
        ownerRow(Method.Post, '/admin/promotions', StaffAction.CouponMake),
        ownerRow(
            Method.Post,
            '/admin/promotions/:id',
            StaffAction.CouponMake,
        ),
        ownerRow(
            Method.Delete,
            '/admin/promotions/:id',
            StaffAction.CouponRemove,
        ),
        {
            address: '/store/shop/privacy/file',
            limit: [LimitName.SiteForm],
            method: Method.Post,
            role: Access.Site,
        },
    ],
};
