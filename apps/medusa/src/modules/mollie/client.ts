import { toEuros } from '@minomarkt/money';
import { captureError } from '@minomarkt/observability/logger';
import {
    isOwnComputer,
    LIVE_KEY_PREFIX,
    mayLeave,
    OutsideService,
    readMode,
    ShopMode,
    TEST_KEY_PREFIX,
} from '@minomarkt/shared/mode';
import { mollieLocale } from '@minomarkt/shared/mollie-locale';
import type { Locale } from '@minomarkt/shared/values/locale';
import { PayMethod } from '@minomarkt/shared/values/order';
import { subMinutes } from 'date-fns';
import { Client as MollieClient } from 'mollie-api-typescript';
import {
    ClientError,
    ErrorResponse,
} from 'mollie-api-typescript/models/errors';
import type { z } from 'zod';

import { readEnvironment } from '~/environment';
import { describeError } from '~/lib/describe-error';
import { readKey } from '~/modules/system/settings/read';
import { KeyFault } from '~/modules/system/settings/row';

import {
    AvailableMethods,
    ChargebackAtMollie,
    ListAtMollie,
    OUR_KEY_PREFIX,
    pageOf,
    payKey,
    PaymentAtMollie,
    PaymentNumber,
    RefundAtMollie,
    RefundStatus,
    toNameOfClient,
} from './schemas';

const ANSWER_TIME = 10_000;
const ROWS_PER_PAGE = 250;
const BEGINNING = new Date(0);
const CLOCK_DIFFERENCE_MINUTES = 5;
const CURRENCY = 'EUR';
const MESSAGE_PATH = '/api/webhooks/mollie';

const HttpStatus = {
    Redirect: 300,
    BadRequest: 400,
    NotFound: 404,
    RequestTimeout: 408,
    Conflict: 409,
    TooManyRequests: 429,
    ServerError: 500,
} as const;

const NOT_ANSWERED: ReadonlySet<string> = new Set([
    'AbortError',
    'ConnectionError',
    'RequestAbortedError',
    'RequestTimeoutError',
    'TimeoutError',
    'UnexpectedClientError',
]);

const UNSURE_STATUSES: ReadonlySet<number> = new Set([
    HttpStatus.BadRequest,
    HttpStatus.RequestTimeout,
    HttpStatus.Conflict,
    HttpStatus.TooManyRequests,
]);

export const MollieResult = {
    Done: 'done',
    Waiting: 'waiting',
    Refused: 'refused',
    NotFound: 'not_found',
    NoAnswer: 'no_answer',
} as const;

export type MollieResult = (typeof MollieResult)[keyof typeof MollieResult];

type Done<Value> = {
    readonly result: typeof MollieResult.Done;
    readonly value: Value;
};

type NotDone<Result extends MollieResult> = {
    readonly result: Result;
    readonly detail: string;
};

type NoAnswer = NotDone<typeof MollieResult.NoAnswer>;
type NotFound = NotDone<typeof MollieResult.NotFound>;
type Refused = NotDone<typeof MollieResult.Refused>;
type Waiting = NotDone<typeof MollieResult.Waiting>;

export type ReadAnswer<Value> = Done<Value> | NoAnswer | NotFound;
export type WriteAnswer<Value> = Done<Value> | NoAnswer | Refused;
export type RefundAnswer = Waiting | WriteAnswer<RefundAtMollie>;

export type NewPayment = {
    readonly attemptId: string;
    readonly orderId: string;
    readonly orderNumber: string;
    readonly amountCents: number;
    readonly language: Locale;
    returnAddress: string;
    readonly method: PayMethod | null;
    readonly cardToken: string | null;
};

export type NewRefund = {
    readonly paymentId: string;
    readonly key: string;
    readonly amountCents: number;
};

type Fault = {
    readonly result: 'fault';
    readonly isSent: boolean;
    readonly status: number | null;
    readonly detail: string;
};

type Answer<Value> = Done<Value> | Fault;

type OpenList = (
    mollie: MollieClient,
    part: { from: string | undefined; limit: number },
) => Promise<{ readonly result: unknown }>;

