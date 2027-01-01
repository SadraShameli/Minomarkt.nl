import type { Term } from '@minomarkt/shared/shapes/choices';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import {
    AmountPart,
    BookingState,
    OrderSource,
    OrderState,
    PaymentOutcome,
    PaymentPurpose,
    PaymentState,
    PayMethod,
    type PointsKind,
    PointsState,
    RefundPurpose,
    RefundSource,
    RefundState,
    RefundWay,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { Channel, Role } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    type StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { PointsCause } from '~/modules/points/service';
import type {
    LogRow,
    OrderFacts,
    PointsRow,
} from '~/workflows/staff-orders/read/order-facts';
import type {
    CashRow,
    ChargebackRow,
    OnlinePayment,
    RefundRow,
} from '~/workflows/staff-orders/read/order-money';

type Line = OrderFacts['money']['lines'][number];
type StateChange = OrderFacts['changes'][number];

export const ORDER = 'order_invented';
export const SAM = { id: 'staff_sam', name: 'Sam' };

export const at = (time: string): Date => new Date(`2027-01-09T${time}:00Z`);

const stored = {
    created_at: at('10:00'),
    deleted_at: null,
    updated_at: at('10:00'),
};

export function inventTerm(id: string): Term {
    return {
        address: id,
        id,
        kind: TermKind.Allergen,
        name: id,
        position: 0,
        text: '',
    };
}

export function inventLine(values: Partial<Line> = {}): Line {
    const net = values.net_cents ?? 1090;
    return {
        ...stored,
        id: 'ordline_soup',
        order_id: ORDER,
        line_item_id: 'line_soup',
        amount: 2,
        name: 'Soep',
        choices: null,
        vat_rate: 900,
        part: AmountPart.Goods,
        gross_cents: net,
        package_cents: 0,
        coupon_cents: 0,
        points_cents: 0,
        net_cents: net,
        vat_cents: 90,
        deposit_in_price_cents: 0,
        refunded_amount: 0,
        refunded_gross_cents: 0,
        refunded_package_cents: 0,
        refunded_coupon_cents: 0,
        refunded_points_cents: 0,
        refunded_net_cents: 0,
        refunded_vat_cents: 0,
        ...values,
    };
}

export function inventPayment(
    values: Partial<OnlinePayment> = {},
): OnlinePayment {
    return {
        ...stored,
        id: 'molpay_one',
        mollie_id: 'tr_invented',
        order_id: ORDER,
        payment_id: null,
        language: null,
        attempt: 1,
        method: PayMethod.Ideal,
        amount_cents: 1090,
        state: PaymentState.Paid,
        purpose: PaymentPurpose.Order,
        pay_address: null,
        outcome: PaymentOutcome.Booked,
        made_at: at('10:01'),
        paid_at: at('10:02'),
        ended_at: at('10:02'),
        ...values,
    };
}

export function inventChargeback(
    values: Partial<ChargebackRow> = {},
): ChargebackRow {
    return {
        ...stored,
        id: 'chargeb_one',
        mollie_id: 'chb_invented',
        mollie_payment_id: 'molpay_one',
        amount_cents: 1090,
        charged_back_on: '2027-01-12',
        reversed_on: null,
        lines: null,
        ...values,
    };
}

export function inventCash(values: Partial<CashRow> = {}): CashRow {
    return {
        ...stored,
        id: 'cashpay_one',
        order_id: ORDER,
        payment_id: 'pay_one',
        amount_cents: 1090,
        received_at: at('17:00'),
        person: SAM.id,
        taken_back_at: null,
        taken_back_by: null,
        taken_back_reason: null,
        ...values,
    };
}

export function inventRefund(values: Partial<RefundRow> = {}): RefundRow {
    return {
        ...stored,
        id: 'refrec_one',
        order_id: ORDER,
        mollie_payment_id: 'molpay_one',
        cash_payment_id: null,
        refund_id: null,
        mollie_refund_id: null,
        purpose: RefundPurpose.Order,
        change_id: null,
        retry_of: null,
        amount_cents: 545,
        way: RefundWay.Online,
        key: 'mino-refund-one',
        state: RefundState.Done,
        source: RefundSource.Staff,
        lines: null,
        stock_back: null,
        stock_back_at: null,
        reason: 'Soep was op',
        person: SAM.id,
        requested_at: at('12:00'),
        tried_at: at('12:01'),
        accepted_at: at('12:02'),
        done_at: at('12:03'),
        failed_at: null,
        ...values,
    };
}

export function inventPoints(
    kind: PointsKind,
    points: number,
    state: PointsState = PointsState.Final,
    cause: string = PointsCause.PickedUp,
): PointsRow {
    return {
        ...stored,
        id: `pointsent_${kind}_${state}`,
        customer_id: 'cus_invented',
        order_id: ORDER,
        kind,
        cause,
        points,
        state,
        cart_id: null,
        hold_until: null,
        point_value: null,
        raw_point_value: null,
        expires_at: null,
        reason: null,
        person: null,
        key: `${kind}:${state}`,
    };
}

export function inventChange(
    from: OrderState | null,
    to: OrderState,
    time: string,
    values: Partial<StateChange> = {},
): StateChange {
    return {
        ...stored,
        id: `ordstch_${time}_${to}`,
        order_id: ORDER,
        from_state: from,
        to_state: to,
        person: null,
        channel: Channel.System,
        changed_at: at(time),
        cause: null,
        reason: null,
        ...values,
    };
}

export function inventLog(
    action: StaffAction,
    details: Record<string, unknown>,
    values: Partial<LogRow> = {},
): LogRow {
    return {
        ...stored,
        id: `log_${action}`,
        key: `key_${action}`,
        person: SAM.id,
        role: Role.Staff,
        channel: Channel.Telegram,
        action,
        subject: ORDER,
        result: ActionResult.Done,
        details,
        time: at('11:00'),
        ...values,
    };
}

export function inventRecord(
    values: Partial<OrderFacts['record']> = {},
): OrderFacts['record'] {
    return {
        ...stored,
        id: 'ordrec_one',
        order_id: ORDER,
        state: OrderState.Received,
        visible_number: 1042,
        access_key: 'invented-access-key',
        way_to_pay: WayToPay.Online,
        channel: Channel.Site,
        email_key: null,
        phone_key: null,
        origin: OrderSource.Direct,
        origin_detail: null,
        hold_until: null,
        preorder_day: null,
        handed_over_together: false,
        measuring: null,
        google_review_asked_at: null,
        contact_language: null,
        language: 'nl',
        placed_at: at('10:00'),
        received_at: at('10:02'),
        picked_up_at: null,
        ended_at: null,
        ...values,
    };
}

export function inventBooking(
    values: Partial<NonNullable<OrderFacts['booking']>> = {},
): NonNullable<OrderFacts['booking']> {
    return {
        ...stored,
        id: 'pickbook_one',
        day: '2027-01-09',
        starts_at: at('17:00'),
        ends_at: at('17:15'),
        cart_id: null,
        order_id: ORDER,
        hold_until: null,
        state: BookingState.Active,
        over_limit: false,
        person: null,
        last_move: null,
        ...values,
    };
}

export function inventFacts({
    money = {},
    ...values
}: Partial<Omit<OrderFacts, 'money'>> & {
    readonly money?: Partial<OrderFacts['money']>;
} = {}): OrderFacts {
    return {
        alerts: [],
        allergens: new Map([['line_soup', { allergens: [] }]]),
        allergensToAvoid: [],
        booking: inventBooking(),
        changes: [],
        coupons: [],
        customerId: null,
        documents: [],
        logs: [],
        messages: [],
        messagesBy: 'email',
        notes: [],
        order: {
            email: 'anna@example.test',
            items: [
                {
                    adjustments: [],
                    id: 'line_soup',
                    metadata: null,
                    product_id: 'dish_soup',
                    variant_sku: 'SOEP',
                },
            ],
            shipping_address: {
                first_name: 'Anna',
                last_name: 'Voorbeeld',
                phone: '+31612345678',
            },
        },
        people: new Map([[SAM.id, SAM]]),
        points: [],
        prints: [],
        products: new Map([
            [
                'dish_soup',
                {
                    dish_details: { mail_note: null },
                    handle: 'soep',
                    id: 'dish_soup',
                    images: [],
                    metadata: { google_id: '77' },
                    status: 'published',
                },
            ],
        ]),
        record: inventRecord(),
        ...values,
        money: {
            cash: [],
            chargebacks: [],
            ledger: [],
            lines: [inventLine()],
            online: [inventPayment()],
            refunds: [],
            ...money,
        },
    };
}
