import { StaffAction } from '@minomarkt/shared/values/staff-actions';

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

const ORDERS = '/admin/shop/orders';
const DAYS = '/admin/shop/pickup/days';
const { Owner, Staff } = Access;

export const staffOrders: PartRules = {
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
        act(`${ORDERS}/:id/refund/preview`, StaffAction.OrderRefund, Owner),
        act(`${ORDERS}/:id/refund`, StaffAction.OrderRefund, Owner),
        act('/admin/payments/:id/refund', StaffAction.OrderRefund, Owner),
        act(ORDERS, StaffAction.OrderEnter, Owner),
        act(`${ORDERS}/:id/change/preview`, StaffAction.OrderChange, Owner),
        act(`${ORDERS}/:id/change`, StaffAction.OrderChange, Owner),
        act(`${DAYS}/:day/close`, StaffAction.PickupClose, Owner),
        act(`${DAYS}/:day/reopen`, StaffAction.PickupReopen, Owner),
    ],
};
