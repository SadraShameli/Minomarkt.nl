import type { BunRequest } from 'bun';
import { z } from 'zod';

import { goTo } from '../page.ts';
import { PageAction, showOverview, showPayment, showProblem } from './page.ts';
import {
    type Chargeback,
    type Message,
    MollieStore,
    type Payment,
    PaymentChoice,
    PaymentMethod,
    PaymentStatus,
    type Refund,
    RefundAnswer,
    RefundStatus,
    Refusal,
} from './store.ts';

const MESSAGE_TIME = 15_000;
const TURN = 1000;
const PROFILE_ID = 'pfl_pretend';
const HAL = 'application/hal+json';
const NO_IMAGE = 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg"/>';
const OWN_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
const METHOD_NAMES = {
    [PaymentMethod.Ideal]: 'iDEAL',
    [PaymentMethod.Card]: 'Card',
    [PaymentMethod.ApplePay]: 'Apple Pay',
    [PaymentMethod.Bancontact]: 'Bancontact',
    [PaymentMethod.PayPal]: 'PayPal',
} as const satisfies Record<PaymentMethod, string>;

interface Answer {
    readonly status: number;
    readonly body: unknown;
    readonly paymentId: string | null;
}

interface Settings {
    readonly port: number;
    readonly file: string;
    readonly now?: () => Date;
}

interface PretendMollie {
    readonly payNextWithoutWebhook: () => void;
    readonly address: string;
    readonly takeTurn: () => Promise<void>;
    readonly stop: () => Promise<void>;
}

function centsWritten(pattern: RegExp) {
    return z
        .string()
        .regex(pattern)
        .transform((value) => Number(value.replace(/\D/, '')))
        .pipe(z.int().positive());
}

const cents = centsWritten(/^\d+\.\d{2}$/);
const typedCents = centsWritten(/^\d+[.,]\d{2}$/);

const amount = z
    .object({ currency: z.literal('EUR'), value: cents })
    .transform((entry) => entry.value);

const address = z.url({ protocol: /^https?$/ });

const ownAddress = address.refine(
    (value) => OWN_HOSTS.has(new URL(value).hostname),
    'The pretend Mollie sends messages to this computer only',
);

const method = z.enum(PaymentMethod);

function onlyMethod(
    methods: PaymentMethod | PaymentMethod[],
): PaymentMethod | null {
    const [first, second] = [methods].flat();
    return first && !second ? first : null;
}

const newPayment = z
    .object({
        amount,
        description: z.string().min(1).max(255),
        redirectUrl: address,
        cancelUrl: address.nullish(),
        webhookUrl: ownAddress.nullish(),
        method: z.union([method, z.array(method).min(1)]).nullish(),
        metadata: z.unknown().optional(),
        locale: z.string().default('nl_NL'),
    })
    .transform((entry) => ({
        cents: entry.amount,
        description: entry.description,
        redirectUrl: entry.redirectUrl,
        cancelUrl: entry.cancelUrl ?? null,
        webhookUrl: entry.webhookUrl ?? null,
        method: onlyMethod(entry.method ?? []),
        metadata: entry.metadata ?? null,
        locale: entry.locale,
    }));

const newRefund = z
    .object({
        amount,
        description: z.string().max(255).default(''),
        metadata: z.unknown().optional(),
    })
    .transform((entry) => ({
        cents: entry.amount,
        description: entry.description,
        metadata: entry.metadata ?? null,
    }));

const noQuery = z.strictObject({});

const listQuery = z.strictObject({
    from: z.string().optional(),
    limit: z.coerce.number().int().min(1).max(250).default(50),
});

const choiceForm = z.object({ choice: z.enum(PaymentChoice) });

const overviewForm = z.object({
    action: z.enum([PageAction.Silence, PageAction.Speak]),
});

const paymentForm = z.discriminatedUnion('action', [
    z.object({ action: z.literal(PageAction.Silence) }),
    z.object({ action: z.literal(PageAction.Speak) }),
    z.object({
        action: z.literal(PageAction.RefundAnswer),
        answer: z.enum(RefundAnswer),
    }),
    z.object({ action: z.literal(PageAction.Refund), amount: typedCents }),
    z.object({ action: z.literal(PageAction.FinishRefund), id: z.string() }),
    z.object({ action: z.literal(PageAction.FailRefund), id: z.string() }),
    z.object({ action: z.literal(PageAction.ChargeBack), amount: typedCents }),
    z.object({
        action: z.literal(PageAction.ReverseChargeback),
        id: z.string(),
    }),
    z.object({ action: z.literal(PageAction.RepeatMessage) }),
]);

