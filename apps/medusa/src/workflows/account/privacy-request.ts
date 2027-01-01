import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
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
import { ShopEvent } from '@minomarkt/shared/events';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { CodeInput, Id } from '@minomarkt/shared/shapes/basics';
import type {
    PrivacyAsked,
    PrivacyInput,
} from '@minomarkt/shared/shapes/privacy';
import type { Locale } from '@minomarkt/shared/values/locale';
import { AlertKind, MessageKind } from '@minomarkt/shared/values/message-kinds';
import { OrderState, RefundState } from '@minomarkt/shared/values/order';
import {
    LinkKind,
    PrivacyKind,
    PrivacyState,
} from '@minomarkt/shared/values/people';

import { idsOf } from '~/lib/ids-of';
import { SmallLock, underSmallLock } from '~/lib/locks';
import { personKeys } from '~/lib/person-key';
import { throwProblem } from '~/lib/problem';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { PaymentsService } from '~/modules/payments/service';
import { PEOPLE_MODULE } from '~/modules/people/index';
import type { PrivacyRequest } from '~/modules/people/models/privacy-request';
import type { PeopleService } from '~/modules/people/service';
import { raiseAlert } from '~/workflows/messages/raise-alert';

import { allowAccountMail } from './allow-mail';
import { mailLink } from './mail-link';
import { useOneTimeLink } from './one-time-links';

type RequestRow = InferTypeOf<typeof PrivacyRequest>;

export interface AskPrivacyInput extends PrivacyInput {
    readonly customerId: Id;
    readonly language: Locale;
}

interface FoundRequest extends PrivacyAsked {
    readonly email: string;
    readonly id: string;
    readonly needsLink: boolean;
}

interface Confirmation extends CodeInput {
    readonly language: Locale;
}

interface ConfirmedRequest extends PrivacyAsked {
    readonly confirmedAt: string;
    readonly id: string;
    readonly isNew: boolean;
}

const CONFIRM_MAILS = {
    [PrivacyKind.Copy]: MessageKind.PrivacyConfirmCopy,
    [PrivacyKind.Erase]: MessageKind.PrivacyConfirmErase,
} as const;

const NOT_ANSWERED: readonly PrivacyState[] = [
    PrivacyState.Asked,
    PrivacyState.Confirmed,
    PrivacyState.Waiting,
    PrivacyState.Working,
];

const NOT_FINISHED: readonly OrderState[] = [
    OrderState.WaitingForPayment,
    OrderState.PaymentExpired,
    OrderState.Received,
    OrderState.Preparing,
    OrderState.Ready,
    OrderState.CancelRequested,
];

const REFUND_ENDED: readonly RefundState[] = [
    RefundState.Done,
    RefundState.Failed,
];

async function readOrderIdsOfAccount(
    scope: MedusaContainer,
    email: string,
): Promise<string[]> {
    const [customer] = await scope
        .resolve(Modules.CUSTOMER)
        .listCustomers(
            { email, has_account: true },
            { select: ['id'], take: 1 },
        );
    if (!customer) {
        return [];
    }
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'order',
            fields: ['id'],
            filters: { customer_id: customer.id },
        });
    return idsOf(data);
}

export async function readOpenOrderIds(
    scope: MedusaContainer,
    orderIds: readonly string[],
): Promise<ReadonlySet<string>> {
    if (orderIds.length === 0) {
        return new Set();
    }
    const [records, refunds] = await Promise.all([
        scope
            .resolve<OrdersService>(ORDERS_MODULE)
            .listOrderRecords(
                { order_id: [...orderIds], state: [...NOT_FINISHED] },
                { select: ['id', 'order_id'] },
            ),
        scope.resolve<PaymentsService>(PAYMENTS_MODULE).listRefundRecords(
            {
                order_id: [...orderIds],
                state: { $nin: [...REFUND_ENDED] },
            },
            { select: ['id', 'order_id'] },
        ),
    ]);
    return new Set([...records, ...refunds].map((row) => row.order_id));
}

async function hasOpenOrders(
    scope: MedusaContainer,
    email: string,
): Promise<boolean> {
    const orders = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderRecords(
            {
                $or: [
                    { email_key: emailKeyOf(email) },
                    { order_id: await readOrderIdsOfAccount(scope, email) },
                ],
            },
            { select: ['id', 'order_id'] },
        );
    const open = await readOpenOrderIds(
        scope,
        orders.map(({ order_id }) => order_id),
    );
    return open.size > 0;
}

function emailKeyOf(email: string): string {
    const { emailKey } = personKeys({ email });
    if (emailKey === undefined) {
        throw new Error('A privacy request needs an address');
    }
    return emailKey;
}

async function hasOpenLink(
    people: PeopleService,
    requestId: string,
): Promise<boolean> {
    const [link] = await people.listOneTimeLinks(
        {
            expires_at: { $gt: new Date() },
            kind: LinkKind.Privacy,
            subject: requestId,
            used_at: null,
        },
        { select: ['id'], take: 1 },
    );
    return link !== undefined;
}

async function readWaiting(
    scope: MedusaContainer,
    kind: PrivacyKind,
    email: string,
): Promise<boolean> {
    return kind === PrivacyKind.Erase && (await hasOpenOrders(scope, email));
}

