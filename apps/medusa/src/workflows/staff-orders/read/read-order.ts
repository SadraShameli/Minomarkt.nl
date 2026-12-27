import type { MedusaContainer } from '@medusajs/framework/types';
import type { OrderForStaff } from '@minomarkt/shared/shapes/order';
import type { NamedPerson } from '@minomarkt/shared/shapes/staff';
import { StoredLocale } from '@minomarkt/shared/values/locale';
import {
    OrderSource,
    PaymentOutcome,
    PointsKind,
    PointsState,
} from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';

import { textOrNull } from '~/lib/text-or-null';
import { chosenTimeOf } from '~/modules/pickup/times';
import { PointsCause } from '~/modules/points/service';
import { collectorOf } from '~/workflows/orders/read/collector';
import { depositOf } from '~/workflows/place/save-line-amounts';

import { attentionOf, lateOf } from './attention';
import { findRecord } from './find-record';
import { historyOf } from './history';
import { type OrderFacts, type PointsRow, readOrderFacts } from './order-facts';
import {
    amountsOfRemovedLines,
    orderAmounts,
    orderLines,
    pointsToShow,
} from './order-lines';
import {
    methodOf,
    moneyForStaff,
    refundChangedAt,
    refundTriedAgainAt,
} from './order-money';

type PointsOfOrder = NonNullable<OrderForStaff['points']>;

function momentOf(date: Date | null): string | null {
    return date?.toISOString() ?? null;
}

function totalOf(entries: readonly PointsRow[]): number {
    return entries.reduce((sum, { points }) => sum + points, 0);
}

function pointsOfOrder(oldestFirst: readonly PointsRow[]): PointsOfOrder {
    const counting = oldestFirst.filter(
        ({ state }) => state !== PointsState.Void,
    );
    const lastSpent = counting.findLastIndex(
        ({ kind }) => kind === PointsKind.Redeemed,
    );
    const ofKind = (kind: PointsKind): PointsRow[] =>
        counting.filter((entry) => entry.kind === kind);
    const restored = ofKind(PointsKind.Restored);
    const spentAgain = restored.filter(
        (entry) => counting.indexOf(entry) < lastSpent,
    );
    const earned = ofKind(PointsKind.Earned);
    const reversed = ofKind(PointsKind.Reversed);
    const steppedBack = reversed.filter(
        ({ cause }) => cause === PointsCause.StepBack,
    );
    const isPending = ({ state }: PointsRow): boolean =>
        state === PointsState.Pending;
    return {
        spent: Math.max(
            0,
            -totalOf(ofKind(PointsKind.Redeemed)) - totalOf(spentAgain),
        ),
        expected: totalOf(earned.filter(isPending)),
        earned: Math.max(
            0,
            totalOf(earned.filter((entry) => !isPending(entry))) +
                totalOf(steppedBack),
        ),
        givenBack: totalOf(restored) - totalOf(spentAgain),
        takenOff: Math.abs(totalOf(reversed) - totalOf(steppedBack)),
    };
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
        method: methodOf(record, rows),
        lines,
        amounts: orderAmounts(
            lines,
            amountsOfRemovedLines(facts),
            depositOf(rows.lines),
            pointsToShow(points),
        ),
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
            email: textOrNull(order.email),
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
        collector: collectorOf(order.shipping_address),
        channel: record.channel,
        enteredBy:
            record.channel === Channel.Dashboard
                ? nameOf(changes[0]?.person ?? null)
                : null,
        origin: {
            source: record.origin ?? OrderSource.Unknown,
            detail: record.origin_detail ?? '',
        },
        language: StoredLocale.parse(record.language),
        marketingRefused: record.review_objection,
        getsMessages: facts.getsMessages,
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