function read<Schema extends z.ZodType>(
    schema: Schema,
    value: unknown,
): z.output<Schema> {
    const result = schema.safeParse(value);
    if (result.success) {
        return result.data;
    }
    const issue = result.error.issues[0];
    throw new Refusal(
        422,
        'Unprocessable Entity',
        issue?.message ?? 'The request is not valid',
        (issue?.path.join('.') ?? '') || null,
    );
}

async function readForm(request: Request): Promise<unknown> {
    return Object.fromEntries(new URLSearchParams(await request.text()));
}

function readQuery(request: Request): unknown {
    return Object.fromEntries(new URL(request.url).searchParams);
}

function readBody(text: string): unknown {
    try {
        return JSON.parse(text);
    } catch {
        throw new Refusal(400, 'Bad Request', 'The request is not JSON');
    }
}

function money(value: number): { currency: 'EUR'; value: string } {
    const digits = String(Math.abs(value)).padStart(3, '0');
    const sign = value < 0 ? '-' : '';
    return {
        currency: 'EUR',
        value: `${sign}${digits.slice(0, -2)}.${digits.slice(-2)}`,
    };
}

function moment(value: string): string {
    return value.replace(/\.\d{3}Z$/, '+00:00');
}

function link(href: string, type = HAL): { href: string; type: string } {
    return { href, type };
}

function documentation(page: string): { href: string; type: string } {
    return link(`https://docs.mollie.com/reference/${page}`, 'text/html');
}

function refuse(refusal: Refusal): Answer {
    return {
        status: refusal.status,
        paymentId: null,
        body: {
            status: refusal.status,
            title: refusal.title,
            detail: refusal.message,
            ...(refusal.field && { field: refusal.field }),
            _links: {
                documentation: documentation('handling-errors'),
            },
        },
    };
}

function writeRefund(refund: Refund, root: string): object {
    const payment = `${root}/v2/payments/${refund.paymentId}`;
    return {
        resource: 'refund',
        id: refund.id,
        mode: 'test',
        amount: money(refund.cents),
        status: refund.status,
        createdAt: moment(refund.createdAt),
        description: refund.description,
        metadata: refund.metadata,
        paymentId: refund.paymentId,
        settlementAmount: money(-refund.cents),
        _links: {
            self: link(`${payment}/refunds/${refund.id}`),
            payment: link(payment),
            documentation: documentation('get-refund'),
        },
    };
}

function writeChargeback(chargeback: Chargeback, root: string): object {
    const payment = `${root}/v2/payments/${chargeback.paymentId}`;
    return {
        resource: 'chargeback',
        id: chargeback.id,
        amount: money(chargeback.cents),
        settlementAmount: money(-chargeback.cents),
        createdAt: moment(chargeback.createdAt),
        reversedAt: chargeback.reversedAt && moment(chargeback.reversedAt),
        reason: { code: 'MD06', description: 'Returned by the customer' },
        paymentId: chargeback.paymentId,
        _links: {
            self: link(`${payment}/chargebacks/${chargeback.id}`),
            payment: link(payment),
            documentation: documentation('get-chargeback'),
        },
    };
}

function writeMethod(id: PaymentMethod, root: string): object {
    return {
        resource: 'method',
        id,
        description: METHOD_NAMES[id],
        minimumAmount: money(1),
        maximumAmount: null,
        image: { size1x: NO_IMAGE, size2x: NO_IMAGE, svg: NO_IMAGE },
        status: 'activated',
        _links: { self: link(`${root}/v2/methods/${id}`) },
    };
}

