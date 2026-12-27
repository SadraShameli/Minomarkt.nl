import { randomUUID } from 'node:crypto';

import type { Context, MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    when,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { captureError } from '@minomarkt/observability/logger';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Id } from '@minomarkt/shared/shapes/basics';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import type { Channel } from '@minomarkt/shared/values/people';
import {
    FormKind,
    RequestAction,
    RequestBox,
} from '@minomarkt/shared/values/requests';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { SmallLock } from '~/lib/locks';
import { readProblem, throwProblem } from '~/lib/problem';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PeopleService } from '~/modules/people/service';
import { REQUESTS_MODULE } from '~/modules/requests/index';
import type { RequestsService } from '~/modules/requests/service';
import {
    askConfirmation,
    useConfirmation,
} from '~/modules/staff/access/confirm';
import { actorOf, writeLog, writeRefused } from '~/modules/staff/access/log';
import { findMember } from '~/modules/staff/access/staff-person';
import { STAFF_MODULE } from '~/modules/staff/index';
import type { StaffService } from '~/modules/staff/service';

import { logAction } from '../access/log-action.ts';
import { cancelSignups, eraseSignups } from '../newsletter/end-signups.ts';
import { startSignup } from '../newsletter/signup.ts';
import {
    ACTION_LABELS,
    isPossible,
    MANY_ACTIONS,
    type RequestPosition,
} from './request-views.ts';
import type { RequestRow } from './show-request.ts';

const MOST_AT_ONCE = 50;

const Revision = z.int().positive();

const Confirmed = z.strictObject({ confirmation: z.string().min(1) });

export const HandleOneBody = z.union([
    Confirmed,
    z.strictObject({
        action: z.literal(RequestAction.Assign),
        assignTo: Id,
        revision: Revision,
    }),
    z.strictObject({
        action: z.enum(RequestAction).exclude(['Assign']),
        revision: Revision,
    }),
]);

export type HandleOneBody = z.infer<typeof HandleOneBody>;

const Chosen = z.object({ id: Id, revision: Revision });

export const HandleManyBody = z.union([
    Confirmed,
    z.strictObject({
        action: z.enum([...new Set(Object.values(MANY_ACTIONS).flat())]),
        requests: z.array(Chosen).min(1).max(MOST_AT_ONCE),
    }),
]);

export type HandleManyBody = z.infer<typeof HandleManyBody>;

const Asked = z.object({
    action: z.enum(RequestAction),
    assignTo: Id.nullable(),
    isMany: z.boolean(),
    requests: z.array(Chosen).min(1).max(MOST_AT_ONCE),
});

type Asked = z.infer<typeof Asked>;

export interface HandledRequests {
    readonly changed: readonly string[];
    readonly skipped: readonly {
        readonly id: string;
        readonly problem: ProblemCode;
    }[];
}

export interface HandleRequestInput {
    readonly action: RequestAction;
    readonly assignTo: string | null;
    readonly channel: Channel;
    readonly person: StaffPerson;
    readonly requestId: string;
    readonly revision: number;
}

interface HandledRequest {
    readonly form: FormKind;
}

type Position = {
    -readonly [Field in keyof RequestPosition]: RequestRow[Field];
};

interface UndoChange {
    readonly eventId: string;
    readonly position: Position;
    readonly requestId: string;
    readonly revision: number;
}

function requestsOf(scope: MedusaContainer): RequestsService {
    return scope.resolve<RequestsService>(REQUESTS_MODULE);
}

async function readNow(
    scope: MedusaContainer,
    request: RequestRow,
    context: Context,
) {
    const [last] = await requestsOf(scope).listFormRequestEvents(
        { request_id: request.id },
        { order: { time: 'DESC' }, take: 1 },
        context,
    );
    const [member] = last?.person
        ? await scope
              .resolve<StaffService>(STAFF_MODULE)
              .listStaffMembers({ id: last.person }, { take: 1 })
        : [];
    return {
        at: last?.time.toISOString() ?? null,
        person: member?.name ?? null,
        state: request.box,
        start: null,
    };
}

async function findChangeable(
    scope: MedusaContainer,
    { action, assignTo, requestId, revision }: HandleRequestInput,
    context: Context,
): Promise<RequestRow> {
    const [request] = await requestsOf(scope).listFormRequests(
        { id: requestId },
        {},
        context,
    );
    if (!request) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    if (request.revision !== revision) {
        throwProblem(
            ProblemCode.ChangedMeanwhile,
            await readNow(scope, request, context),
        );
    }
    const isSamePerson =
        action === RequestAction.Assign && request.assigned_to === assignTo;
    if (!isPossible(action, request) || isSamePerson) {
        throwProblem(
            ProblemCode.NotPossibleNow,
            await readNow(scope, request, context),
        );
    }
    return request;
}

