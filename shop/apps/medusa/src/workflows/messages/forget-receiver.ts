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

import { personKeys } from '~/lib/person-key';
import { SYSTEM_MODULE } from '~/modules/system/index';
import type { SystemService } from '~/modules/system/service';

import { forgetOldSendings, forgetSendings } from './notification.ts';
import { subjectText, SubjectType } from './person-message.ts';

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
    const rows = await systemOf(scope).listMessages(
        {
            ...within,
            $or: [
                { person: keys },
                { receiver: addresses },
                { about: { $overlap: keys } },
            ],
        },
        { select: ['id', 'key', 'person', 'receiver', 'state'], take: null },
    );
    const own = rows.filter(
        ({ person, receiver }) =>
            (person !== null && keys.includes(person)) ||
            (receiver !== null && addresses.includes(receiver)),
    );
    const notifications = await forgetSendings(
        scope,
        own.map(({ key }) => key),
        orderIds ? [] : addresses,
    );
    await systemOf(scope).updateMessages(
        rows.map(({ id, state }) => ({
            about: [],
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
