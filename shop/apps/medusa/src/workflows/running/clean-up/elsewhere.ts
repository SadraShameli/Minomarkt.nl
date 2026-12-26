import type { MedusaContainer } from '@medusajs/framework/types';
import { subDays } from 'date-fns';

import { forgetReceiver } from '../../messages/forget-receiver.ts';
import { KEEP_DAYS } from './periods.ts';

export async function forgetReceivers(
    scope: MedusaContainer,
): Promise<number> {
    const { result } = await forgetReceiver(scope).run({
        input: { before: subDays(new Date(), KEEP_DAYS.technical) },
    });
    return result.messages + result.notifications;
}
