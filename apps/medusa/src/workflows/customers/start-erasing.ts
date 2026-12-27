import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { emitEventStep } from '@medusajs/medusa/core-flows';
import { ShopEvent } from '@minomarkt/shared/events';
import { ProblemCode } from '@minomarkt/shared/problems';
import { PrivacyKind, PrivacyState } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { ordersText } from '~/lib/count-text';
import { personKeys } from '~/lib/person-key';
import { throwProblem } from '~/lib/problem';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';
import {
    askConfirmation,
    useConfirmation,
} from '~/modules/staff/access/confirm';
import { logFault, type StaffAct } from '~/modules/staff/access/log-fault';
import { actorOf } from '~/modules/staff/access/log';

import { logAction } from '../access/log-action.ts';
import { sealPlan } from './erase-person.ts';
import { AskedPerson, questionOf } from './privacy-question.ts';
import {
    findCheckedPerson,
    previewPersonData,
    readOpenOrderIds,
} from './read/data-preview.ts';
import { type Confirmed, isConfirmed } from './staff-act.ts';

export const ErasePersonInput = AskedPerson.strict();

const NOT_ANSWERED = [
    PrivacyState.Confirmed,
    PrivacyState.Waiting,
    PrivacyState.Working,
];

interface AskErasingInput extends StaffAct {
    readonly asked: AskedPerson;
    readonly key: string;
    readonly subject: string | null;
    readonly waitsForOrders: boolean;
}

export interface AskedErasing {
    readonly requestId: string;
    readonly waitsForOrders: boolean;
}

function contactOf(asked: AskedPerson): {
    readonly contact: string;
    readonly email_key: string | null;
    readonly phone_key: string | null;
} {
    const { email, provenPhone } = questionOf(asked);
    const { emailKey, phoneKey } = personKeys({ email, phone: provenPhone });
    return {
        contact: email ?? provenPhone ?? '',
        email_key: emailKey ?? null,
        phone_key: phoneKey ?? null,
    };
}

const saveRequestStep = createStep(
    'save-request-to-erase',
    async (
        { asked, person, waitsForOrders }: AskErasingInput,
        { container },
    ) => {
        const people = container.resolve<PeopleService>(PEOPLE_MODULE);
        const { contact, ...keys } = contactOf(asked);
        const [known] = await people.listPrivacyRequests(
            { contact, kind: PrivacyKind.Erase, state: NOT_ANSWERED },
            { take: 1 },
        );
        if (known) {
            throwProblem(ProblemCode.AlreadyDone, {
                at: known.created_at.toISOString(),
                person: null,
                state: known.state,
            });
        }
        const { id } = await people.createPrivacyRequests({
            contact,
            ...keys,
            file: sealPlan({
                leaveOut: [...asked.leaveOut],
                person: null,
                startedAt: null,
            }),
            kind: PrivacyKind.Erase,
            person: person.id,
            state: PrivacyState.Confirmed,
            waits_for_orders: waitsForOrders,
        });
        return new StepResponse(id, id);
    },
    async (id, { container }) => {
        if (id) {
            await container
                .resolve<PeopleService>(PEOPLE_MODULE)
                .deletePrivacyRequests(id);
        }
    },
);

const askErasing = createWorkflow(
    'ask-to-erase-person',
    (input: WorkflowData<AskErasingInput>) => {
        const requestId = saveRequestStep(input);
        emitEventStep({
            eventName: ShopEvent.PrivacyConfirmed,
            data: { requestId },
        });
        logAction(
            transform({ input, requestId }, (given) => ({
                action: StaffAction.PersonErase,
                channel: given.input.channel,
                details: {
                    requestId: given.requestId,
                    waitsForOrders: given.input.waitsForOrders,
                },
                key: given.input.key,
                person: actorOf(given.input.person),
                result: ActionResult.Done,
                subject: given.input.subject,
            })),
        );
        return new WorkflowResponse(requestId);
    },
);

function subjectOf({
    customerIds,
    orderIds,
}: {
    readonly customerIds: readonly string[];
    readonly orderIds: readonly string[];
}): string | null {
    return customerIds[0] ?? orderIds[0] ?? null;
}

async function ask(
    scope: MedusaContainer,
    act: StaffAct,
    asked: AskedPerson,
): Promise<never> {
    const [{ person }, { name, orders, parts }] = await Promise.all([
        findCheckedPerson(scope, asked),
        previewPersonData(scope, asked),
    ]);
    const chosen = orders.filter(({ id }) => person.orderIds.includes(id));
    if (parts.length === 0 && person.customerIds.length === 0) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    const open = chosen.filter(({ isOpen }) => isOpen);
    return askConfirmation(
        scope,
        act.person,
        StaffAction.PersonErase,
        { asked },
        [
            `Je wist alle gegevens van ${name || 'deze persoon'} (${asked.contact}).`,
            `Van ${ordersText(chosen.length)} blijven alleen gerechten en bedragen over.`,
            ...(open.length > 0
                ? [
                      `Het wissen wacht tot dit klaar is: ${open.map(({ number }) => `#${number}`).join(', ')}.`,
                  ]
                : []),
            'Dit kan niet ongedaan worden gemaakt.',
        ],
        { subject: subjectOf(person) },
    );
}

export async function startErasing(
    scope: MedusaContainer,
    act: StaffAct,
    body: AskedPerson | Confirmed,
): Promise<AskedErasing> {
    const action = StaffAction.PersonErase;
    if (!isConfirmed(body)) {
        return logFault(scope, act, { action, subject: null }, () =>
            ask(scope, act, body),
        );
    }
    const { asked } = z.object({ asked: AskedPerson }).parse(
        await useConfirmation(scope, act.person, body.confirmation, {
            action,
            channel: act.channel,
        }),
    );
    return logFault(scope, act, { action, subject: null }, async () => {
        const { person } = await findCheckedPerson(scope, asked);
        const open = await readOpenOrderIds(scope, person.orderIds);
        const waitsForOrders = open.size > 0;
        const { result } = await askErasing(scope).run({
            input: {
                ...act,
                asked,
                key: `erase-person:${randomUUID()}`,
                subject: subjectOf(person),
                waitsForOrders,
            },
        });
        return { requestId: result, waitsForOrders };
    });
}
