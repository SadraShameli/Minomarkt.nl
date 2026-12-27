import type { MedusaContainer } from '@medusajs/framework/types';
import {
    KeyedService,
    KeyFault,
    type SmsFault,
} from '@minomarkt/emails/lib/alerts';
import { dayOf } from '@minomarkt/shared/dates';
import {
    AlertKind,
    MessageChannel,
} from '@minomarkt/shared/values/message-kinds';

import { SendFaultName } from '~/lib/sending';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';

import { messageOf, type MessageRow } from './message-row';
import { type Subject, subjectOf, SubjectType } from './person-message';
import {
    type AlertInput,
    type AlertSubject,
    raiseAlertAlone,
} from './raise-alert';

const SERVICES = {
    [MessageChannel.Email]: KeyedService.Lettermint,
    [MessageChannel.Sms]: KeyedService.Bird,
    [MessageChannel.Telegram]: KeyedService.Telegram,
    [MessageChannel.Dashboard]: null,
} as const satisfies Readonly<Record<MessageChannel, KeyedService | null>>;

const KEY_FAULTS: ReadonlyMap<SendFaultName, KeyFault> = new Map([
    [SendFaultName.KeyMissing, KeyFault.Missing],
    [SendFaultName.KeyRefused, KeyFault.Refused],
    [SendFaultName.MailsRefused, KeyFault.MailsRefused],
    [SendFaultName.NoCredit, KeyFault.NoCredit],
]);

async function raise(scope: MedusaContainer, input: AlertInput): Promise<void> {
    await raiseAlertAlone(scope).run({ input });
}

async function readOrderNumber(
    scope: MedusaContainer,
    { id, type }: Subject,
): Promise<string | null> {
    if (type !== SubjectType.Order) {
        return null;
    }
    const [record] = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords({ order_id: id }, { take: 1 });
    return record ? String(record.visible_number) : null;
}

async function raiseAboutMessage(
    scope: MedusaContainer,
    row: MessageRow,
    alertSubject: AlertSubject,
): Promise<void> {
    const subject = subjectOf(row.subject);
    await raise(scope, {
        kind: AlertKind.MessageFailed,
        subject: alertSubject,
        values: {
            channel: row.channel,
            lastTriedAt: new Date().toISOString(),
            message: messageOf(row).label,
            orderNumber: await readOrderNumber(scope, subject),
        },
    });
}

export async function raiseMessageFailed(
    scope: MedusaContainer,
    row: MessageRow,
): Promise<void> {
    const subject = subjectOf(row.subject);
    await raiseAboutMessage(scope, row, { ...subject, event: row.id });
}

export async function raiseNoSender(
    scope: MedusaContainer,
    row: MessageRow,
): Promise<void> {
    await raiseAboutMessage(scope, row, {
        event: dayOf(new Date()),
        id: 'company.email',
        type: 'setting',
    });
}

export async function raiseSmsFailed(
    scope: MedusaContainer,
    row: MessageRow,
    fault: SmsFault,
): Promise<void> {
    const subject = subjectOf(row.subject);
    const number = await readOrderNumber(scope, subject);
    if (number === null) {
        await raiseMessageFailed(scope, row);
        return;
    }
    await raise(scope, {
        kind: AlertKind.SmsFailed,
        subject: { ...subject, event: row.key },
        values: {
            fault,
            message: messageOf(row).label,
            number,
            orderId: subject.id,
            phone: row.receiver ?? '',
        },
    });
}

export async function raiseKeyProblem(
    scope: MedusaContainer,
    channel: MessageChannel,
    name: SendFaultName,
): Promise<void> {
    const service = SERVICES[channel];
    const fault = KEY_FAULTS.get(name);
    if (service === null || fault === undefined) {
        return;
    }
    await raise(scope, {
        kind: AlertKind.KeysUnreadable,
        subject: { id: `${service}:${dayOf(new Date())}`, type: 'service' },
        values: { fault, service },
    });
}
