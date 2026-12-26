import { setTimeout as pause } from 'node:timers/promises';

import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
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

import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { PEOPLE_MODULE } from '../../modules/people/index.ts';
import type { PeopleService } from '../../modules/people/service.ts';
import { SYSTEM_MODULE } from '../../modules/system/index.ts';
import type { SystemService } from '../../modules/system/service.ts';
import {
    decryptText,
    encryptText,
} from '../../modules/system/settings/cipher.ts';
import { queueMessage } from '../messages/queue-message.ts';
import { raiseAlertAlone } from '../messages/raise-alert.ts';
import { erasePersonData } from './erase/index.ts';
import { PersonSourceName } from './erase/source.ts';
import { requirePrivacyRequest } from './export-person.ts';
import { questionOf } from './privacy-question.ts';
import { readOpenOrderIds } from './read/data-preview.ts';
import { findPersonData } from './read/person-data.ts';

const MINUTES_FOR_ONE_TURN = 15;
const DAYS_TO_TRY = 7;
const LOOKS_AT_THE_MAIL = 15;
const PAUSE_BETWEEN_LOOKS_MS = 2000;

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

const OldCustomer = z.object({
    metadata: z.object({
        old_customer_number: z.coerce.string().min(1),
    }),
});

const MovedOrder = z.object({
    metadata: z.object({ old_id: z.union([z.number(), z.string()]) }),
});

export const EraseResult = z.object({
    oldOrders: texts,
    orders: z.number(),
});

export type EraseResult = z.infer<typeof EraseResult>;

function peopleOf(scope: MedusaContainer): PeopleService {
    return scope.resolve<PeopleService>(PEOPLE_MODULE);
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

async function readOldNumber(
    scope: MedusaContainer,
    customerIds: readonly string[],
): Promise<string | null> {
    if (customerIds.length === 0) {
        return null;
    }
    const customers = await scope
        .resolve(Modules.CUSTOMER)
        .listCustomers(
            { id: [...customerIds] },
            { select: ['id', 'metadata'] },
        );
    return (
        customers.flatMap(
            (customer) =>
                OldCustomer.safeParse(customer).data?.metadata
                    .old_customer_number ?? [],
        )[0] ?? null
    );
}

async function readOldOrders(
    scope: MedusaContainer,
    orderIds: readonly string[],
): Promise<string[]> {
    if (orderIds.length === 0) {
        return [];
    }
    const orders = await scope
        .resolve(Modules.ORDER)
        .listOrders(
            { id: [...orderIds] },
            { select: ['id', 'metadata'], take: orderIds.length },
        );
    const moved = orders
        .filter((order) => MovedOrder.safeParse(order).success)
        .map(({ id }) => id);
    if (moved.length === 0) {
        return [];
    }
    const records = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            { order_id: moved },
            {
                order: { visible_number: 'ASC' },
                select: ['id', 'visible_number'],
                take: moved.length,
            },
        );
    return records.map(({ visible_number: number }) => String(number));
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
            old_customer_number:
                request.old_customer_number ??
                (await readOldNumber(container, person.customerIds)),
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

async function isMailOnItsWay(
    scope: MedusaContainer,
    requestId: string,
): Promise<boolean> {
    const [waiting] = await scope
        .resolve<SystemService>(SYSTEM_MODULE)
        .listMessages(
            {
                key: mailKeyOf(requestId),
                state: [MessageState.Open, MessageState.Sending],
            },
            { select: ['id'], take: 1 },
        );
    return waiting !== undefined;
}

async function isMailGone(
    scope: MedusaContainer,
    requestId: string,
): Promise<boolean> {
    for (let look = 0; look < LOOKS_AT_THE_MAIL; look += 1) {
        if (!(await isMailOnItsWay(scope, requestId))) {
            return true;
        }
        await pause(PAUSE_BETWEEN_LOOKS_MS);
    }
    return !(await isMailOnItsWay(scope, requestId));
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
    if (!isTooLate(plan) && !(await isMailGone(scope, requestId))) {
        return;
    }
    const before = SourceStates.parse(request.source_states);
    const finished = new Set(
        Object.values(PersonSourceName).filter(
            (name) => before[name]?.isDone,
        ),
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
    if (Object.values(states).every((state) => state?.isDone)) {
        const { orderIds } = plan.person;
        const result: EraseResult = {
            oldOrders: await readOldOrders(scope, orderIds),
            orders: orderIds.length,
        };
        await people.updatePrivacyRequests({
            contact: null,
            done_at: new Date(),
            file: null,
            id: requestId,
            next_attempt_at: null,
            result,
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

export const erasePerson = createWorkflow(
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
