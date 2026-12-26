import { momentOf } from '@minomarkt/shared/dates';
import type { HistoryEntry } from '@minomarkt/shared/shapes/order';
import type { ChosenTime } from '@minomarkt/shared/shapes/pickup';
import type { NamedPerson } from '@minomarkt/shared/shapes/staff';
import {
    AlertKind,
    MessageKind,
    MessageResult,
} from '@minomarkt/shared/values/message-kinds';
import {
    CouponUseState,
    HistoryKind,
    PaymentState,
    PointsState,
    RefundSource,
} from '@minomarkt/shared/values/order';
import { Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import {
    type StateChangeRow,
    StateReason,
} from '../../../modules/orders/history.ts';
import { chosenTimeOf } from '../../../modules/pickup/times.ts';
import { PointsCause } from '../../../modules/points/service.ts';
import { LOG_DETAILS } from '../../../modules/staff/access/log-details.ts';
import type { LogRow, OrderFacts } from './order-facts.ts';
import { refundChangedAt } from './refund-moments.ts';

const START_OF_DAY = '00:00';

const HAS_ITS_OWN_ROW: ReadonlySet<string> = new Set([
    StaffAction.OrderCancel,
    StaffAction.OrderCancelMany,
    StaffAction.OrderCorrectStep,
    StaffAction.OrderEnter,
    StaffAction.OrderHandOverMany,
    StaffAction.OrderMail,
    StaffAction.OrderNote,
    StaffAction.OrderRefund,
    StaffAction.OrderStep,
    StaffAction.OrderStepMany,
    StaffAction.PointsCorrect,
    StaffAction.PrintAgain,
    StaffAction.PrintJob,
]);

const AnyMessage = z.union([z.enum(MessageKind), z.enum(AlertKind)]);

const KnownResult = z.enum(MessageResult).nullable().catch(null);

type Happened = Pick<HistoryEntry, 'at' | 'channel' | 'person'>;

type Who = (person: string | null) => NamedPerson | null;

type When = (at: Date, person: string | null) => Happened;

function withoutUndone(
    changes: readonly StateChangeRow[],
): StateChangeRow[] {
    const kept: StateChangeRow[] = [];
    for (const change of changes) {
        if (change.reason === StateReason.Undone) {
            kept.pop();
        } else {
            kept.push(change);
        }
    }
    return kept;
}

function wasUndone(done: LogRow, logs: readonly LogRow[]): boolean {
    return logs.some(
        (other) =>
            other.result === ActionResult.Failed &&
            other.action === done.action &&
            other.person === done.person &&
            other.time >= done.time &&
            JSON.stringify(other.details) === JSON.stringify(done.details),
    );
}

function makeWhen({ changes, logs }: OrderFacts, nameOf: Who): When {
    const acts = [
        ...changes.map((change) => ({ ...change, at: change.changed_at })),
        ...logs.map((log) => ({ ...log, at: log.time })),
    ];
    const channelOf = (at: Date, person: string): Channel => {
        const distance = (act: { readonly at: Date }): number =>
            Math.abs(act.at.getTime() - at.getTime());
        const [nearest] = acts
            .filter((act) => act.person === person)
            .toSorted((one, other) => distance(one) - distance(other));
        return nearest?.channel ?? Channel.Dashboard;
    };
    return (at, person) => {
        const known = nameOf(person);
        return {
            at: at.toISOString(),
            person: known,
            channel:
                known === null ? Channel.System : channelOf(at, known.id),
        };
    };
}

function stateEntries(facts: OrderFacts, nameOf: Who): HistoryEntry[] {
    return withoutUndone(facts.changes).map((change) => ({
        kind: HistoryKind.State,
        at: change.changed_at.toISOString(),
        person: nameOf(change.person),
        channel: change.channel,
        from: change.from_state,
        to: change.to_state,
        reason: change.reason ?? '',
    }));
}

function noteEntries({ notes }: OrderFacts, when: When): HistoryEntry[] {
    return notes.map((note) => ({
        kind: HistoryKind.Note,
        ...when(note.created_at, note.person),
        ...(note.from_customer && { channel: Channel.Site }),
        text: note.text,
    }));
}

function paymentEntries({ money }: OrderFacts, when: When): HistoryEntry[] {
    const online = money.online.map(
        (payment): HistoryEntry => ({
            kind: HistoryKind.Payment,
            ...when(
                payment.paid_at ??
                    payment.ended_at ??
                    payment.made_at ??
                    payment.created_at,
                null,
            ),
            method: payment.method,
            state: payment.state,
            amountCents: payment.amount_cents,
        }),
    );
    const cash = money.cash.flatMap((payment): HistoryEntry[] => {
        const shared = {
            kind: HistoryKind.Payment,
            method: null,
            amountCents: payment.amount_cents,
        } as const;
        return [
            {
                ...shared,
                ...when(payment.received_at, payment.person),
                state: PaymentState.Paid,
            },
            ...(payment.taken_back_at === null
                ? []
                : [
                      {
                          ...shared,
                          ...when(
                              payment.taken_back_at,
                              payment.taken_back_by,
                          ),
                          state: PaymentState.Canceled,
                      },
                  ]),
        ];
    });
    return [...online, ...cash];
}

function refundEntries({ money }: OrderFacts, when: When): HistoryEntry[] {
    const refunds = money.refunds.map(
        (refund): HistoryEntry => ({
            kind: HistoryKind.Refund,
            ...when(
                refundChangedAt(refund),
                refund.source === RefundSource.Staff ? refund.person : null,
            ),
            purpose: refund.purpose,
            state: refund.state,
            amountCents: refund.amount_cents,
            reason: refund.reason ?? '',
        }),
    );
    const chargebacks = money.chargebacks.flatMap((chargeback) => {
        const entry = (day: string, reversed: boolean): HistoryEntry => ({
            kind: HistoryKind.Chargeback,
            ...when(momentOf(day, START_OF_DAY), null),
            reversed,
            amountCents: chargeback.amount_cents,
        });
        return [
            entry(chargeback.charged_back_on, false),
            ...(chargeback.reversed_on === null
                ? []
                : [entry(chargeback.reversed_on, true)]),
        ];
    });
    return [...refunds, ...chargebacks];
}

function pointsEntries({ points }: OrderFacts, when: When): HistoryEntry[] {
    return points
        .filter(
            (entry) =>
                entry.points !== 0 &&
                (entry.state === PointsState.Final ||
                    entry.state === PointsState.Held),
        )
        .map((entry) => ({
            kind: HistoryKind.Points,
            ...when(
                entry.created_at,
                entry.cause === PointsCause.Correction ? entry.person : null,
            ),
            points: entry.points,
            pointsKind: entry.kind,
        }));
}

function couponEntries({ coupons }: OrderFacts, when: When): HistoryEntry[] {
    return coupons.flatMap(({ code, created_at, state, updated_at }) => {
        const entry = (at: Date, givenBack: boolean): HistoryEntry => ({
            kind: HistoryKind.Coupon,
            ...when(at, null),
            code,
            givenBack,
        });
        return [
            entry(created_at, false),
            ...(state === CouponUseState.GivenBack
                ? [entry(updated_at, true)]
                : []),
        ];
    });
}

function messageEntries(
    { logs, messages }: OrderFacts,
    when: When,
): HistoryEntry[] {
    const senders = new Map(
        logs
            .filter(({ action }) => action === StaffAction.OrderMail)
            .map((log) => [
                LOG_DETAILS[StaffAction.OrderMail].safeParse(log.details).data
                    ?.messageId,
                log.person,
            ]),
    );
    return messages.flatMap((message) => {
        const kind = AnyMessage.safeParse(message.kind);
        return kind.success
            ? [
                  {
                      kind: HistoryKind.Message,
                      ...when(
                          message.sentAt ?? message.queuedAt,
                          senders.get(message.id) ?? null,
                      ),
                      message: kind.data,
                      by: message.channel,
                      state: message.state,
                      result: KnownResult.parse(message.result),
                  },
              ]
            : [];
    });
}

function printEntries({ prints }: OrderFacts, when: When): HistoryEntry[] {
    return prints.map(({ person, state, time }) => ({
        kind: HistoryKind.Print,
        ...when(time, person),
        state,
    }));
}

function timeFrom(
    start: string,
    { booking }: OrderFacts,
): ChosenTime | null {
    if (booking === null) {
        return null;
    }
    const startsAt = new Date(start);
    const length = booking.ends_at.getTime() - booking.starts_at.getTime();
    return chosenTimeOf({
        startsAt,
        endsAt: new Date(startsAt.getTime() + length),
    });
}

function doneEntry(
    action: StaffAction,
    log: LogRow,
    happened: Happened,
    facts: OrderFacts,
): HistoryEntry | null {
    if (action === StaffAction.OrderChange) {
        const { newCents, oldCents } = LOG_DETAILS[action].parse(log.details);
        return oldCents === undefined || newCents === undefined
            ? null
            : { kind: HistoryKind.Change, ...happened, oldCents, newCents };
    }
    if (
        action === StaffAction.OrderDelay ||
        action === StaffAction.OrderMove
    ) {
        const { newStart, oldStart } = LOG_DETAILS[action].parse(log.details);
        const to = newStart === undefined ? null : timeFrom(newStart, facts);
        return to === null
            ? null
            : {
                  kind: HistoryKind.Move,
                  ...happened,
                  from:
                      oldStart === undefined
                          ? null
                          : timeFrom(oldStart, facts),
                  to,
              };
    }
    return null;
}

function actionEntries(facts: OrderFacts, nameOf: Who): HistoryEntry[] {
    return facts.logs.flatMap((log): HistoryEntry[] => {
        const { data: action } = z.enum(StaffAction).safeParse(log.action);
        if (action === undefined) {
            return [];
        }
        const happened: Happened = {
            at: log.time.toISOString(),
            person: nameOf(log.person),
            channel: log.channel,
        };
        const entry: HistoryEntry = {
            kind: HistoryKind.Action,
            ...happened,
            action,
            result: log.result,
        };
        if (log.result !== ActionResult.Done) {
            return [entry];
        }
        if (HAS_ITS_OWN_ROW.has(action) || wasUndone(log, facts.logs)) {
            return [];
        }
        return [doneEntry(action, log, happened, facts) ?? entry];
    });
}

export function historyOf(facts: OrderFacts): HistoryEntry[] {
    const nameOf: Who = (person) =>
        person === null ? null : (facts.people.get(person) ?? null);
    const when = makeWhen(facts, nameOf);
    return [
        ...actionEntries(facts, nameOf),
        ...stateEntries(facts, nameOf),
        ...noteEntries(facts, when),
        ...paymentEntries(facts, when),
        ...refundEntries(facts, when),
        ...pointsEntries(facts, when),
        ...couponEntries(facts, when),
        ...messageEntries(facts, when),
        ...printEntries(facts, when),
    ].toSorted((one, other) => other.at.localeCompare(one.at));
}
