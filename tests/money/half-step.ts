import type { CallPoint } from './stop-at.ts';

const STATE_SAVED = {
    call: 'saveState',
    service: 'orders',
    times: 1,
} as const;

export const HALF_READY: CallPoint = {
    after: STATE_SAVED,
    before: { call: 'listReservationItems', service: 'inventory' },
};

export const HALF_BACK_FROM_PICKED_UP: CallPoint = {
    after: STATE_SAVED,
    before: { call: 'listCashPayments', service: 'payments' },
};

export const HALF_MOVE: CallPoint = {
    after: { call: 'move', service: 'pickup', times: 1 },
    before: { call: 'listOrderRecords', service: 'orders' },
};

export const HALF_CONTACT: CallPoint = {
    after: null,
    before: { call: 'updateCouponUses', service: 'coupons' },
};
