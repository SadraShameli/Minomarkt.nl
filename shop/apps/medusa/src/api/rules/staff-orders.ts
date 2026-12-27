import { Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { hide, inOrder } from '../../modules/staff/access/layouts.ts';
import { Access, Method } from './types.ts';
import type { Address, PartRules, StaffRule } from './types.ts';

function read(address: Address, role: StaffRule['role']): StaffRule {
    return { address, method: Method.Get, role };
}

function view(address: Address): StaffRule {
    return { ...read(address, Access.Staff), view: true };
}

function act(
    address: Address,
    action: StaffAction,
    role: StaffRule['role'],
): StaffRule {
    return { action, address, method: Method.Post, role };
}

function preview(address: Address, action: StaffAction): StaffRule {
    return { ...act(address, action, Access.Owner), limit: [] };
}

const ORDERS = '/admin/shop/orders';
const DAYS = '/admin/shop/pickup/days';
const { Owner, Staff } = Access;

const EVERYONE = Object.values(Role);

export const staffOrders: PartRules = {
    layouts: [
        {
            roles: EVERYONE,
            widgets: hide('core:OrderListTable'),
            zone: 'order.list',
        },
        {
            roles: EVERYONE,
            widgets: {
                ...hide(
                    'core:ActiveOrderClaimSection',
                    'core:ActiveOrderExchangeSection',
                    'core:ActiveOrderReturnSection',
                    'core:JsonViewSection',
                    'core:MetadataSection',
                    'core:OrderActiveEditSection',
                    'core:OrderActivitySection',
                    'core:OrderCustomerSection',
                    'core:OrderFulfillmentSection',
                    'core:OrderGeneralSection',
                    'core:OrderPaymentSection',
                    'core:OrderSummarySection',
                ),
                ...inOrder(
                    'order-status',
                    'order-amounts',
                    'order-messages-place',
                    'order-prints',
                    'order-history',
                ),
                ...inOrder(
                    'order-payments',
                    'order-customer',
                    'order-notes',
                ),
            },
            zone: 'order.details',
        },
    ],
    rules: [
        view('/admin/shop/board'),
        view(`${ORDERS}/search`),
        view(`${ORDERS}/:id`),
        read(`${ORDERS}/menu`, Owner),
        read(DAYS, Staff),
        view(`${DAYS}/:day`),
        act(`${ORDERS}/:id/notes`, StaffAction.OrderNote, Staff),
        act(`${ORDERS}/:id/step`, StaffAction.OrderStep, Staff),
        act(`${ORDERS}/:id/delay`, StaffAction.OrderDelay, Staff),
        act(`${ORDERS}/:id/cancel`, StaffAction.OrderCancel, Staff),
        act('/admin/orders/:id/cancel', StaffAction.OrderCancel, Staff),
        act(`${ORDERS}/steps`, StaffAction.OrderStepMany, Staff),
        act(`${ORDERS}/cancel`, StaffAction.OrderCancelMany, Staff),
        act(`${ORDERS}/hand-over`, StaffAction.OrderHandOverMany, Staff),
        act(`${ORDERS}/:id/correct-step`, StaffAction.OrderCorrectStep, Owner),
        act(`${ORDERS}/:id/move`, StaffAction.OrderMove, Owner),
        preview(`${ORDERS}/:id/refund/preview`, StaffAction.OrderRefund),
        act(`${ORDERS}/:id/refund`, StaffAction.OrderRefund, Owner),
        act('/admin/payments/:id/refund', StaffAction.OrderRefund, Owner),
        preview(`${ORDERS}/preview`, StaffAction.OrderEnter),
        act(ORDERS, StaffAction.OrderEnter, Owner),
        preview(`${ORDERS}/:id/change/preview`, StaffAction.OrderChange),
        act(`${ORDERS}/:id/change`, StaffAction.OrderChange, Owner),
        act(`${DAYS}/:day/close`, StaffAction.PickupClose, Owner),
        act(`${DAYS}/:day/reopen`, StaffAction.PickupReopen, Owner),
    ],
};
