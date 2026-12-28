import { setTimeout as wait } from 'node:timers/promises';

import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import {
    AlertKind,
    MessageKind,
    MessageState,
} from '@minomarkt/shared/values/message-kinds';
import { PrivacyKind, PrivacyState } from '@minomarkt/shared/values/people';
import { addDays, addMinutes } from 'date-fns';
import { z } from 'zod';

import { peopleOf } from '~/modules/people/people-of';
import { SYSTEM_MODULE } from '~/modules/system/index';
import type { SystemService } from '~/modules/system/service';
import { decryptText, encryptText } from '~/modules/system/settings/cipher';
import { readOpenOrderIds } from '~/workflows/account/privacy-request';
import { queueMessage } from '~/workflows/messages/queue-message';
import { raiseAlertAlone } from '~/workflows/messages/raise-alert';
import { sendOneMessage } from '~/workflows/messages/send-message';

import { erasePersonData } from './erase/index';
import { PersonSourceName } from './erase/source';
import { requirePrivacyRequest } from './export-person';
import { questionOf } from './privacy-question';
import { findPersonData } from './read/person-data';

const MINUTES_FOR_ONE_TURN = 15;
const DAYS_TO_TRY = 7;
const LOOKS = 10;
const TIME_BETWEEN_LOOKS_MS = 500;

const texts = z.array(z.string());

const Person = z.object({
    customerIds: texts,
    emails: texts,
    orderIds: texts,
    ownEmails: texts,
    ownPhones: texts,
    phones: texts,
});

const Plan = z.object({
    leaveOut: texts,
    person: Person.nullable(),
    startedAt: z.iso.datetime().nullable(),
});

export type ErasePlan = z.infer<typeof Plan>;

export const SourceStates = z
    .partialRecord(
        z.enum(PersonSourceName),
        z.object({ erased: z.number(), isDone: z.boolean() }),
    )
    .nullable()
    .transform((states) => states ?? {});

export type SourceStates = z.infer<typeof SourceStates>;

const Turn = {
    Erase: 'erase',
    NotOurs: 'not_ours',
    Waits: 'waits',
} as const;

type Turn = (typeof Turn)[keyof typeof Turn];

interface TurnToErase {
    readonly mail: string | null;
    readonly turn: Turn;
}

export function sealPlan(plan: ErasePlan): string {
    return encryptText(JSON.stringify(plan));
}

function openPlan(sealed: string | null): ErasePlan {
    return sealed === null
        ? { leaveOut: [], person: null, startedAt: null }
        : Plan.parse(JSON.parse(decryptText(sealed)));
}

function mailKeyOf(requestId: string): string {
    return `account:${MessageKind.PrivacyErased}:${requestId}`;
}

const takeTurnStep = createStep(
    'take-turn-to-erase',
    async (requestId: string, { container }) => {
        const people = peopleOf(container);
        const isTaken = await people.takePrivacyRequest({
            id: requestId,
            kind: PrivacyKind.Erase,
            until: addMinutes(new Date(), MINUTES_FOR_ONE_TURN),
        });
        if (!isTaken) {
            return new StepResponse<TurnToErase>({
                mail: null,
                turn: Turn.NotOurs,
            });
        }
        const request = await requirePrivacyRequest(container, requestId);
        const plan = openPlan(request.file);
        const mail = request.contact?.includes('@') ? request.contact : null;
        if (plan.person !== null) {
            return new StepResponse<TurnToErase>({
                mail,
                turn: Turn.Erase,
            });
        }
        if (request.contact === null) {
            throw new Error(`Request ${requestId} has no person to erase.`);
        }
        const { person } = await findPersonData(
            container,
            questionOf({
                contact: request.contact,
                leaveOut: plan.leaveOut,
            }),
        );
        const open = await readOpenOrderIds(container, person.orderIds);
        if (open.size > 0) {
            await people.updatePrivacyRequests({
                id: requestId,
                next_attempt_at: null,
                state: PrivacyState.Waiting,
                waits_for_orders: true,
            });
            return new StepResponse<TurnToErase>({
                mail: null,
                turn: Turn.Waits,
            });
        }
        await people.updatePrivacyRequests({
            file: sealPlan({
                ...plan,
                person: Person.parse(person),
                startedAt: new Date().toISOString(),
            }),
            id: requestId,
            waits_for_orders: false,
        });
        return new StepResponse<TurnToErase>({
            mail,
            turn: Turn.Erase,
        });
    },
);