function done<Value>(value: Value): Done<Value> {
    return { result: MollieResult.Done, value };
}

function notDone<Result extends MollieResult>(
    result: Result,
    detail: string,
): NotDone<Result> {
    return { result, detail };
}

function fault(
    detail: string,
    isSent: boolean,
    status: number | null = null,
): Fault {
    return { result: 'fault', isSent, status, detail };
}

function readFault(error: unknown): Fault {
    if (error instanceof ErrorResponse) {
        return fault(error.detail, true, error.statusCode);
    }
    if (error instanceof ClientError) {
        const { name, statusCode } = error;
        return fault(`${name}, status ${statusCode}`, true, statusCode);
    }
    const kind = describeError(error);
    if (!(error instanceof Error && NOT_ANSWERED.has(error.name))) {
        captureError(
            new Error(`An answer of Mollie cannot be used: ${kind}`, {
                cause: error instanceof SyntaxError ? undefined : error,
            }),
            { tag: 'mollie' },
        );
    }
    return fault(kind, true);
}

function mayUse(key: string): boolean {
    return readEnvironment().MOLLIE_API_ENDPOINT === undefined
        ? mayLeave(OutsideService.Mollie, key)
        : key.startsWith(TEST_KEY_PREFIX);
}

export async function isMollieOff(): Promise<boolean> {
    const key = await readKey('keys', 'mollieKey');
    return key.ok ? !mayUse(key.value) : key.reason === KeyFault.Missing;
}

async function openMollie(liveOnly = false): Promise<Answer<MollieClient>> {
    const key = await readKey('keys', 'mollieKey');
    if (!key.ok) {
        return fault(`The key of Mollie is ${key.reason}`, false);
    }
    if (liveOnly && !key.value.startsWith(LIVE_KEY_PREFIX)) {
        return fault('Expected a live key for availability', false);
    }
    if (!mayUse(key.value)) {
        return fault('This key may not be used in this mode', false);
    }
    const { MOLLIE_API_ENDPOINT: pretendMollie } = readEnvironment();
    return done(
        new MollieClient({
            security: { apiKey: key.value },
            retryConfig: { strategy: 'none' },
            timeoutMs: ANSWER_TIME,
            ...(pretendMollie !== undefined && {
                serverURL: new URL(pretendMollie).origin,
            }),
        }),
    );
}

async function ask<Value>(
    work: (mollie: MollieClient) => Promise<Value>,
): Promise<Answer<Value>> {
    try {
        const mollie = await openMollie();
        return mollie.result === MollieResult.Done
            ? done(await work(mollie.value))
            : mollie;
    } catch (error) {
        return readFault(error);
    }
}

async function readAccepted(call: Promise<unknown>): Promise<unknown> {
    try {
        return await call;
    } catch (error) {
        if (
            !(error instanceof ClientError) ||
            error.statusCode >= HttpStatus.Redirect
        ) {
            throw error;
        }
        return JSON.parse(error.body, toNameOfClient);
    }
}

function askOne<Value>(
    schema: z.ZodType<Value>,
    call: (mollie: MollieClient) => Promise<unknown>,
): Promise<Answer<Value>> {
    return ask(async (mollie) =>
        schema.parse(await readAccepted(call(mollie))),
    );
}

function toReadAnswer<Value>(answer: Answer<Value>): ReadAnswer<Value> {
    if (answer.result === MollieResult.Done) {
        return answer;
    }
    return notDone(
        answer.status === HttpStatus.NotFound
            ? MollieResult.NotFound
            : MollieResult.NoAnswer,
        answer.detail,
    );
}

function isRefusal({ isSent, status }: Fault): boolean {
    if (!isSent) {
        return true;
    }
    return (
        status !== null &&
        status >= HttpStatus.BadRequest &&
        status < HttpStatus.ServerError &&
        !UNSURE_STATUSES.has(status)
    );
}

function toWriteAnswer<Value>(answer: Answer<Value>): WriteAnswer<Value> {
    if (answer.result === MollieResult.Done) {
        return answer;
    }
    return notDone(
        isRefusal(answer) ? MollieResult.Refused : MollieResult.NoAnswer,
        answer.detail,
    );
}

