import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import { captureError } from '@minomarkt/observability/logger';
import { OrderMeasuring } from '@minomarkt/shared/shapes/measuring';
import { Channel, MeasuringChoice } from '@minomarkt/shared/values/people';
import type { OutsideCopyService } from '@minomarkt/shared/values/staff-actions';
import { max, sub, subMinutes } from 'date-fns';

import {
    type OutsideSender,
    type OutsideSubject,
    readOutsideCopy,
    type SentCopy,
} from '~/lib/outside-copy';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrderRecord } from '~/modules/orders/models/order-record';
import type { OrdersService } from '~/modules/orders/service';
import { SYSTEM_MODULE } from '~/modules/system/index';
import type { SystemService } from '~/modules/system/service';

export type OrderRecordRow = InferTypeOf<typeof OrderRecord>;

export type OrderMoment = 'picked_up_at' | 'placed_at' | 'received_at';

export const MEASURING_WAITS = [
    { minutes: 5 },
    { minutes: 10 },
    { minutes: 20 },
    { minutes: 40 },
    { hours: 1 },
] as const satisfies OutsideSender['waits'];

export const MEASURING_AGE = { hours: 72 } as const;

const LISTENER_MINUTES = 10;

export const EventAnswer = {
    Sent: 'sent',
    Later: 'later',
    Never: 'never',
    TryAgain: 'try_again',
    Wrong: 'wrong',
} as const;

export type EventAnswer = (typeof EventAnswer)[keyof typeof EventAnswer];

export type EventResult =
    | {
          readonly answer: typeof EventAnswer.Sent;
          readonly fingerprint: string;
      }
    | {
          readonly answer: typeof EventAnswer.Later | typeof EventAnswer.Never;
      }
    | {
          readonly answer:
              typeof EventAnswer.TryAgain | typeof EventAnswer.Wrong;
          readonly status?: number;
      };

export type KeptMeasuring = Exclude<
    OrderMeasuring,
    { statistics: typeof MeasuringChoice.Refused }
>;

export function readKeptMeasuring({
    channel,
    measuring,
}: Pick<OrderRecordRow, 'channel' | 'measuring'>): KeptMeasuring | null {
    const kept = OrderMeasuring.safeParse(measuring);
    return channel === Channel.Dashboard ||
        !kept.success ||
        kept.data.statistics === MeasuringChoice.Refused
        ? null
        : kept.data;
}

export function isTooOld(moment: Date): boolean {
    return moment < sub(new Date(), MEASURING_AGE);
}

export async function readRecord(
    scope: MedusaContainer,
    orderId: string,
): Promise<OrderRecordRow | null> {
    const [record] = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords({ order_id: orderId }, { take: 1 });
    return record ?? null;
}

export async function wasSent(
    scope: MedusaContainer,
    copy: OutsideSubject,
): Promise<boolean> {
    const row = await readOutsideCopy(scope, copy);
    return row !== null && row.sent_at !== null;
}

export async function findUnsentOrders(
    scope: MedusaContainer,
    {
        isWanted,
        moment,
        service,
        since,
        subjectOf,
    }: {
        readonly isWanted: (measuring: KeptMeasuring) => boolean;
        readonly moment: OrderMoment;
        readonly service: OutsideCopyService;
        readonly since: Date;
        readonly subjectOf: (orderId: string) => string;
    },
): Promise<string[]> {
    const now = new Date();
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            {
                channel: Channel.Site,
                [moment]: {
                    $gte: max([since, sub(now, MEASURING_AGE)]),
                    $lte: subMinutes(now, LISTENER_MINUTES),
                },
            },
            { select: ['id', 'channel', 'measuring', 'order_id'] },
        );
    const subjects = records.flatMap((record) => {
        const measuring = readKeptMeasuring(record);
        return measuring !== null && isWanted(measuring)
            ? [subjectOf(record.order_id)]
            : [];
    });
    if (subjects.length === 0) {
        return [];
    }
    const rows = await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listOutsideCopies(
            { service, subject: subjects },
            { select: ['id', 'subject'] },
        );
    const known = new Set(rows.map(({ subject }) => subject));
    return subjects.filter((subject) => !known.has(subject));
}

export async function toSentCopy(
    scope: MedusaContainer,
    copy: OutsideSubject,
    result: EventResult,
): Promise<SentCopy | null> {
    switch (result.answer) {
        case EventAnswer.Sent: {
            return { fingerprint: result.fingerprint };
        }
        case EventAnswer.Later: {
            return null;
        }
        case EventAnswer.Never: {
            const row = await readOutsideCopy(scope, copy);
            return row !== null && row.sent_at === null
                ? { fingerprint: null }
                : null;
        }
        case EventAnswer.TryAgain: {
            throw Object.assign(new Error('An order event was not taken'), {
                status: result.status,
            });
        }
        case EventAnswer.Wrong: {
            captureError(new Error('An order event was refused'), {
                fields: { service: copy.service, status: result.status },
                tag: 'measuring',
            });
            return { fingerprint: null };
        }
    }
}
