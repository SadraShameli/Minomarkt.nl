import { forgetCard } from '~/workflows/telegram/forget-card';
import {
    nothingToExport,
    type PersonSource,
    PersonSourceName,
} from './source.ts';

const ORDERS_AT_ONCE = 100;

export const telegram: PersonSource = {
    erase: async (scope, { orderIds }) => {
        let erased = 0;
        let failed = 0;
        for (
            let start = 0;
            start < orderIds.length;
            start += ORDERS_AT_ONCE
        ) {
            const { result } = await forgetCard(scope).run({
                input: {
                    orderIds: orderIds.slice(start, start + ORDERS_AT_ONCE),
                },
            });
            erased += result.done;
            failed += result.failed;
        }
        return { erased, isDone: failed === 0 };
    },
    export: nothingToExport,
    name: PersonSourceName.Telegram,
    tables: ['telegram_card'],
};