const beginErasing = createWorkflow(
    'begin-erasing-person',
    ({ requestId }: WorkflowData<{ readonly requestId: string }>) => {
        const { mail, turn } = takeTurnStep(requestId);
        when(
            'the-person-has-an-address',
            { mail },
            (given) => given.mail !== null,
        ).then(() => {
            queueMessage(
                transform({ mail, requestId }, (given) => ({
                    key: mailKeyOf(given.requestId),
                    kind: MessageKind.PrivacyErased,
                    receiver: given.mail,
                    subject: { id: given.requestId, type: 'privacy_request' },
                    values: {},
                })),
            );
        });
        return new WorkflowResponse(turn);
    },
);

async function findMailOnItsWay(
    scope: MedusaContainer,
    requestId: string,
): Promise<string | undefined> {
    const [waiting] = await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listMessages(
            {
                key: mailKeyOf(requestId),
                state: [MessageState.Open, MessageState.Sending],
            },
            { select: ['id'], take: 1 },
        );
    return waiting?.id;
}

async function sendMailFirst(
    scope: MedusaContainer,
    requestId: string,
): Promise<boolean> {
    const messageId = await findMailOnItsWay(scope, requestId);
    if (messageId === undefined) {
        return true;
    }
    await sendOneMessage(scope, { messageId });
    for (let look = 0; look < LOOKS; look += 1) {
        if ((await findMailOnItsWay(scope, requestId)) === undefined) {
            return true;
        }
        await wait(TIME_BETWEEN_LOOKS_MS);
    }
    return false;
}

function isTooLate({ startedAt }: ErasePlan): boolean {
    return (
        startedAt !== null &&
        addDays(new Date(startedAt), DAYS_TO_TRY) <= new Date()
    );
}

async function giveUp(
    scope: MedusaContainer,
    requestId: string,
    startedAt: string,
): Promise<void> {
    await raiseAlertAlone(scope).run({
        input: {
            kind: AlertKind.EraseFailed,
            subject: { id: requestId, type: 'privacy_request' },
            values: { confirmedAt: startedAt, requestId },
        },
    });
    await peopleOf(scope).updatePrivacyRequests({
        done_at: new Date(),
        id: requestId,
        next_attempt_at: null,
        state: PrivacyState.Failed,
    });
}

async function eraseNow(
    scope: MedusaContainer,
    requestId: string,
): Promise<void> {
    const people = peopleOf(scope);
    const request = await requirePrivacyRequest(scope, requestId);
    const plan = openPlan(request.file);
    if (plan.person === null || plan.startedAt === null) {
        throw new Error(`Request ${requestId} has no plan to erase.`);
    }
    if (!isTooLate(plan) && !(await sendMailFirst(scope, requestId))) {
        return;
    }
    const before = SourceStates.parse(request.source_states);
    const finished = new Set(
        Object.values(PersonSourceName).filter((name) => before[name]?.isDone),
    );
    const results = await erasePersonData(scope, plan.person, finished);
    const states: SourceStates = {
        ...before,
        ...Object.fromEntries(
            results.map(({ erased, isDone, name }) => [
                name,
                { erased: erased + (before[name]?.erased ?? 0), isDone },
            ]),
        ),
    };
    if (Object.values(states).every(({ isDone }) => isDone)) {
        await people.updatePrivacyRequests({
            contact: null,
            done_at: new Date(),
            file: null,
            id: requestId,
            next_attempt_at: null,
            source_states: states,
            state: PrivacyState.Done,
        });
        return;
    }
    await people.updatePrivacyRequests({
        id: requestId,
        source_states: states,
    });
    if (isTooLate(plan)) {
        await giveUp(scope, requestId, plan.startedAt);
    }
}

const eraseStep = createStep(
    'erase-data-of-person',
    async (requestId: string, { container }) => {
        await eraseNow(container, requestId);
        return new StepResponse(requestId);
    },
);

const erasePerson = createWorkflow(
    'erase-person',
    ({ requestId }: WorkflowData<{ readonly requestId: string }>) =>
        new WorkflowResponse(eraseStep(requestId)),
);

export async function runErasing(
    scope: MedusaContainer,
    requestId: string,
): Promise<void> {
    const input = { requestId };
    const { result: turn } = await beginErasing(scope).run({ input });
    if (turn === Turn.Erase) {
        await erasePerson(scope).run({ input });
    }
}
