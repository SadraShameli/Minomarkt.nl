import { toEuros } from '@minomarkt/money';
import {
    mayLeave,
    OutsideService,
    TEST_KEY_PREFIX,
} from '@minomarkt/shared/mode';
import type { PayMethod } from '@minomarkt/shared/values/order';
import {
    createMollieClient,
    type MollieClient,
    PaymentMethod,
} from '@mollie/api-client';
import { subMinutes } from 'date-fns';
import { z } from 'zod';

import { readEnvironment } from '../../environment.ts';
import { readKey } from '../system/settings/read.ts';
import { KeyFault } from '../system/settings/row.ts';
import {
    ChargebackAtMollie,
    MethodAtMollie,
    OUR_KEY_PREFIX,
    PaymentAtMollie,
    PaymentNumber,
    payKey,
    RefundAtMollie,
    RefundStatus,
} from './schemas.ts';

const ANSWER_TIME = 10_000;
const ROWS_PER_PAGE = 250;
const CLOCK_DIFFERENCE_MINUTES = 5;
const CURRENCY = 'EUR';
const MESSAGE_PATH = '/wp-json/mollie/v1/webhook';
const API_PATH = '/v2/';

const HttpStatus = {
    BadRequest: 400,
    NotFound: 404,
    RequestTimeout: 408,
    Conflict: 409,
    TooManyRequests: 429,
    ServerError: 500,
} as const;

const UNSURE_STATUSES: readonly number[] = [
    HttpStatus.BadRequest,
    HttpStatus.RequestTimeout,
    HttpStatus.Conflict,
    HttpStatus.TooManyRequests,
];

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
    readonly returnAddress: string;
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

type Page<Row> = { rows: Row[]; next: string | null };

type PageAtMollie = readonly unknown[] & { nextPageCursor?: string };

type PagePart = { limit: number; from: string | undefined };

const RefusedByMollie = z.object({ statusCode: z.number() });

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
    const refused = RefusedByMollie.safeParse(error);
    return fault(
        error instanceof Error ? error.message : String(error),
        true,
        refused.success ? refused.data.statusCode : null,
    );
}