function newPosition(
    action: RequestAction,
    assignTo: string | null,
    now: Date,
): Partial<Position> {
    switch (action) {
        case RequestAction.Read: {
            return { read: true };
        }
        case RequestAction.Unread: {
            return { read: false };
        }
        case RequestAction.Spam: {
            return { box: RequestBox.Spam };
        }
        case RequestAction.Trash: {
            return { box: RequestBox.Trash };
        }
        case RequestAction.Restore: {
            return { box: RequestBox.Active };
        }
        case RequestAction.Assign: {
            return { assigned_to: assignTo };
        }
        case RequestAction.Unassign: {
            return { assigned_to: null };
        }
        case RequestAction.Close: {
            return { closed_at: now };
        }
        case RequestAction.Reopen: {
            return { closed_at: null };
        }
        case RequestAction.Delete: {
            throw new Error('A deleted request has no new position');
        }
    }
}

const changeRequestStep = createStep(
    'change-request',
    async (input: HandleRequestInput, { container }) => {
        const { action, assignTo, person, requestId } = input;
        const requests = requestsOf(container);
        if (
            assignTo !== null &&
            (await findMember(container, { id: assignTo })) === null
        ) {
            throwProblem(ProblemCode.NotFound, {});
        }
        return requests.underLock(
            SmallLock.request(requestId),
            async (context) => {
                const request = await findChangeable(container, input, context);
                const now = new Date();
                const revision = request.revision + 1;
                await requests.updateFormRequests(
                    {
                        ...newPosition(action, assignTo, now),
                        id: requestId,
                        last_touched_at: now,
                        revision,
                    },
                    context,
                );
                const event = await requests.createFormRequestEvents(
                    {
                        action,
                        person: person.id,
                        request_id: requestId,
                        time: now,
                    },
                    context,
                );
                const { assigned_to, box, closed_at, form, read } = request;
                const handled: HandledRequest = { form };
                const undo: UndoChange = {
                    eventId: event.id,
                    position: { assigned_to, box, closed_at, read },
                    requestId,
                    revision,
                };
                return new StepResponse(handled, undo);
            },
        );
    },
    async (undo, { container }) => {
        if (!undo) {
            return;
        }
        const { eventId, position, requestId, revision } = undo;
        const requests = requestsOf(container);
        await requests.underLock(
            SmallLock.request(requestId),
            async (context) => {
                const [request] = await requests.listFormRequests(
                    { id: requestId },
                    {},
                    context,
                );
                if (request?.revision !== revision) {
                    return;
                }
                await requests.updateFormRequests(
                    { ...position, id: requestId, revision: revision + 1 },
                    context,
                );
                await requests.deleteFormRequestEvents([eventId], context);
            },
        );
    },
);

const checkDeletableStep = createStep(
    'check-deletable-request',
    async (input: HandleRequestInput, { container }) => {
        const { form } = await findChangeable(container, input, {});
        const handled: HandledRequest = { form };
        return new StepResponse(handled);
    },
);

const deleteRequestStep = createStep(
    'delete-request',
    async (input: HandleRequestInput, { container }) => {
        const { requestId } = input;
        const requests = requestsOf(container);
        await requests.underLock(
            SmallLock.request(requestId),
            async (context) => {
                await findChangeable(container, input, context);
                await eraseSignups(container, { request_id: requestId });
                await requests.deleteFormRequests([requestId], context);
            },
        );
        return new StepResponse(requestId);
    },
);

function lineOf(
    {
        action,
        assignTo,
        channel,
        person,
        requestId,
        revision,
    }: HandleRequestInput,
    { form }: HandledRequest,
) {
    return {
        action: StaffAction.RequestHandle,
        channel,
        details: {
            action,
            form,
            ...(assignTo === null ? {} : { assignedTo: assignTo }),
        },
        key: `${StaffAction.RequestHandle}:${requestId}:${revision}:${action}`,
        person: actorOf(person),
        result: ActionResult.Done,
        subject: requestId,
    };
}

export const handleRequest = createWorkflow(
    'handle-request',
    (input: WorkflowData<HandleRequestInput>) => {
        const deleted = when(
            'delete-one-request',
            { input },
            ({ input: { action } }) => action === RequestAction.Delete,
        ).then(() => {
            const handled = checkDeletableStep(input);
            logAction(
                transform({ handled, input }, (work) =>
                    lineOf(work.input, work.handled),
                ),
            ).config({ name: 'log-deleted-request' });
            deleteRequestStep(input);
            return handled;
        });
        const changed = when(
            'change-one-request',
            { input },
            ({ input: { action } }) => action !== RequestAction.Delete,
        ).then(() => {
            const handled = changeRequestStep(input);
            logAction(
                transform({ handled, input }, (work) =>
                    lineOf(work.input, work.handled),
                ),
            ).config({ name: 'log-changed-request' });
            return handled;
        });
        return new WorkflowResponse(
            transform({ changed, deleted }, (work) => ({
                form: (work.changed ?? work.deleted)?.form ?? null,
            })),
        );
    },
);

