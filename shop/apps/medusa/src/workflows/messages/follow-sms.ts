import { SmsFault } from '@minomarkt/emails/lib/alerts';
import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import {
    MessageChannel,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';
import { subMinutes } from 'date-fns';

import { describeError } from '../../lib/describe-error.ts';
import { readSendFault } from '../../lib/sending.ts';
import { readSmsState, SmsState } from '../../modules/bird/service.ts';
import { SYSTEM_MODULE } from '../../modules/system/index.ts';
import type { SystemService } from '../../modules/system/service.ts';
import { raiseSmsFailed } from './message-alerts.ts';
import type { MessageRow } from './message-row.ts';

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
        case SmsState.Delivered:
            await system.updateMessages({ id: row.id, result: state });
            return;
        case SmsState.Failed:
            await raiseSmsFailed(scope, row, SmsFault.NotDelivered);
            await system.updateMessages({
                id: row.id,
                result: state,
                state: MessageState.Failed,
            });
            return;
        case SmsState.Underway:
            return;
    }
}

export async function followSms(scope: MedusaContainer): Promise<number> {
    const rows = await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listMessages(
            {
                channel: MessageChannel.Sms,
                result: null,
                sent_at: { $gte: subMinutes(new Date(), FOLLOWED_MINUTES) },
                service_number: { $ne: null },
                state: MessageState.Sent,
            },
            { order: { sent_at: 'ASC' }, take: SMS_AT_ONCE },
        );
    for (const row of rows) {
        try {
            await followOne(scope, row);
        } catch (error) {
            scope
                .resolve(ContainerRegistrationKeys.LOGGER)
                .warn(
                    `The state of the SMS ${row.id} is not known: ` +
                        (readSendFault(error)?.name ?? describeError(error)),
                );
        }
    }
    return rows.length;
}