const findRequestStep = createStep(
    'find-privacy-request',
    async ({ customerId, kind, language }: AskPrivacyInput, { container }) => {
        const people = container.resolve<PeopleService>(PEOPLE_MODULE);
        const customer = await container
            .resolve(Modules.CUSTOMER)
            .retrieveCustomer(customerId, { select: ['id', 'email'] });
        if (!customer.email) {
            return throwProblem(ProblemCode.NotFound, {});
        }
        const email = customer.email.toLowerCase();
        const emailKey = emailKeyOf(email);
        const waitsForOrders = await readWaiting(container, kind, email);
        return underSmallLock(
            container,
            SmallLock.address(emailKey),
            async () => {
                const [known] = await people.listPrivacyRequests(
                    {
                        email_key: emailKey,
                        kind,
                        state: [...NOT_ANSWERED],
                    },
                    { order: { created_at: 'ASC', id: 'ASC' }, take: 1 },
                );
                if (known) {
                    const found: FoundRequest = {
                        email,
                        id: known.id,
                        kind,
                        needsLink:
                            known.state === PrivacyState.Asked &&
                            !(await hasOpenLink(people, known.id)),
                        waitsForOrders,
                    };
                    return new StepResponse<FoundRequest, string | null>(
                        found,
                        null,
                    );
                }
                const { id } = await people.createPrivacyRequests({
                    contact: email,
                    email_key: emailKey,
                    kind,
                    language,
                    waits_for_orders: waitsForOrders,
                });
                const made: FoundRequest = {
                    email,
                    id,
                    kind,
                    needsLink: true,
                    waitsForOrders,
                };
                return new StepResponse<FoundRequest, string | null>(made, id);
            },
        );
    },
    async (id, { container }) => {
        if (id) {
            await container
                .resolve<PeopleService>(PEOPLE_MODULE)
                .deletePrivacyRequests(id);
        }
    },
);

const confirmRequestStep = createStep(
    'confirm-privacy-request',
    async (
        {
            requestId,
            language,
        }: { readonly requestId: string | null; readonly language: Locale },
        { container },
    ) => {
        const people = container.resolve<PeopleService>(PEOPLE_MODULE);
        const [request]: (RequestRow | undefined)[] =
            requestId === null
                ? []
                : await people.listPrivacyRequests(
                      { id: requestId },
                      { take: 1 },
                  );
        if (!request?.contact) {
            return throwProblem(ProblemCode.LinkUnknown, {});
        }
        const { contact, id, kind, state, waits_for_orders } = request;
        const isNew = state === PrivacyState.Asked;
        const waitsForOrders = isNew
            ? await readWaiting(container, kind, contact)
            : waits_for_orders;
        if (isNew) {
            await people.updatePrivacyRequests({
                id,
                language,
                state: PrivacyState.Confirmed,
                waits_for_orders: waitsForOrders,
            });
        }
        const confirmed: ConfirmedRequest = {
            confirmedAt: new Date().toISOString(),
            id,
            isNew,
            kind,
            waitsForOrders,
        };
        return new StepResponse(
            confirmed,
            isNew ? { id, language: request.language, waits_for_orders } : null,
        );
    },
    async (previous, { container }) => {
        if (previous) {
            await container
                .resolve<PeopleService>(PEOPLE_MODULE)
                .updatePrivacyRequests({
                    ...previous,
                    state: PrivacyState.Asked,
                });
        }
    },
);

export const askPrivacy = createWorkflow(
    'ask-privacy',
    (input: WorkflowData<AskPrivacyInput>) => {
        const request = findRequestStep(input);
        when(
            'request-needs-a-link',
            { request },
            (given) => given.request.needsLink,
        ).then(() => {
            const mail = transform(
                { request },
                (given) => CONFIRM_MAILS[given.request.kind],
            );
            allowAccountMail(mail);
            mailLink(
                transform({ input, mail, request }, (given) => ({
                    customerId: given.input.customerId,
                    kind: given.mail,
                    language: given.input.language,
                    link: {
                        kind: LinkKind.Privacy,
                        subject: given.request.id,
                        target: given.request.email,
                    },
                    receiver: given.request.email,
                })),
            );
        });
        return new WorkflowResponse(
            transform({ request }, (given): PrivacyAsked => ({
                kind: given.request.kind,
                waitsForOrders: given.request.waitsForOrders,
            })),
        );
    },
);

export const confirmPrivacy = createWorkflow(
    'confirm-privacy',
    (input: WorkflowData<Confirmation>) => {
        const link = useOneTimeLink({
            code: input.code,
            kind: LinkKind.Privacy,
        });
        const request = confirmRequestStep({
            language: input.language,
            requestId: link.subject,
        });
        when(
            'request-is-confirmed-now',
            { request },
            (given) => given.request.isNew,
        ).then(() => {
            const alert = transform({ request }, (given) => ({
                subject: { id: given.request.id, type: 'privacy_request' },
                values: {
                    confirmedAt: given.request.confirmedAt,
                    request: given.request.kind,
                    requestId: given.request.id,
                },
            }));
            raiseAlert(AlertKind.PrivacyRequest, alert.subject, alert.values);
            emitEventStep({
                eventName: ShopEvent.PrivacyConfirmed,
                data: { requestId: request.id },
            });
        });
        return new WorkflowResponse(
            transform({ request }, (given): PrivacyAsked => ({
                kind: given.request.kind,
                waitsForOrders: given.request.waitsForOrders,
            })),
        );
    },
);