async function followNewsletter(
    scope: MedusaContainer,
    { action, requestId }: HandleRequestInput,
): Promise<void> {
    if (action === RequestAction.Spam || action === RequestAction.Trash) {
        await cancelSignups(scope, { request_id: requestId });
    }
    if (action !== RequestAction.Restore) {
        return;
    }
    const [signup] = await scope
        .resolve<PeopleService>(PEOPLE_MODULE)
        .listNewsletterSignups(
            { request_id: requestId },
            { select: ['id'], take: 1 },
        );
    if (!signup) {
        await startSignup(scope, requestId);
    }
}

async function carryOut(
    scope: MedusaContainer,
    input: HandleRequestInput,
): Promise<void> {
    const { result } = await handleRequest(scope).run({ input });
    if (result.form !== FormKind.Newsletter) {
        return;
    }
    try {
        await followNewsletter(scope, input);
    } catch (error) {
        captureError(
            new Error(
                `The signup did not follow the request ${input.requestId}`,
                { cause: error },
            ),
        );
    }
}

async function handleAndLog(
    scope: MedusaContainer,
    input: HandleRequestInput,
): Promise<void> {
    const { action, channel, person, requestId: subject } = input;
    try {
        await carryOut(scope, input);
    } catch (error) {
        const problem = readProblem(error)?.code;
        const entry = {
            action: StaffAction.RequestHandle,
            channel,
            details: { action, problem },
            subject,
        } as const;
        await (problem === undefined
            ? writeLog(scope, {
                  ...entry,
                  key: randomUUID(),
                  person: actorOf(person),
                  result: ActionResult.Failed,
              })
            : writeRefused(scope, actorOf(person), entry));
        throw error;
    }
}

function senderOf({ email, name, phone }: RequestRow): string {
    return name ?? email ?? phone ?? 'een onbekende afzender';
}

async function questionLine(
    scope: MedusaContainer,
    { action, assignTo, isMany, requests }: Asked,
): Promise<string> {
    if (isMany) {
        const count =
            requests.length === 1
                ? '1 aanvraag'
                : `${requests.length} aanvragen`;
        return action === RequestAction.Delete
            ? `${count} definitief verwijderen. Je kunt dit daarna niet herstellen.`
            : `${count}: ${ACTION_LABELS[action]}`;
    }
    const [request] = await requestsOf(scope).listFormRequests(
        { id: requests.map(({ id }) => id) },
        { take: 1 },
    );
    if (!request) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    const subject = `De aanvraag van ${senderOf(request)}`;
    if (action === RequestAction.Delete) {
        return `${subject} wordt definitief verwijderd. Je kunt die daarna niet herstellen.`;
    }
    if (assignTo === null) {
        return `${subject}: ${ACTION_LABELS[action]}`;
    }
    const member = await findMember(scope, { id: assignTo });
    return member === null
        ? throwProblem(ProblemCode.NotFound, {})
        : `${subject} toewijzen aan ${member.name}`;
}

export async function askToHandle(
    scope: MedusaContainer,
    person: StaffPerson,
    asked: Asked,
): Promise<never> {
    const [first] = asked.requests;
    return askConfirmation(
        scope,
        person,
        StaffAction.RequestHandle,
        asked,
        [await questionLine(scope, asked)],
        { subject: asked.isMany ? null : (first?.id ?? null) },
    );
}

export async function handleConfirmed(
    scope: MedusaContainer,
    person: StaffPerson,
    channel: Channel,
    code: string,
    onlyRequest: string | null,
): Promise<HandledRequests> {
    const { action, assignTo, isMany, requests } = Asked.parse(
        await useConfirmation(scope, person, code, {
            action: StaffAction.RequestHandle,
            channel,
        }),
    );
    if (isMany ? onlyRequest !== null : requests[0]?.id !== onlyRequest) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    const changed: string[] = [];
    const skipped: { id: string; problem: ProblemCode }[] = [];
    for (const { id, revision } of requests) {
        try {
            await handleAndLog(scope, {
                action,
                assignTo,
                channel,
                person,
                requestId: id,
                revision,
            });
            changed.push(id);
        } catch (error) {
            const problem = readProblem(error)?.code;
            if (!isMany || problem === undefined) {
                throw error;
            }
            skipped.push({ id, problem });
        }
    }
    return { changed, skipped };
}

export async function openRequest(
    scope: MedusaContainer,
    person: StaffPerson,
    requestId: string,
): Promise<void> {
    const requests = requestsOf(scope);
    await requests.underLock(SmallLock.request(requestId), async (context) => {
        const [request] = await requests.listFormRequests(
            { id: requestId },
            {},
            context,
        );
        if (!request) {
            throwProblem(ProblemCode.NotFound, {});
        }
        if (!isPossible(RequestAction.Read, request)) {
            return;
        }
        const now = new Date();
        await requests.updateFormRequests(
            { id: requestId, last_touched_at: now, read: true },
            context,
        );
        await requests.createFormRequestEvents(
            {
                action: RequestAction.Read,
                person: person.id,
                request_id: requestId,
                time: now,
            },
            context,
        );
    });
}
