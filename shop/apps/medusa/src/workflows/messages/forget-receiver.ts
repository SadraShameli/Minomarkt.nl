import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { cleanPhone } from '@minomarkt/shared/phone';
import { MessageState } from '@minomarkt/shared/values/message-kinds';

import { personKeys } from '../../lib/person-key.ts';
import { SYSTEM_MODULE } from '../../modules/system/index.ts';
import type { SystemService } from '../../modules/system/service.ts';
import type { MessageRow } from './message-row.ts';
import { forgetOldSendings, forgetSendings } from './notification.ts';
import { subjectText, SubjectType } from './person-message.ts';
import { openContent } from './saved-content.ts';

const MESSAGES_AT_ONCE = 500;

const STILL_WAITING: ReadonlySet<MessageState> = new Set([
    MessageState.Open,
    MessageState.Sending,
]);

export interface ForgetReceiverInput {
    readonly before?: Date | string;
    readonly email?: string | null;
    readonly orderIds?: readonly string[];
    readonly phone?: string | null;
}

export interface Forgotten {
    readonly messages: number;
    readonly notifications: number;
}

function systemOf(scope: MedusaContainer): SystemService {
    return scope.resolve<SystemService>(SYSTEM_MODULE);
}

function addressesOf({ email, phone }: ForgetReceiverInput): string[] {
    const typed = [email?.trim(), phone?.trim()];
    const cleaned = [email?.trim().toLowerCase(), cleanPhone(phone ?? '')];
    return [...new Set([...typed, ...cleaned])].filter(
        (address): address is string => Boolean(address),
    );
}

function speaksOf(
    values: string | null,
    addresses: readonly string[],
): boolean {
    if (values === null) {
        return false;
    }
    const { sms, values: own } = openContent(values);
    const content = JSON.stringify([own, sms]).toLowerCase();
    return addresses.some((address) =>
        content.includes(address.toLowerCase()),
    );
}

async function readAll(
    scope: MedusaContainer,
    filters: Parameters<SystemService['listMessages']>[0],
): Promise<MessageRow[]> {
    const all: MessageRow[] = [];
    let found = MESSAGES_AT_ONCE;
    while (found === MESSAGES_AT_ONCE) {
        const rows = await systemOf(scope).listMessages(filters, {
            order: { id: 'ASC' },
            skip: all.length,
            take: MESSAGES_AT_ONCE,
        });
        all.push(...rows);
        found = rows.length;
    }
    return all;
}

async function forgetPerson(
    scope: MedusaContainer,
    input: ForgetReceiverInput,
): Promise<Forgotten> {
    const addresses = addressesOf(input);
    const { emailKey, phoneKey } = personKeys(input);
    const keys = [emailKey, phoneKey].filter((key) => key !== undefined);
    if (addresses.length === 0) {
        return { messages: 0, notifications: 0 };
    }
    const { orderIds } = input;
    const within = orderIds && {
        subject: orderIds.map((id) =>
            subjectText({ id, type: SubjectType.Order }),
        ),
    };
    const [own, saved] = await Promise.all([
        readAll(scope, {
            ...within,
            $or: [{ person: keys }, { receiver: addresses }],
        }),
        readAll(scope, { ...within, values: { $ne: null } }),
    ]);
    const speaking = saved.filter(({ values }) =>
        speaksOf(values, addresses),
    );
    const rows = [
        ...new Map([...own, ...speaking].map((row) => [row.id, row])).values(),
    ];
    const notifications = await forgetSendings(
        scope,
        own.map(({ key }) => key),
        orderIds ? [] : addresses,
    );
    await systemOf(scope).updateMessages(
        rows.map(({ id, state }) => ({
            id,
            lease_until: null,
            person: null,
            receiver: null,
            state: STILL_WAITING.has(state) ? MessageState.NotNeeded : state,
            values: null,
        })),
    );
    return { messages: rows.length, notifications };
}

async function forgetOld(
    scope: MedusaContainer,
    before: Date,
): Promise<Forgotten> {
    let messages = 0;
    let found = MESSAGES_AT_ONCE;
    while (found === MESSAGES_AT_ONCE) {
        found = await systemOf(scope).forgetOldMessages(
            before,
            MESSAGES_AT_ONCE,
        );
        messages += found;
    }
    return { messages, notifications: await forgetOldSendings(scope, before) };
}

const forgetReceiverStep = createStep(
    'forget-receiver',
    async (input: ForgetReceiverInput, { container }) => {
        const person = await forgetPerson(container, input);
        const old = input.before
            ? await forgetOld(container, new Date(input.before))
            : { messages: 0, notifications: 0 };
        return new StepResponse<Forgotten>({
            messages: person.messages + old.messages,
            notifications: person.notifications + old.notifications,
        });
    },
);

export const forgetReceiver = createWorkflow(
    'forget-receiver',
    (input: WorkflowData<ForgetReceiverInput>) =>
        new WorkflowResponse(forgetReceiverStep(input)),
);