export async function readRowsSince<Row extends { createdAt: string }>(
    schema: z.ZodType<Row>,
    openList: OpenList,
    list: ListAtMollie,
    since: Date,
): Promise<ReadAnswer<Row[]>> {
    const start = since.toISOString();
    const pageSchema = pageOf(schema, list);
    return toReadAnswer(
        await ask(async (mollie) => {
            const rows: Row[] = [];
            let from: string | undefined;
            do {
                const opened = openList(mollie, { from, limit: ROWS_PER_PAGE });
                const page = pageSchema.parse(
                    await readAccepted(opened.then(({ result }) => result)),
                );
                const recent = page.rows.filter(
                    ({ createdAt }) => createdAt >= start,
                );
                rows.push(...recent);
                from =
                    recent.length < page.rows.length
                        ? undefined
                        : (page.next ?? undefined);
            } while (from !== undefined);
            return rows;
        }),
    );
}

function findRow<Row>(
    answer: ReadAnswer<Row[]>,
    isWanted: (row: Row) => boolean,
): ReadAnswer<Row> {
    if (answer.result !== MollieResult.Done) {
        return answer;
    }
    const row = answer.value.find(isWanted);
    return row === undefined
        ? notDone(MollieResult.NotFound, 'Mollie has nothing with this key')
        : done(row);
}

function methodAtMollie(method: PayMethod | null) {
    return method === PayMethod.GooglePay
        ? PayMethod.CreditCard
        : (method ?? undefined);
}

export async function readAvailableMethods(
    amounts: readonly number[],
): Promise<ReadonlyMap<number, ReadonlySet<string>> | null> {
    const client = await openMollie(true);
    if (client.result !== MollieResult.Done) {
        return null;
    }
    const wallets = [PayMethod.ApplePay, PayMethod.GooglePay] as const;
    const available = new Map<number, ReadonlySet<string>>();
    try {
        const check = async (cents: number) => {
            const amount = { currency: CURRENCY, value: toEuros(cents) };
            const list = async (includeWallets: (typeof wallets)[number]) => {
                const answer = await readAccepted(
                    client.value.methods.list({ amount, includeWallets }),
                );
                return AvailableMethods.parse(answer);
            };
            const lists = await Promise.all(wallets.map(list));
            available.set(cents, new Set(lists.flat()));
        };
        await Promise.all(amounts.map(check));
        return available;
    } catch (error) {
        readFault(error);
        return null;
    }
}

export async function createPayment(
    payment: NewPayment,
): Promise<WriteAnswer<PaymentAtMollie>> {
    const { attemptId, orderId, method, cardToken } = payment;
    const key = payKey(attemptId);
    const amount = { currency: CURRENCY, value: toEuros(payment.amountCents) };
    const webhookUrl = new URL(MESSAGE_PATH, readEnvironment().SITE_ADDRESS);
    const localTest =
        readMode() === ShopMode.Test && isOwnComputer(webhookUrl.href);
    return toWriteAnswer(
        await askOne(PaymentAtMollie, (mollie) =>
            mollie.payments.create({
                idempotencyKey: key,
                paymentRequest: {
                    amount,
                    description: `Bestelling ${payment.orderNumber}`,
                    locale: mollieLocale(payment.language),
                    redirectUrl: payment.returnAddress,
                    ...(!localTest && { webhookUrl: webhookUrl.href }),
                    metadata: { key, orderId, attemptId },
                    method: methodAtMollie(method),
                    cardToken:
                        method === PayMethod.CreditCard
                            ? (cardToken ?? undefined)
                            : undefined,
                },
            }),
        ),
    );
}

export async function readPayment(
    paymentId: string,
): Promise<ReadAnswer<PaymentAtMollie>> {
    if (!PaymentNumber.safeParse(paymentId).success) {
        return notDone(MollieResult.NotFound, 'Not a payment number');
    }
    return toReadAnswer(
        await askOne(PaymentAtMollie, (mollie) =>
            mollie.payments.get({ paymentId }),
        ),
    );
}

