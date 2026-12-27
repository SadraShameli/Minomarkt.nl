import { Id } from '@minomarkt/shared/shapes/basics';
import { OutsideCopyService } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { defineOutsideCopy } from '../lib/outside-copy.ts';
import { OrderEventName } from '../modules/google-analytics/schemas.ts';
import {
    findUnsentOrders,
    MEASURING_AGE,
    MEASURING_WAITS,
    toSentCopy,
} from '../workflows/measuring/measured-orders.ts';
import {
    canBeCounted,
    orderEventSubject,
    sendOrderEvent,
} from '../workflows/measuring/send-order-event.ts';

const service = OutsideCopyService.GoogleAnalytics;

const Subject = z
    .string()
    .transform((subject) => subject.split(':'))
    .pipe(z.tuple([Id, z.enum(OrderEventName)]))
    .transform(([orderId, event]) => ({ orderId, event }));

const MOMENTS = [
    { event: OrderEventName.OrderPlaced, moment: 'placed_at' },
    { event: OrderEventName.Purchase, moment: 'picked_up_at' },
] as const;

export default defineOutsideCopy({
    service,
    waits: MEASURING_WAITS,
    maximumAge: MEASURING_AGE,
    send: async (scope, subject) => {
        const { result } = await sendOrderEvent(scope).run({
            input: Subject.parse(subject),
        });
        return toSentCopy(scope, { service, subject }, result);
    },
    findMissing: async (since, scope) => {
        const found: string[] = [];
        for (const { event, moment } of MOMENTS) {
            found.push(
                ...(await findUnsentOrders(scope, {
                    isWanted: canBeCounted,
                    moment,
                    service,
                    since,
                    subjectOf: (orderId) =>
                        orderEventSubject({ event, orderId }),
                })),
            );
        }
        return found;
    },
});
