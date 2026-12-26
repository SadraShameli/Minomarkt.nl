import { OutsideCopyService } from '@minomarkt/shared/values/staff-actions';

import { defineOutsideCopy } from '../lib/outside-copy.ts';
import {
    findUnsentOrders,
    MEASURING_AGE,
    MEASURING_WAITS,
    toSentCopy,
} from '../workflows/measuring/measured-orders.ts';
import {
    mayBeSentToAlgolia,
    sendAlgoliaOrder,
} from '../workflows/measuring/send-algolia-order.ts';

const service = OutsideCopyService.AlgoliaOrders;

export default defineOutsideCopy({
    service,
    waits: MEASURING_WAITS,
    maximumAge: MEASURING_AGE,
    send: async (scope, subject) => {
        const { result } = await sendAlgoliaOrder(scope).run({
            input: { orderId: subject },
        });
        return toSentCopy(scope, { service, subject }, result);
    },
    findMissing: (since, scope) =>
        findUnsentOrders(scope, {
            isWanted: mayBeSentToAlgolia,
            moment: 'received_at',
            service,
            since,
            subjectOf: (orderId) => orderId,
        }),
});