export function startMollie(settings: Settings): PretendMollie {
    const store = new MollieStore(settings.file, settings.now);
    let instant = false;

    function writePayment(payment: Payment, root: string): object {
        const self = `${root}/v2/payments/${payment.id}`;
        const page = `http://localhost:${server.port}/pay/${payment.id}`;
        const isOpen = payment.status === PaymentStatus.Open;
        const applePay = payment.method === PaymentMethod.ApplePay;
        const changedAt = moment(payment.changedAt);
        return {
            resource: 'payment',
            id: payment.id,
            mode: 'test',
            createdAt: moment(payment.createdAt),
            amount: money(payment.cents),
            description: payment.description,
            method: applePay ? PaymentMethod.Card : payment.method,
            metadata: payment.metadata,
            status: payment.status,
            isCancelable: store.isCancelable(payment),
            details:
                applePay && payment.status === PaymentStatus.Paid
                    ? { wallet: PaymentMethod.ApplePay }
                    : null,
            locale: payment.locale,
            profileId: PROFILE_ID,
            sequenceType: 'oneoff',
            redirectUrl: payment.redirectUrl,
            ...(payment.cancelUrl && { cancelUrl: payment.cancelUrl }),
            ...(payment.webhookUrl && { webhookUrl: payment.webhookUrl }),
            ...(isOpen && {
                expiresAt: moment(store.expiresAt(payment)),
            }),
            ...(payment.status === PaymentStatus.Paid && {
                paidAt: changedAt,
                amountRefunded: money(store.refundedCents(payment.id)),
                amountRemaining: money(store.remainingCents(payment.id)),
                amountChargedBack: money(store.chargedBackCents(payment.id)),
            }),
            ...(payment.status === PaymentStatus.Failed && {
                failedAt: changedAt,
            }),
            ...(payment.status === PaymentStatus.Canceled && {
                canceledAt: changedAt,
            }),
            ...(payment.status === PaymentStatus.Expired && {
                expiredAt: changedAt,
            }),
            _links: {
                self: link(self),
                dashboard: link(page, 'text/html'),
                refunds: link(`${self}/refunds`),
                chargebacks: link(`${self}/chargebacks`),
                ...(isOpen && { checkout: link(page, 'text/html') }),
            },
        };
    }

    async function send(message: Message): Promise<void> {
        try {
            const response = await fetch(message.url, {
                method: 'POST',
                body: new URLSearchParams({ id: message.paymentId }),
                redirect: 'manual',
                signal: AbortSignal.timeout(MESSAGE_TIME),
            });
            store.keepDelivery(
                message.id,
                String(response.status),
                response.status === 200,
            );
        } catch (error) {
            store.keepDelivery(message.id, String(error), false);
        }
    }

    async function takeTurn(): Promise<void> {
        store.passTime();
        await Promise.all(store.takeDueMessages().map(send));
    }

    function turn(): void {
        takeTurn().catch((error: unknown) => {
            console.error(error);
        });
    }

    async function reply(
        request: Request,
        work: () => Answer | Promise<Answer>,
        headers: Record<string, string> = {},
    ): Promise<Response> {
        let answer: Answer;
        try {
            const key = request.headers.get('authorization') ?? '';
            if (!key.startsWith('Bearer test_')) {
                throw new Refusal(
                    401,
                    'Unauthorized Request',
                    'The pretend Mollie takes only a key that starts with test_',
                );
            }
            answer = await work();
        } catch (error) {
            if (!(error instanceof Refusal)) {
                throw error;
            }
            answer = refuse(error);
        }
        turn();
        const isHeld =
            store.answersNothing(answer.paymentId) ||
            (request.method === 'POST' &&
                store.holdsRefundAnswer(answer.paymentId));
        if (isHeld) {
            await new Promise((resolve) => {
                request.signal.addEventListener('abort', resolve);
            });
        }
        return Response.json(answer.body, {
            status: answer.status,
            headers: { 'content-type': HAL, ...headers },
        });
    }

    async function replyOnce(
        request: Request,
        paymentId: string | null,
        work: (body: unknown) => Answer,
    ): Promise<Response> {
        const text = await request.text();
        const key = request.headers.get('idempotency-key');
        const content = `${new URL(request.url).pathname}\n${text}`;
        const headers: Record<string, string> = {};
        return reply(
            request,
            () => {
                const kept = key && store.keptAnswer(key, content);
                if (kept) {
                    headers['idempotent-replayed'] = 'true';
                    return { status: kept.status, body: kept.body, paymentId };
                }
                let answer: Answer;
                try {
                    answer = work(readBody(text));
                } catch (error) {
                    if (!(error instanceof Refusal)) {
                        throw error;
                    }
                    answer = { ...refuse(error), paymentId };
                }
                if (key) {
                    store.keepAnswer({
                        key,
                        request: content,
                        status: answer.status,
                        body: answer.body,
                    });
                }
                return answer;
            },
            headers,
        );
    }

    function replyList<Row extends { readonly id: string }>(
        request: Request,
        name: string,
        paymentId: string | null,
        readRows: () => readonly Row[],
        write: (row: Row, root: string) => object,
    ): Promise<Response> {
        return reply(request, () => {
            const { from, limit } = read(listQuery, readQuery(request));
            const { origin, pathname } = new URL(request.url);
            const rows = readRows();
            const start = from ? rows.findIndex((row) => row.id === from) : 0;
            if (start < 0) {
                throw new Refusal(
                    400,
                    'Bad Request',
                    'Invalid cursor value',
                    'from',
                );
            }
            const shown = rows.slice(start, start + limit);
            const pageLink = (row: Row | undefined) =>
                row
                    ? link(`${origin}${pathname}?from=${row.id}&limit=${limit}`)
                    : null;
            return {
                status: 200,
                paymentId,
                body: {
                    count: shown.length,
                    _embedded: {
                        [name]: shown.map((row) => write(row, origin)),
                    },
                    _links: {
                        self: link(request.url),
                        previous:
                            start > 0
                                ? pageLink(rows[Math.max(0, start - limit)])
                                : null,
                        next: pageLink(rows[start + limit]),
                        documentation: documentation(`list-${name}`),
                    },
                },
            };
        });
    }

    function replyOne<Row extends { readonly id: string }>(
        request: Request,
        paymentId: string,
        readRow: () => Row,
        write: (row: Row, root: string) => object,
    ): Promise<Response> {
        return reply(request, () => {
            read(noQuery, readQuery(request));
            return {
                status: 200,
                paymentId,
                body: write(readRow(), new URL(request.url).origin),
            };
        });
    }

    function pick<Row extends { readonly id: string }>(
        rows: readonly Row[],
        id: string,
    ): Row {
        const row = rows.find((entry) => entry.id === id);
        if (!row) {
            throw new Refusal(
                404,
                'Not Found',
                `No entity exists with token '${id}'`,
            );
        }
        return row;
    }

    async function show(
        work: () => Response | Promise<Response>,
    ): Promise<Response> {
        try {
            return await work();
        } catch (error) {
            if (!(error instanceof Refusal)) {
                throw error;
            }
            return showProblem(error);
        } finally {
            turn();
        }
    }

    function act(id: string, form: z.output<typeof paymentForm>): void {
        switch (form.action) {
            case PageAction.Silence: {
                store.setPaymentSilent(id, true);
                return;
            }
            case PageAction.Speak: {
                store.setPaymentSilent(id, false);
                return;
            }
            case PageAction.RefundAnswer: {
                store.setRefundAnswer(id, form.answer);
                return;
            }
            case PageAction.Refund: {
                store.refundInMollie(id, form.amount);
                return;
            }
            case PageAction.FinishRefund: {
                store.finishRefund(form.id, RefundStatus.Refunded);
                return;
            }
            case PageAction.FailRefund: {
                store.finishRefund(form.id, RefundStatus.Failed);
                return;
            }
            case PageAction.ChargeBack: {
                store.chargeBack(id, form.amount);
                return;
            }
            case PageAction.ReverseChargeback: {
                store.reverseChargeback(form.id);
                return;
            }
            case PageAction.RepeatMessage: {
                store.repeatMessage(id);
                return;
            }
        }
    }

    const server = Bun.serve({
        hostname: '127.0.0.1',
        port: settings.port,
        idleTimeout: 0,
        routes: {
            '/v2/payments': {
                GET: (request) =>
                    replyList(
                        request,
                        'payments',
                        null,
                        () => store.payments,
                        writePayment,
                    ),
                POST: (request) =>
                    replyOnce(request, null, (body) => {
                        const input = read(newPayment, body);
                        const payment = store.createPayment(
                            instant ? { ...input, webhookUrl: null } : input,
                        );
                        if (instant) {
                            instant = false;
                            store.choose(payment.id, PaymentChoice.Paid);
                        }
                        return {
                            status: 201,
                            paymentId: payment.id,
                            body: writePayment(
                                payment,
                                new URL(request.url).origin,
                            ),
                        };
                    }),
            },
            '/v2/payments/:id': {
                GET: (request: BunRequest<'/v2/payments/:id'>) =>
                    replyOne(
                        request,
                        request.params.id,
                        () => store.payment(request.params.id),
                        writePayment,
                    ),
                DELETE: (request: BunRequest<'/v2/payments/:id'>) =>
                    replyOne(
                        request,
                        request.params.id,
                        () => store.cancelPayment(request.params.id),
                        writePayment,
                    ),
            },
            '/v2/payments/:id/refunds': {
                GET: (request: BunRequest<'/v2/payments/:id/refunds'>) =>
                    replyList(
                        request,
                        'refunds',
                        request.params.id,
                        () => store.refundsOf(request.params.id),
                        writeRefund,
                    ),
                POST: (request: BunRequest<'/v2/payments/:id/refunds'>) =>
                    replyOnce(request, request.params.id, (body) => ({
                        status: 201,
                        paymentId: request.params.id,
                        body: writeRefund(
                            store.refund(
                                request.params.id,
                                read(newRefund, body),
                            ),
                            new URL(request.url).origin,
                        ),
                    })),
            },
            '/v2/payments/:id/refunds/:refundId': {
                GET: (
                    request: BunRequest<'/v2/payments/:id/refunds/:refundId'>,
                ) =>
                    replyOne(
                        request,
                        request.params.id,
                        () =>
                            pick(
                                store.refundsOf(request.params.id),
                                request.params.refundId,
                            ),
                        writeRefund,
                    ),
            },
            '/v2/payments/:id/chargebacks': {
                GET: (request: BunRequest<'/v2/payments/:id/chargebacks'>) =>
                    replyList(
                        request,
                        'chargebacks',
                        request.params.id,
                        () => store.chargebacksOf(request.params.id),
                        writeChargeback,
                    ),
            },
            '/v2/payments/:id/chargebacks/:chargebackId': {
                GET: (
                    request: BunRequest<'/v2/payments/:id/chargebacks/:chargebackId'>,
                ) =>
                    replyOne(
                        request,
                        request.params.id,
                        () =>
                            pick(
                                store.chargebacksOf(request.params.id),
                                request.params.chargebackId,
                            ),
                        writeChargeback,
                    ),
            },
            '/v2/refunds': {
                GET: (request) =>
                    replyList(
                        request,
                        'refunds',
                        null,
                        () => store.refunds,
                        writeRefund,
                    ),
            },
            '/v2/chargebacks': {
                GET: (request) =>
                    replyList(
                        request,
                        'chargebacks',
                        null,
                        () => store.chargebacks,
                        writeChargeback,
                    ),
            },
            '/v2/methods': {
                GET: (request) =>
                    reply(request, () => {
                        const { origin, searchParams } = new URL(request.url);
                        const wallets = searchParams.get('includeWallets');
                        const methods = Object.values(PaymentMethod).filter(
                            (method) =>
                                method !== PaymentMethod.ApplePay ||
                                wallets?.split(',').includes(method),
                        );
                        return {
                            status: 200,
                            paymentId: null,
                            body: {
                                count: methods.length,
                                _embedded: {
                                    methods: methods.map((id) =>
                                        writeMethod(id, origin),
                                    ),
                                },
                                _links: {
                                    self: link(request.url),
                                    documentation:
                                        documentation('list-methods'),
                                },
                            },
                        };
                    }),
            },
            '/': {
                GET: () => showOverview(store),
                POST: (request) =>
                    show(async () => {
                        const { action } = read(
                            overviewForm,
                            await readForm(request),
                        );
                        store.setSilent(action === PageAction.Silence);
                        return goTo('/');
                    }),
            },
            '/pay/:id': {
                GET: (request: BunRequest<'/pay/:id'>) =>
                    show(() => showPayment(store, request.params.id)),
                POST: (request: BunRequest<'/pay/:id'>) =>
                    show(async () => {
                        const { id } = request.params;
                        const { choice } = read(
                            choiceForm,
                            await readForm(request),
                        );
                        store.choose(id, choice);
                        const { cancelUrl, redirectUrl } = store.payment(id);
                        return goTo(
                            choice === PaymentChoice.Canceled && cancelUrl
                                ? cancelUrl
                                : redirectUrl,
                        );
                    }),
            },
            '/pay/:id/actions': {
                POST: (request: BunRequest<'/pay/:id/actions'>) =>
                    show(async () => {
                        const { id } = request.params;
                        act(id, read(paymentForm, await readForm(request)));
                        return goTo(`/pay/${id}`);
                    }),
            },
        },
        fetch: (request) =>
            reply(request, () => {
                throw new Refusal(
                    404,
                    'Not Found',
                    'The pretend Mollie does not have this address',
                );
            }),
    });
    const timer = setInterval(turn, TURN);

    return {
        address: `http://localhost:${server.port}`,
        payNextWithoutWebhook: () => {
            instant = true;
        },
        takeTurn,
        stop: async () => {
            clearInterval(timer);
            await server.stop(true);
        },
    };
}