async function withinTime<Value>(work: Promise<Value>): Promise<Value> {
    const { promise, reject } = Promise.withResolvers<never>();
    const timer = setTimeout(
        () => reject(new Error('Mollie gave no answer in time')),
        ANSWER_TIME,
    );
    try {
        return await Promise.race([work, promise]);
    } finally {
        clearTimeout(timer);
    }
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

async function openMollie(): Promise<Answer<MollieClient>> {
    const key = await readKey('keys', 'mollieKey');
    if (!key.ok) {
        return fault(`The key of Mollie is ${key.reason}`, false);
    }
    if (!mayUse(key.value)) {
        return fault('This key may not be used in this mode', false);
    }
    const { MOLLIE_API_ENDPOINT: pretendMollie } = readEnvironment();
    return done(
        createMollieClient({
            apiKey: key.value,
            ...(pretendMollie !== undefined && {
                apiEndpoint: new URL(API_PATH, pretendMollie).href,
            }),
        }),
    );
}

async function ask<Value>(
    schema: z.ZodType<Value>,
    call: (mollie: MollieClient) => Promise<unknown>,
): Promise<Answer<Value>> {
    try {
        const mollie = await openMollie();
        if (mollie.result !== MollieResult.Done) {
            return mollie;
        }
        return done(schema.parse(await withinTime(call(mollie.value))));
    } catch (error) {
        return readFault(error);
    }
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
        !UNSURE_STATUSES.includes(status)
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

async function readRows<Row>(
    schema: z.ZodType<Row>,
    readPage: (mollie: MollieClient, part: PagePart) => Promise<PageAtMollie>,
    isEnough: (rows: readonly Row[]) => boolean = () => false,
): Promise<ReadAnswer<Row[]>> {
    const pageSchema: z.ZodType<Page<Row>> = z.object({
        rows: z.array(schema),
        next: z.string().nullable(),
    });
    const rows: Row[] = [];
    let from: string | undefined;
    do {
        const part = { limit: ROWS_PER_PAGE, from };
        const page = toReadAnswer(
            await ask(pageSchema, async (mollie) => {
                const found = await readPage(mollie, part);
                return {
                    rows: [...found],
                    next: found.nextPageCursor ?? null,
                };
            }),
        );
        if (page.result !== MollieResult.Done) {
            return page;
        }
        rows.push(...page.value.rows);
        from = isEnough(page.value.rows)
            ? undefined
            : (page.value.next ?? undefined);
    } while (from !== undefined);
    return done(rows);
}

export async function readRowsSince<Row extends { createdAt: string }>(
    schema: z.ZodType<Row>,
    readPage: (mollie: MollieClient, part: PagePart) => Promise<PageAtMollie>,
    since: Date,
): Promise<ReadAnswer<Row[]>> {
    const start = since.toISOString();
    const answer = await readRows(schema, readPage, (rows) =>
        rows.some((row) => row.createdAt < start),
    );
    return answer.result === MollieResult.Done
        ? done(answer.value.filter((row) => row.createdAt >= start))
        : answer;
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

export async function createPayment(
    payment: NewPayment,
): Promise<WriteAnswer<PaymentAtMollie>> {
    const { attemptId, orderId, method, cardToken } = payment;
    const key = payKey(attemptId);
    const amount = { currency: CURRENCY, value: toEuros(payment.amountCents) };
    const webhookUrl = new URL(MESSAGE_PATH, readEnvironment().SITE_ADDRESS);
    return toWriteAnswer(
        await ask(PaymentAtMollie, (mollie) =>
            mollie.payments.create({
                amount,
                description: `Bestelling ${payment.orderNumber}`,
                redirectUrl: payment.returnAddress,
                webhookUrl: webhookUrl.href,
                metadata: { key, orderId, attemptId },
                method: method === null ? undefined : PaymentMethod[method],
                cardToken: cardToken ?? undefined,
                idempotencyKey: key,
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
        await ask(PaymentAtMollie, (mollie) => mollie.payments.get(paymentId)),
    );
}

export function readPaymentsSince(
    since: Date,
): Promise<ReadAnswer<PaymentAtMollie[]>> {
    return readRowsSince(
        PaymentAtMollie,
        (mollie, part) => mollie.payments.page(part),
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
        ({ metadata }) => metadata?.key === key,
    );
}

export async function closePayment(
    paymentId: string,
): Promise<WriteAnswer<PaymentAtMollie>> {
    return toWriteAnswer(
        await ask(PaymentAtMollie, (mollie) =>
            mollie.payments.cancel(paymentId),
        ),
    );
}

async function findRefund({
    paymentId,
    key,
}: NewRefund): Promise<ReadAnswer<RefundAtMollie>> {
    return findRow(
        await readRows(RefundAtMollie, (mollie, part) =>
            mollie.paymentRefunds.page({ paymentId, ...part }),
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
    const sent = await ask(RefundAtMollie, (mollie) =>
        mollie.paymentRefunds.create({
            paymentId,
            amount,
            metadata: { key },
            idempotencyKey: key,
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
        await ask(RefundAtMollie, (mollie) =>
            mollie.paymentRefunds.get(refundId, { paymentId }),
        ),
    );
}

export function readRefundsSince(
    since: Date,
): Promise<ReadAnswer<RefundAtMollie[]>> {
    return readRowsSince(
        RefundAtMollie,
        (mollie, part) => mollie.refunds.page(part),
        since,
    );
}

export async function readChargeback(
    paymentId: string,
    chargebackId: string,
): Promise<ReadAnswer<ChargebackAtMollie>> {
    return toReadAnswer(
        await ask(ChargebackAtMollie, (mollie) =>
            mollie.paymentChargebacks.get(chargebackId, { paymentId }),
        ),
    );
}

export function readChargebacksSince(
    since: Date,
): Promise<ReadAnswer<ChargebackAtMollie[]>> {
    return readRowsSince(
        ChargebackAtMollie,
        (mollie, part) => mollie.chargebacks.page(part),
        since,
    );
}

export async function readMethods(): Promise<ReadAnswer<MethodAtMollie[]>> {
    return toReadAnswer(
        await ask(z.array(MethodAtMollie), (mollie) => mollie.methods.list()),
    );
}
