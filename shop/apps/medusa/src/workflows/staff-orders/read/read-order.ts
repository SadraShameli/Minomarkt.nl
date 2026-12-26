import type { MedusaContainer } from '@medusajs/framework/types';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import type { NamedPerson } from '@minomarkt/shared/shapes/staff';
import {
    OrderSource,
    PaymentOutcome,
    PointsKind,
    PointsState,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';

import { chosenTimeOf } from '../../../modules/pickup/times.ts';
import { attentionOf, lateOf } from './attention.ts';
import { findRecord } from './find-record.ts';
import { historyOf } from './history.ts';
import {
    type OrderFacts,
    type PointsRow,
    readOrderFacts,
} from './order-facts.ts';
import { orderAmounts, orderLines } from './order-lines.ts';
import { moneyForStaff, type OnlinePayment } from './order-money.ts';
import { refundChangedAt, refundTriedAgainAt } from './refund-moments.ts';

type PointsOfOrder = NonNullable<OrderForStaff['points']>;

function momentOf(date: Date | null): string | null {
    return date?.toISOString() ?? null;
}

export function pointsOfOrder(entries: readonly PointsRow[]): PointsOfOrder {
    const total = (
        kind: PointsKind,
        states: readonly PointsState[],
    ): number =>
        Math.abs(
            entries
                .filter(
                    (entry) =>
                        entry.kind === kind && states.includes(entry.state),
                )
                .reduce((sum, { points }) => sum + points, 0),
        );
    return {
        spent: total(PointsKind.Redeemed, [
            PointsState.Held,
            PointsState.Final,
        ]),
        expected: total(PointsKind.Earned, [PointsState.Pending]),
        earned: total(PointsKind.Earned, [PointsState.Final]),
        givenBack: total(PointsKind.Restored, [PointsState.Final]),
        takenOff: total(PointsKind.Reversed, [PointsState.Final]),
    };
}

function chosenPayment({
    money: { online },
    record,
}: OrderFacts): OnlinePayment | undefined {
    const booked = online.findLast(
        ({ outcome }) => outcome === PaymentOutcome.Booked,
    );
    return (
        booked ??
        (record.way_to_pay === WayToPay.Online ? online.at(-1) : undefined)
    );
}

export function assembleOrder(facts: OrderFacts): OrderForStaff {
    const { booking, changes, money: rows, order, people, record } = facts;
    const nameOf = (person: string | null): NamedPerson | null =>
        person === null ? null : (people.get(person) ?? null);
    const lines = orderLines(facts);
    const money = moneyForStaff(record.state, rows);
    const points =
        facts.customerId === null && facts.points.length === 0
            ? null
            : pointsOfOrder(facts.points);
    const avoided = new Set(facts.allergensToAvoid.map(({ id }) => id));
    const returned = new Set(
        rows.online
            .filter(({ outcome }) => outcome === PaymentOutcome.PaidBack)
            .map(({ id }) => id),
    );
    return {
        id: record.order_id,
        number: String(record.visible_number),
        state: record.state,
        payState: money.payState,
        way: record.way_to_pay,
        method: chosenPayment(facts)?.method ?? null,
        lines,
        amounts: orderAmounts(lines, {
            spent: points?.spent ?? 0,
            earned: points?.earned || points?.expected || 0,
        }),
        pickup:
            booking === null
                ? null
                : chosenTimeOf({
                      startsAt: booking.starts_at,
                      endsAt: booking.ends_at,
                  }),
        contact: {
            firstName: order.shipping_address?.first_name ?? '',
            lastName: order.shipping_address?.last_name ?? '',
            phone: order.shipping_address?.phone ?? '',
            email: order.email || null,
        },
        placedAt: record.placed_at.toISOString(),
        receivedAt: momentOf(record.received_at),
        pickedUpAt: momentOf(record.picked_up_at),
        endedAt: momentOf(record.ended_at),
        heldUntil: momentOf(record.hold_until),
        late: lateOf(facts),
        paidCents: money.paidCents,
        openCents: money.openCents,
        points,
        receipts: facts.documents.map(({ id, kind, made_on, number }) => ({
            id,
            kind,
            number,
            madeOn: made_on.toISOString(),
        })),
        customerId: facts.customerId,
        collector: null,
        channel: record.channel,
        enteredBy:
            record.channel === Channel.Dashboard
                ? nameOf(changes[0]?.person ?? null)
                : null,
        origin: {
            source: record.origin ?? OrderSource.Unknown,
            detail: record.origin_detail ?? '',
        },
        marketingRefused: record.review_objection,
        allergensToAvoid: [...facts.allergensToAvoid],
        linesToAvoid: lines
            .filter(({ allergens }) =>
                allergens.some(({ id }) => avoided.has(id)),
            )
            .map(({ id }) => id),
        toCollectCents: money.toCollectCents,
        leftToRefundCents: money.leftToRefundCents,
        payments: rows.online.map((payment) => ({
            id: payment.id,
            mollieNumber: payment.mollie_id,
            method: payment.method,
            purpose: payment.purpose,
            state: payment.state,
            outcome: payment.outcome,
            amountCents: payment.amount_cents,
            startedAt: (payment.made_at ?? payment.created_at).toISOString(),
            paidAt: momentOf(payment.paid_at),
        })),
        cash: rows.cash.map((payment) => ({
            id: payment.id,
            amountCents: payment.amount_cents,
            receivedAt: payment.received_at.toISOString(),
            person: nameOf(payment.person),
            takenBackAt: momentOf(payment.taken_back_at),
        })),
        refunds: rows.refunds.map((refund) => ({
            id: refund.id,
            amountCents: refund.amount_cents,
            purpose: refund.purpose,
            ofReturnedPayment: returned.has(refund.mollie_payment_id ?? ''),
            way: refund.way,
            state: refund.state,
            source: refund.source,
            reason: refund.reason ?? '',
            person: nameOf(refund.person),
            at: refundChangedAt(refund).toISOString(),
            triedAgainAt: momentOf(refundTriedAgainAt(refund)),
        })),
        chargebacks: rows.chargebacks.map((chargeback) => ({
            id: chargeback.id,
            amountCents: chargeback.amount_cents,
            on: chargeback.charged_back_on,
            reversedOn: chargeback.reversed_on,
        })),
        notes: facts.notes.map((note) => ({
            id: note.id,
            text: note.text,
            person: nameOf(note.person),
            fromCustomer: note.from_customer,
            visibleToCustomer: note.visible_to_customer,
            at: note.created_at.toISOString(),
        })),
        history: historyOf(facts),
        attention: attentionOf(facts),
    };
}

export async function readOrder(
    scope: MedusaContainer,
    idOrNumber: string,
): Promise<OrderForStaff> {
    const record = await findRecord(scope, idOrNumber);
    return assembleOrder(await readOrderFacts(scope, record));
}
