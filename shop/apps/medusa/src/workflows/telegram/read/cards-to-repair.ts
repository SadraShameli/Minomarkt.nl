import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { dayOf } from '@minomarkt/shared/dates';
import {
    AlertKind,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';
import { BookingState, OrderState } from '@minomarkt/shared/values/order';
import { ActionResult } from '@minomarkt/shared/values/staff-actions';
import { max, min, subHours, subMinutes } from 'date-fns';
import { z } from 'zod';

import { FinderJob } from '~/lib/listen';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { PaymentsService } from '~/modules/payments/service';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';
import { PICKUP_MODULE } from '~/modules/pickup/index';
import type { PickupService } from '~/modules/pickup/service';
import { STAFF_MODULE } from '~/modules/staff/index';
import type { StaffService } from '~/modules/staff/service';
import { SYSTEM_MODULE } from '~/modules/system/index';
import type { SystemService } from '~/modules/system/service';
import { isSmsOn } from '~/modules/system/settings/services-on';
import {
    type OpenChat,
    readOpenChats,
} from '~/workflows/messages/open-chats';
import {
    subjectOf,
    SubjectType,
} from '~/workflows/messages/person-message';
import { AlertPlace } from '~/workflows/messages/raise-alert';

const HOURS_BACK = 24;
const MINUTES_OF_OVERLAP = 1;

const OPEN_STATES: readonly OrderState[] = [
    OrderState.Received,
    OrderState.Preparing,
    OrderState.Ready,
    OrderState.CancelRequested,
];

const ALERTS_ON_THE_CARD: readonly AlertKind[] = [
    AlertKind.PaidOnlineAfterAll,
    AlertKind.PointsShort,
    AlertKind.SmsFailed,
    AlertKind.WelcomeTwice,
];

const CardTurn = z.object({
    chats: z.array(z.string()),
    left: z.record(z.string(), z.iso.datetime()),
    sms: z.boolean().nullable().default(null),
});
export type CardTurn = Readonly<z.infer<typeof CardTurn>>;

const TurnResult = z.object({ cards: CardTurn });

interface LastTurn extends CardTurn {
    readonly startedAt: Date | null;
}

export interface CardsToRepair {
    readonly chats: readonly OpenChat[];
    readonly left: CardTurn['left'];
    readonly orderIds: readonly string[];
    readonly sms: boolean;
}

async function readLastTurn(scope: MedusaContainer): Promise<LastTurn> {
    const [run] = await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listJobRuns(
            { complete: true, job: FinderJob.OrderAlerts },
            { order: { started_at: 'DESC' }, take: 1 },
        );
    const { data } = TurnResult.safeParse(run?.result);
    return run && data
        ? { ...data.cards, startedAt: run.started_at }
        : { chats: [], left: {}, sms: null, startedAt: null };
}

export function nameOfChat({
    events,
    id,
}: Pick<OpenChat, 'events' | 'id'>): string {
    return [id, ...events.toSorted()].join(' ');
}

async function readChanged(
    scope: MedusaContainer,
    since: Date,
): Promise<string[]> {
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const payments = scope.resolve<PaymentsService>(PAYMENTS_MODULE);
    const chargebacks = await payments.listChargebacks(
        { updated_at: { $gte: since } },
        { select: ['mollie_payment_id'], take: null },
    );
    const [changes, notes, actions, refunds, paid, alerts] =
        await Promise.all([
            orders.listOrderStateChanges(
                { changed_at: { $gte: since } },
                { select: ['order_id'], take: null },
            ),
            orders.listOrderNotes(
                { created_at: { $gte: since } },
                { select: ['order_id'], take: null },
            ),
            scope.resolve<StaffService>(STAFF_MODULE).listActionLogs(
                { result: ActionResult.Done, time: { $gte: since } },
                { select: ['subject'], take: null },
            ),
            payments.listRefundRecords(
                { updated_at: { $gte: since } },
                { select: ['order_id'], take: null },
            ),
            payments.listMolliePayments(
                {
                    $or: [
                        { updated_at: { $gte: since } },
                        {
                            id: chargebacks.map(
                                (chargeback) => chargeback.mollie_payment_id,
                            ),
                        },
                    ],
                },
                { select: ['order_id'], take: null },
            ),
            scope.resolve<SystemService>(SYSTEM_MODULE).listMessages(
                {
                    due_at: { $gte: since },
                    kind: [...ALERTS_ON_THE_CARD],
                    place: AlertPlace.Dashboard,
                    state: MessageState.Sent,
                },
                { select: ['subject'], take: null },
            ),
        ]);
    return [
        ...[...changes, ...notes, ...refunds, ...paid].map(
            ({ order_id }) => order_id,
        ),
        ...actions.flatMap(({ subject }) => subject ?? []),
        ...alerts
            .map(({ subject }) => subjectOf(subject))
            .filter(({ type }) => type === SubjectType.Order)
            .map(({ id }) => id),
    ];
}

async function readPickupEnded(
    scope: MedusaContainer,
    since: Date,
    now: Date,
): Promise<string[]> {
    const bookings = await scope
        .resolve<PickupService>(PICKUP_MODULE)
        .listPickupBookings(
            {
                day: { $gte: dayOf(since), $lte: dayOf(now) },
                ends_at: { $gte: since, $lte: now },
                order_id: { $ne: null },
                state: BookingState.Active,
            },
            { select: ['order_id'], take: null },
        );
    return bookings.flatMap(({ order_id }) => order_id ?? []);
}

async function readOfChangedCustomers(
    scope: MedusaContainer,
    since: Date,
): Promise<string[]> {
    const profiles = await scope
        .resolve<PeopleService>(PEOPLE_MODULE)
        .listCustomerProfiles(
            { updated_at: { $gte: since } },
            { select: ['customer_id'], take: null },
        );
    if (profiles.length === 0) {
        return [];
    }
    const orders = await scope.resolve(Modules.ORDER).listOrders(
        { customer_id: profiles.map(({ customer_id }) => customer_id) },
        { select: ['id'], take: null },
    );
    return orders.map(({ id }) => id);
}

async function readBlockedKeys(
    scope: MedusaContainer,
    wanted: object,
): Promise<string[]> {
    const blocks = await scope
        .resolve<PeopleService>(PEOPLE_MODULE)
        .listBlockedAddresses(wanted, { select: ['email_key'], take: null });
    return [...new Set(blocks.map(({ email_key }) => email_key))];
}

async function readWithoutMail(scope: MedusaContainer): Promise<object> {
    const blocked = await readBlockedKeys(scope, { released_by: null });
    return {
        $or: [{ email_key: null }, { email_key: blocked }],
        phone_key: { $ne: null },
    };
}

export async function readCardsToRepair(
    scope: MedusaContainer,
    now: Date,
): Promise<CardsToRepair> {
    const [openChats, sms, last] = await Promise.all([
        readOpenChats(scope),
        isSmsOn(),
        readLastTurn(scope),
    ]);
    const chats = openChats.filter(({ last_fault }) => last_fault === null);
    if (chats.length === 0) {
        return { chats, left: {}, orderIds: [], sms };
    }
    const dayAgo = subHours(now, HOURS_BACK);
    const hasNewChat = chats.some(
        (chat) => !last.chats.includes(nameOfChat(chat)),
    );
    const since = max([
        dayAgo,
        min(chats.map(({ created_at }) => created_at)),
        ...(hasNewChat || last.startedAt === null
            ? []
            : [subMinutes(last.startedAt, MINUTES_OF_OVERLAP)]),
    ]);
    const left = Object.fromEntries(
        Object.entries(last.left).filter(
            ([, failedAt]) => new Date(failedAt) >= dayAgo,
        ),
    );
    const [changed, pickupEnded, ofCustomers, blocks] = await Promise.all([
        readChanged(scope, since),
        readPickupEnded(scope, since, now),
        readOfChangedCustomers(scope, since),
        readBlockedKeys(scope, { updated_at: { $gte: since } }),
    ]);
    const touched: object[] = hasNewChat
        ? [{}]
        : [
              { order_id: [...new Set([...pickupEnded, ...ofCustomers])] },
              { email_key: blocks },
              ...(last.sms === sms ? [] : [await readWithoutMail(scope)]),
          ];
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            {
                $or: [
                    {
                        order_id: [
                            ...new Set([...changed, ...Object.keys(left)]),
                        ],
                    },
                    ...touched.map((filter) => ({
                        ...filter,
                        state: [...OPEN_STATES],
                    })),
                ],
            },
            { order: { placed_at: 'DESC' }, select: ['order_id'], take: null },
        );
    return {
        chats,
        left,
        orderIds: records.map(({ order_id }) => order_id),
        sms,
    };
}
