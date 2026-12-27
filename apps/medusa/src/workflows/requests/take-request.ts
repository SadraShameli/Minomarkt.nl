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
import { emitEventStep } from '@medusajs/medusa/core-flows';
import type { MailRequest } from '@minomarkt/emails/lib/values';
import { ShopEvent } from '@minomarkt/shared/events';
import { LimitName } from '@minomarkt/shared/limits';
import { cleanPhone } from '@minomarkt/shared/phone';
import type { RequestInput } from '@minomarkt/shared/shapes/requests';
import type { Locale } from '@minomarkt/shared/values/locale';
import { AlertKind, MessageKind } from '@minomarkt/shared/values/message-kinds';
import { FormKind, RequestBox } from '@minomarkt/shared/values/requests';

import { countAttempt } from '~/api/limits/count';
import { filled } from '~/lib/filled';
import { SmallLock } from '~/lib/locks';
import { textOrNull } from '~/lib/text-or-null';
import { REQUESTS_MODULE } from '~/modules/requests/index';
import type { RequestsService } from '~/modules/requests/service';
import {
    NO_MAIL_ROOM,
    type QueueAnswer,
    queueMessage,
    type QueueMessageInput,
} from '~/workflows/messages/queue-message';
import { raiseAlert } from '~/workflows/messages/raise-alert';

import {
    giveBackProof,
    type JudgedRequest,
    judgeRequest,
    type Verdict,
} from './judge';
import { type CountedLimit, giveBackMails, planMails } from './mails';
import { findRepeat, senderKeyOf, type SentRequest } from './repeat';
import { requestMailKey, RequestNote, skippedNote } from './request-views';
import { showRequest } from './show-request';

const TakenAs = {
    Dropped: 'dropped',
    New: 'new',
    Repeat: 'repeat',
} as const;

type TakenAs = (typeof TakenAs)[keyof typeof TakenAs];

type Taken =
    | { readonly as: typeof TakenAs.Dropped }
    | { readonly as: typeof TakenAs.New; readonly request: MailRequest }
    | {
          readonly as: typeof TakenAs.Repeat;
          readonly movedToInbox: boolean;
          readonly requestId: string;
      };

interface SaveRequestInput {
    readonly input: RequestInput;
    readonly language: Locale;
    readonly verdict: Verdict;
}

export interface TakenRequest {
    readonly isJudgedReal: boolean;
    readonly requestId: string | null;
}

interface TellPlan {
    readonly receipt: QueueMessageInput | null;
    readonly request: MailRequest | null;
    readonly toShop: QueueMessageInput | null;
}

const EVERYBODY = 'everybody';

const TELL_NOBODY: TellPlan = { receipt: null, request: null, toShop: null };

function requestsOf(scope: MedusaContainer): RequestsService {
    return scope.resolve<RequestsService>(REQUESTS_MODULE);
}

function contactOf({ answers, form }: RequestInput) {
    switch (form) {
        case FormKind.Catering: {
            return {
                email: null,
                name: answers.name,
                phone: cleanPhone(answers.phone),
            };
        }
        case FormKind.Contact: {
            return {
                email: answers.email.toLowerCase(),
                name: answers.name,
                phone: null,
            };
        }
        case FormKind.Newsletter: {
            return {
                email: answers.email.toLowerCase(),
                name: null,
                phone: null,
            };
        }
    }
}

