import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { SmsFault } from '@minomarkt/emails/lib/alerts';
import { captureError } from '@minomarkt/observability/logger';
import {
    MessageChannel,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';
import { subMinutes } from 'date-fns';

import { doEachTogether } from '~/lib/do-each';
import { readSendFault } from '~/lib/sending';
import { readSmsState, SmsState } from '~/modules/bird/service';
import { SYSTEM_MODULE } from '~/modules/system/index';
import type { SystemService } from '~/modules/system/service';

import { raiseSmsFailed } from './message-alerts';
import type { MessageRow } from './message-row';

const FOLLOWED_MINUTES = 30;
const SMS_AT_ONCE = 100;

async function followOne(
    scope: MedusaContainer,
    row: MessageRow,
): Promise<void> {
    if (row.service_number === null || row.receiver === null) {
        return;
    }
    const system = scope.resolve<SystemService>(SYSTEM_MODULE);
    const state = await readSmsState(row.service_number, row.receiver);
    switch (state) {
        case SmsState.Delivered: {
            await system.updateMessages({ id: row.id, result: state });
            return;
        }
        case SmsState.Failed: {
            await raiseSmsFailed(scope, row, SmsFault.NotDelivered);
            await system.updateMessages({
                id: row.id,
                result: state,
                state: MessageState.Failed,
            });
            return;
        }
        case SmsState.Underway: {
            return;
        }
    }
}

export async function followSms(scope: MedusaContainer): Promise<number> {
    const rows = await scope.resolve<SystemService>(SYSTEM_MODULE).listMessages(
        {
            channel: MessageChannel.Sms,
            result: null,
            sent_at: { $gte: subMinutes(new Date(), FOLLOWED_MINUTES) },
            service_number: { $ne: null },
            state: MessageState.Sent,
        },
        { order: { sent_at: 'ASC' }, take: SMS_AT_ONCE },
    );
    await doEachTogether(rows, async (row) => {
        try {
            await followOne(scope, row);
        } catch (error) {
            const fault = readSendFault(error);
            if (fault === null) {
                captureError(
                    new Error('The state of an SMS is not known', {
                        cause: error,
                    }),
                    { fields: { message: row.id }, tag: 'messages' },
                );
            } else {
                scope
                    .resolve(ContainerRegistrationKeys.LOGGER)
                    .warn(
                        `The state of the SMS ${row.id} is not known: ${fault.name}`,
                    );
            }
        }
    });
    return rows.length;
}