export function readPaymentsSince(
    since: Date,
): Promise<ReadAnswer<PaymentAtMollie[]>> {
    return readRowsSince(
        PaymentAtMollie,
        (mollie, part) => mollie.payments.list(part),
        ListAtMollie.Payments,
        since,
    );
}

export async function findPayment(
    attemptId: string,
    madeAt: Date,
): Promise<ReadAnswer<PaymentAtMollie>> {
    const key = payKey(attemptId);
    return findRow(
        await readPaymentsSince(subMinutes(madeAt, CLOCK_DIFFERENCE_MINUTES)),
        ({ metadata }) =>
            metadata?.key === key || metadata?.attemptId === attemptId,
    );
}

export async function closePayment(
    paymentId: string,
): Promise<WriteAnswer<PaymentAtMollie>> {
    return toWriteAnswer(
        await askOne(PaymentAtMollie, (mollie) =>
            mollie.payments.cancel({ paymentId }),
        ),
    );
}

async function findRefund({
    paymentId,
    key,
}: NewRefund): Promise<ReadAnswer<RefundAtMollie>> {
    return findRow(
        await readRowsSince(
            RefundAtMollie,
            (mollie, part) => mollie.refunds.list({ paymentId, ...part }),
            ListAtMollie.Refunds,
            BEGINNING,
        ),
        (refund) => refund.key === key,
    );
}

function judgeRefund(refund: RefundAtMollie): Done<RefundAtMollie> | Refused {
    return refund.status === RefundStatus.Failed ||
        refund.status === RefundStatus.Canceled
        ? notDone(MollieResult.Refused, `The refund is ${refund.status}`)
        : done(refund);
}

export async function refundPayment(refund: NewRefund): Promise<RefundAnswer> {
    const { paymentId, key, amountCents } = refund;
    if (!key.startsWith(OUR_KEY_PREFIX)) {
        return notDone(MollieResult.Refused, 'This refund has no key of ours');
    }
    const amount = { currency: CURRENCY, value: toEuros(amountCents) };
    const earlier = await findRefund(refund);
    if (earlier.result === MollieResult.Done) {
        return judgeRefund(earlier.value);
    }
    if (earlier.result === MollieResult.NoAnswer) {
        return earlier;
    }
    const sent = await askOne(RefundAtMollie, (mollie) =>
        mollie.refunds.create({
            paymentId,
            idempotencyKey: key,
            refundRequest: { amount, metadata: { key } },
        }),
    );
    if (sent.result === MollieResult.Done) {
        return judgeRefund(sent.value);
    }
    if (sent.status !== HttpStatus.Conflict) {
        return toWriteAnswer(sent);
    }
    const meanwhile = await findRefund(refund);
    if (meanwhile.result === MollieResult.Done) {
        return judgeRefund(meanwhile.value);
    }
    return meanwhile.result === MollieResult.NoAnswer
        ? meanwhile
        : notDone(MollieResult.Waiting, sent.detail);
}

export async function readRefund(
    paymentId: string,
    refundId: string,
): Promise<ReadAnswer<RefundAtMollie>> {
    return toReadAnswer(
        await askOne(RefundAtMollie, (mollie) =>
            mollie.refunds.get({ paymentId, refundId }),
        ),
    );
}

export function readRefundsSince(
    since: Date,
): Promise<ReadAnswer<RefundAtMollie[]>> {
    return readRowsSince(
        RefundAtMollie,
        (mollie, part) => mollie.refunds.all(part),
        ListAtMollie.Refunds,
        since,
    );
}

export async function readChargeback(
    paymentId: string,
    chargebackId: string,
): Promise<ReadAnswer<ChargebackAtMollie>> {
    return toReadAnswer(
        await askOne(ChargebackAtMollie, (mollie) =>
            mollie.chargebacks.get({ paymentId, chargebackId }),
        ),
    );
}

export function readChargebacksSince(
    since: Date,
): Promise<ReadAnswer<ChargebackAtMollie[]>> {
    return readRowsSince(
        ChargebackAtMollie,
        (mollie, part) => mollie.chargebacks.all(part),
        ListAtMollie.Chargebacks,
        since,
    );
}