function pageOf({ page }: RequestInput): string | null {
    return textOrNull(page.split(/[?#]/, 1)[0]);
}

async function moveToInbox(
    scope: MedusaContainer,
    id: string,
): Promise<boolean> {
    const requests = requestsOf(scope);
    return requests.underLock(SmallLock.request(id), async (context) => {
        const [request] = await requests.listFormRequests({ id }, {}, context);
        if (request?.box !== RequestBox.Doubtful) {
            return false;
        }
        const now = new Date();
        await requests.updateFormRequests(
            {
                box: RequestBox.Active,
                id,
                last_touched_at: now,
                revision: request.revision + 1,
            },
            context,
        );
        await requests.createFormRequestEvents(
            { action: RequestNote.FoundReal, request_id: id, time: now },
            context,
        );
        return true;
    });
}

async function putBackInDoubt(
    scope: MedusaContainer,
    id: string,
): Promise<void> {
    const requests = requestsOf(scope);
    await requests.underLock(SmallLock.request(id), async (context) => {
        const [request] = await requests.listFormRequests({ id }, {}, context);
        const [last] = await requests.listFormRequestEvents(
            { request_id: id },
            { order: { time: 'DESC' }, take: 1 },
            context,
        );
        if (!request || last?.action !== RequestNote.FoundReal) {
            return;
        }
        await requests.updateFormRequests(
            {
                box: RequestBox.Doubtful,
                id,
                revision: request.revision + 1,
            },
            context,
        );
        await requests.deleteFormRequestEvents([last.id], context);
    });
}

async function isDropped({ box, input }: SentRequest): Promise<boolean> {
    if (input.form !== FormKind.Newsletter || box !== RequestBox.Doubtful) {
        return false;
    }
    const { allowed } = await countAttempt(
        LimitName.DoubtfulNewsletterEntry,
        EVERYBODY,
    );
    return !allowed;
}

async function writeRequest(
    scope: MedusaContainer,
    { box, input, sentAt }: SentRequest,
    language: Locale,
    context: Context,
): Promise<MailRequest> {
    const requests = requestsOf(scope);
    const request = await requests.createFormRequests(
        {
            ...contactOf(input),
            answers: { ...input.answers },
            box,
            form: input.form,
            language,
            last_touched_at: sentAt,
            page: pageOf(input),
            repeat_key: senderKeyOf(input),
        },
        context,
    );
    await requests.createFormRequestEvents(
        {
            action: RequestNote.Received,
            request_id: request.id,
            time: sentAt,
        },
        context,
    );
    return showRequest({ ...request, created_at: sentAt });
}

async function saveRequest(
    scope: MedusaContainer,
    { input, language, verdict: { box } }: SaveRequestInput,
): Promise<Taken> {
    const lock = SmallLock.requestSender(input.form, senderKeyOf(input));
    const saved = await requestsOf(scope).underLock(lock, async (context) => {
        const sent: SentRequest = { box, input, sentAt: new Date() };
        const repeat = await findRepeat(scope, sent, context);
        if (repeat !== null) {
            await requestsOf(scope).updateFormRequests(
                { id: repeat.earlier.id, language },
                context,
            );
            return { as: TakenAs.Repeat, ...repeat } as const;
        }
        return (await isDropped(sent))
            ? ({ as: TakenAs.Dropped } as const)
            : ({
                  as: TakenAs.New,
                  request: await writeRequest(scope, sent, language, context),
              } as const);
    });
    if (saved.as !== TakenAs.Repeat) {
        return saved;
    }
    const { earlier, movesToInbox } = saved;
    return {
        as: TakenAs.Repeat,
        movedToInbox: movesToInbox && (await moveToInbox(scope, earlier.id)),
        requestId: earlier.id,
    };
}

const judgeRequestStep = createStep(
    'judge-request',
    async (judged: JudgedRequest) => {
        const verdict = await judgeRequest(judged);
        return new StepResponse(verdict, verdict.usedProof);
    },
    async (usedProof) => {
        if (usedProof) {
            await giveBackProof(usedProof);
        }
    },
);

const saveRequestStep = createStep(
    'save-request',
    async (input: SaveRequestInput, { container }) => {
        const taken = await saveRequest(container, input);
        return new StepResponse<Taken, Taken>(taken, taken);
    },
    async (taken, { container }) => {
        if (taken?.as === TakenAs.New) {
            await requestsOf(container).deleteFormRequests(taken.request.id);
        }
        if (taken?.as === TakenAs.Repeat && taken.movedToInbox) {
            await putBackInDoubt(container, taken.requestId);
        }
    },
);

function isReceipt({ kind }: QueueMessageInput): boolean {
    return kind === MessageKind.FormReceipt;
}

function toldRequest(taken: Taken): MailRequest | null {
    return taken.as === TakenAs.New && taken.request.box !== RequestBox.Spam
        ? taken.request
        : null;
}

const planMailsStep = createStep(
    'plan-request-mails',
    async (taken: Taken, { container }) => {
        const request = toldRequest(taken);
        if (request === null) {
            return new StepResponse<TellPlan, CountedLimit[]>(TELL_NOBODY, []);
        }
        const { counted, isReceiptLeftOut, queued, skipped } = await planMails(
            container,
            request,
        );
        const notes = [
            ...skipped.map((kind) => skippedNote(kind)),
            ...(isReceiptLeftOut ? [RequestNote.ReceiptLeftOut] : []),
        ];
        if (notes.length > 0) {
            await requestsOf(container).createFormRequestEvents(
                notes.map((action) => ({
                    action,
                    request_id: request.id,
                    time: new Date(),
                })),
            );
        }
        const mails = queued.map((kind): QueueMessageInput => {
            const mail = {
                key: requestMailKey(request.id, kind),
                subject: { id: request.id, type: 'request' },
            };
            return kind === MessageKind.FormReceipt
                ? { ...mail, kind, receiver: request.email, values: {} }
                : { ...mail, kind, values: { request } };
        });
        return new StepResponse<TellPlan, CountedLimit[]>(
            {
                receipt: mails.find(isReceipt) ?? null,
                request,
                toShop: mails.find((mail) => !isReceipt(mail)) ?? null,
            },
            [...counted],
        );
    },
    async (counted) => {
        await giveBackMails(counted ?? []);
    },
);

interface UnsentMail {
    readonly answer: QueueAnswer;
    readonly note: RequestNote;
    readonly requestId: string;
}

const noteUnsentMail = createStep(
    'note-unsent-request-mail',
    async ({ answer, note, requestId }: UnsentMail, { container }) => {
        if (answer !== NO_MAIL_ROOM) {
            return new StepResponse<undefined, string | null>(undefined, null);
        }
        const { id } = await requestsOf(container).createFormRequestEvents({
            action: note,
            request_id: requestId,
            time: new Date(),
        });
        return new StepResponse<undefined, string | null>(undefined, id);
    },
    async (id, { container }) => {
        if (id) {
            await requestsOf(container).deleteFormRequestEvents([id]);
        }
    },
);

export const takeRequest = createWorkflow(
    'take-request',
    (judged: WorkflowData<JudgedRequest>) => {
        const verdict = judgeRequestStep(judged);
        const taken = saveRequestStep({
            input: judged.input,
            language: judged.language,
            verdict,
        });
        const plan = planMailsStep(taken);
        when(
            'queue-shop-mail',
            { plan },
            ({ plan: { toShop } }) => toShop !== null,
        ).then(() => {
            const answer = queueMessage(
                transform({ plan }, (work) => filled(work.plan.toShop)),
            ).config({ name: 'queue-mail-to-shop' });
            noteUnsentMail(
                transform({ answer, plan }, (work) => ({
                    answer: work.answer,
                    note: RequestNote.ShopMailSkipped,
                    requestId: filled(work.plan.request).id,
                })),
            ).config({ name: 'note-unsent-mail-to-shop' });
        });
        when(
            'queue-receipt',
            { plan },
            ({ plan: { receipt } }) => receipt !== null,
        ).then(() => {
            const answer = queueMessage(
                transform({ judged, plan }, (work) => ({
                    ...filled(work.plan.receipt),
                    language: work.judged.language,
                })),
            ).config({ name: 'queue-form-receipt' });
            noteUnsentMail(
                transform({ answer, plan }, (work) => ({
                    answer: work.answer,
                    note: RequestNote.ReceiptSkipped,
                    requestId: filled(work.plan.request).id,
                })),
            ).config({ name: 'note-unsent-form-receipt' });
        });
        when(
            'tell-staff',
            { plan },
            ({ plan: { request } }) => request !== null,
        ).then(() => {
            const told = transform({ plan }, (work) => {
                const request = filled(work.plan.request);
                return {
                    event: { requestId: request.id },
                    subject: { id: request.id, type: 'request' },
                    values: { request },
                };
            });
            raiseAlert(AlertKind.RequestNew, told.subject, told.values);
            emitEventStep({
                data: told.event,
                eventName: ShopEvent.RequestReceived,
            });
        });
        return new WorkflowResponse(
            transform({ taken, verdict }, (work): TakenRequest => {
                const isJudgedReal = work.verdict.box === RequestBox.Active;
                switch (work.taken.as) {
                    case TakenAs.Dropped: {
                        return { isJudgedReal, requestId: null };
                    }
                    case TakenAs.New: {
                        return {
                            isJudgedReal,
                            requestId: work.taken.request.id,
                        };
                    }
                    case TakenAs.Repeat: {
                        return {
                            isJudgedReal,
                            requestId: work.taken.requestId,
                        };
                    }
                }
            }),
        );
    },
);
