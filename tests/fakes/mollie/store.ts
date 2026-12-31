import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs';

import { z } from 'zod';

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const PAYMENT_TIME = 15 * MINUTE;
const REFUND_TIME = 30 * SECOND;
const KEY_TIME = HOUR;
const MESSAGE_WAITS = [
    MINUTE,
    2 * MINUTE,
    4 * MINUTE,
    8 * MINUTE,
    16 * MINUTE,
    29 * MINUTE,
    HOUR,
    2 * HOUR,
    22 * HOUR,
];

export const PaymentStatus = {
    Open: 'open',
    Pending: 'pending',
    Paid: 'paid',
    Failed: 'failed',
    Canceled: 'canceled',
    Expired: 'expired',
} as const;
export type PaymentStatus = (typeof PaymentStatus)[keyof typeof PaymentStatus];

export const RefundStatus = {
    Queued: 'queued',
    Pending: 'pending',
    Refunded: 'refunded',
    Failed: 'failed',
} as const;
export type RefundStatus = (typeof RefundStatus)[keyof typeof RefundStatus];

export const PaymentMethod = {
    Ideal: 'ideal',
    Card: 'creditcard',
    ApplePay: 'applepay',
    Bancontact: 'bancontact',
    PayPal: 'paypal',
} as const;
export type PaymentMethod = (typeof PaymentMethod)[keyof typeof PaymentMethod];

export const PaymentChoice = {
    Paid: 'paid',
    Failed: 'failed',
    Expired: 'expired',
    Canceled: 'canceled',
    Late: 'late',
    Double: 'double',
    NoAnswer: 'no_answer',
} as const;
export type PaymentChoice = (typeof PaymentChoice)[keyof typeof PaymentChoice];

export const RefundAnswer = {
    Accept: 'accept',
    Refuse: 'refuse',
    Queue: 'queue',
    NoAnswer: 'no_answer',
} as const;
export type RefundAnswer = (typeof RefundAnswer)[keyof typeof RefundAnswer];

const moment = z.iso.datetime();

const paymentSchema = z.object({
    id: z.string(),
    status: z.enum(PaymentStatus),
    cents: z.int(),
    description: z.string(),
    metadata: z.unknown(),
    method: z.enum(PaymentMethod).nullable(),
    locale: z.string(),
    redirectUrl: z.string(),
    cancelUrl: z.string().nullable(),
    webhookUrl: z.string().nullable(),
    createdAt: moment,
    changedAt: moment,
    refundAnswer: z.enum(RefundAnswer),
    silent: z.boolean(),
});
export type Payment = Readonly<z.infer<typeof paymentSchema>>;

const refundSchema = z.object({
    id: z.string(),
    paymentId: z.string(),
    status: z.enum(RefundStatus),
    cents: z.int(),
    description: z.string(),
    metadata: z.unknown(),
    createdAt: moment,
});
export type Refund = Readonly<z.infer<typeof refundSchema>>;

const chargebackSchema = z.object({
    id: z.string(),
    paymentId: z.string(),
    cents: z.int(),
    createdAt: moment,
    reversedAt: moment.nullable(),
});
export type Chargeback = Readonly<z.infer<typeof chargebackSchema>>;

const messageSchema = z.object({
    id: z.string(),
    paymentId: z.string(),
    url: z.string(),
    dueAt: moment.nullable(),
    attempts: z.array(z.object({ at: moment, answer: z.string() })),
});
export type Message = Readonly<z.infer<typeof messageSchema>>;

const keptAnswerSchema = z.object({
    key: z.string(),
    request: z.string(),
    status: z.int(),
    body: z.unknown().optional(),
    at: moment,
});
export type KeptAnswer = Readonly<z.infer<typeof keptAnswerSchema>>;

const stateSchema = z.object({
    silent: z.boolean(),
    payments: z.array(paymentSchema),
    refunds: z.array(refundSchema),
    chargebacks: z.array(chargebackSchema),
    messages: z.array(messageSchema),
    keptAnswers: z.array(keptAnswerSchema),
});
type State = z.infer<typeof stateSchema>;

export type NewPayment = Pick<
    Payment,
    | 'cents'
    | 'description'
    | 'metadata'
    | 'method'
    | 'locale'
    | 'redirectUrl'
    | 'cancelUrl'
    | 'webhookUrl'
>;

export type NewRefund = Pick<Refund, 'cents' | 'description' | 'metadata'>;

export class Refusal extends Error {
    constructor(
        readonly status: number,
        readonly title: string,
        detail: string,
        readonly field: string | null = null,
    ) {
        super(detail);
    }
}

function unprocessable(detail: string, field: string | null = null): Refusal {
    return new Refusal(422, 'Unprocessable Entity', detail, field);
}

function notFound(id: string): Refusal {
    return new Refusal(404, 'Not Found', `No entity exists with token '${id}'`);
}

function find<Row extends { id: string }>(rows: Row[], id: string): Row {
    const row = rows.find((entry) => entry.id === id);
    if (!row) {
        throw notFound(id);
    }
    return row;
}

function sum(rows: readonly { cents: number }[]): number {
    return rows.reduce((total, row) => total + row.cents, 0);
}

export class MollieStore {
    private readonly state: State;

    constructor(
        private readonly file: string,
        private readonly now: () => Date = () => new Date(),
    ) {
        this.state = existsSync(file)
            ? stateSchema.parse(JSON.parse(readFileSync(file, 'utf8')))
            : {
                  silent: false,
                  payments: [],
                  refunds: [],
                  chargebacks: [],
                  messages: [],
                  keptAnswers: [],
              };
    }

    get silent(): boolean {
        return this.state.silent;
    }

    get payments(): readonly Payment[] {
        return this.state.payments.toReversed();
    }

    get refunds(): readonly Refund[] {
        return this.state.refunds.toReversed();
    }

    get chargebacks(): readonly Chargeback[] {
        return this.state.chargebacks.toReversed();
    }

    payment(id: string): Payment {
        return find(this.state.payments, id);
    }

    expiresAt(payment: Payment): string {
        return new Date(
            Date.parse(payment.createdAt) + PAYMENT_TIME,
        ).toISOString();
    }

    refundsOf(paymentId: string): readonly Refund[] {
        this.payment(paymentId);
        return this.refunds.filter((entry) => entry.paymentId === paymentId);
    }

    chargebacksOf(paymentId: string): readonly Chargeback[] {
        this.payment(paymentId);
        return this.chargebacks.filter(
            (entry) => entry.paymentId === paymentId,
        );
    }

    messagesOf(paymentId: string): readonly Message[] {
        return this.state.messages
            .filter((entry) => entry.paymentId === paymentId)
            .toReversed();
    }

    refundedCents(paymentId: string): number {
        return sum(
            this.refundsOf(paymentId).filter(
                (entry) => entry.status !== RefundStatus.Failed,
            ),
        );
    }

    chargedBackCents(paymentId: string): number {
        return sum(
            this.chargebacksOf(paymentId).filter(
                (entry) => entry.reversedAt === null,
            ),
        );
    }

    remainingCents(paymentId: string): number {
        return (
            this.payment(paymentId).cents -
            this.refundedCents(paymentId) -
            this.chargedBackCents(paymentId)
        );
    }

    answersNothing(paymentId: string | null): boolean {
        return (
            this.state.silent ||
            this.state.payments.some(
                (entry) => entry.id === paymentId && entry.silent,
            )
        );
    }

    holdsRefundAnswer(paymentId: string | null): boolean {
        return this.state.payments.some(
            (entry) =>
                entry.id === paymentId &&
                entry.refundAnswer === RefundAnswer.NoAnswer,
        );
    }

    createPayment(input: NewPayment): Payment {
        const createdAt = this.moment();
        const payment = {
            ...input,
            id: this.newId('tr_'),
            status: PaymentStatus.Open,
            createdAt,
            changedAt: createdAt,
            refundAnswer: RefundAnswer.Accept,
            silent: false,
        };
        this.state.payments.push(payment);
        this.save();
        return payment;
    }

    choose(id: string, choice: PaymentChoice): void {
        const payment = find(this.state.payments, id);
        if (
            payment.status !== PaymentStatus.Open &&
            payment.status !== PaymentStatus.Pending
        ) {
            throw unprocessable('The payment is finished already');
        }
        switch (choice) {
            case PaymentChoice.Late: {
                payment.status = PaymentStatus.Pending;
                payment.changedAt = this.moment();
                break;
            }
            case PaymentChoice.NoAnswer: {
                payment.silent = true;
                break;
            }
            case PaymentChoice.Double: {
                this.finish(payment, PaymentStatus.Paid);
                this.addMessage(id);
                break;
            }
            case PaymentChoice.Paid:
            case PaymentChoice.Failed:
            case PaymentChoice.Expired:
            case PaymentChoice.Canceled: {
                this.finish(payment, choice);
            }
        }
        this.save();
    }

    isCancelable({ method, status }: Payment): boolean {
        return (
            status === PaymentStatus.Open &&
            method !== PaymentMethod.Card &&
            method !== PaymentMethod.Ideal
        );
    }

    cancelPayment(id: string): Payment {
        const payment = find(this.state.payments, id);
        if (!this.isCancelable(payment)) {
            throw unprocessable('The payment cannot be cancelled');
        }
        this.finish(payment, PaymentStatus.Canceled);
        this.save();
        return payment;
    }

    refund(id: string, input: NewRefund): Refund {
        const payment = find(this.state.payments, id);
        if (payment.refundAnswer === RefundAnswer.Refuse) {
            throw unprocessable('The payment cannot be refunded', 'amount');
        }
        const isRepeated = this.refundsOf(id).some(
            (entry) =>
                entry.status !== RefundStatus.Failed &&
                entry.cents === input.cents &&
                this.age(entry.createdAt) < HOUR,
        );
        if (isRepeated) {
            throw new Refusal(
                409,
                'Conflict',
                'A duplicate refund has been detected',
            );
        }
        return this.addRefund(
            id,
            input,
            payment.refundAnswer === RefundAnswer.Queue
                ? RefundStatus.Queued
                : RefundStatus.Pending,
        );
    }

    refundInMollie(id: string, cents: number): void {
        this.addRefund(
            id,
            {
                cents,
                description: 'Teruggestort in de schermen van Mollie',
                metadata: null,
            },
            RefundStatus.Pending,
        );
    }

    finishRefund(
        id: string,
        status: typeof RefundStatus.Refunded | typeof RefundStatus.Failed,
    ): void {
        const refund = find(this.state.refunds, id);
        if (refund.status === RefundStatus.Failed) {
            throw unprocessable('The refund is finished already');
        }
        refund.status = status;
        this.addMessage(refund.paymentId);
        this.save();
    }

    chargeBack(id: string, cents: number): void {
        this.checkAmount(id, cents);
        this.state.chargebacks.push({
            id: this.newId('chb_'),
            paymentId: id,
            cents,
            createdAt: this.moment(),
            reversedAt: null,
        });
        this.addMessage(id);
        this.save();
    }

    reverseChargeback(id: string): void {
        const chargeback = find(this.state.chargebacks, id);
        if (chargeback.reversedAt !== null) {
            throw unprocessable('The chargeback is reversed already');
        }
        chargeback.reversedAt = this.moment();
        this.addMessage(chargeback.paymentId);
        this.save();
    }

    setRefundAnswer(id: string, answer: RefundAnswer): void {
        find(this.state.payments, id).refundAnswer = answer;
        this.save();
    }

    setSilent(silent: boolean): void {
        this.state.silent = silent;
        this.save();
    }

    setPaymentSilent(id: string, silent: boolean): void {
        find(this.state.payments, id).silent = silent;
        this.save();
    }

    repeatMessage(id: string): void {
        this.addMessage(id);
        this.save();
    }

    passTime(): void {
        const expired = this.state.payments.filter(
            (entry) =>
                entry.status === PaymentStatus.Open &&
                this.age(entry.createdAt) >= PAYMENT_TIME,
        );
        const refunded = this.state.refunds.filter(
            (entry) =>
                entry.status === RefundStatus.Pending &&
                this.age(entry.createdAt) >= REFUND_TIME,
        );
        for (const payment of expired) {
            this.finish(payment, PaymentStatus.Expired);
        }
        for (const refund of refunded) {
            refund.status = RefundStatus.Refunded;
            this.addMessage(refund.paymentId);
        }
        if (expired.length + refunded.length > 0) {
            this.save();
        }
    }

    takeDueMessages(): readonly Message[] {
        const due = this.state.messages.filter(
            (entry) => entry.dueAt !== null && this.age(entry.dueAt) >= 0,
        );
        for (const message of due) {
            message.dueAt = null;
        }
        if (due.length > 0) {
            this.save();
        }
        return due;
    }

    keepDelivery(id: string, answer: string, isAccepted: boolean): void {
        const message = find(this.state.messages, id);
        message.attempts.push({ at: this.moment(), answer });
        const wait = MESSAGE_WAITS[message.attempts.length - 1];
        message.dueAt =
            isAccepted || wait === undefined ? null : this.moment(wait);
        this.save();
    }

    keptAnswer(key: string, request: string): KeptAnswer | null {
        const answer = this.state.keptAnswers.find(
            (entry) => entry.key === key && this.age(entry.at) < KEY_TIME,
        );
        if (answer && answer.request !== request) {
            throw new Refusal(
                400,
                'Bad Request',
                'The idempotency key was used for another request',
            );
        }
        return answer ?? null;
    }

    keepAnswer(answer: Omit<KeptAnswer, 'at'>): void {
        this.state.keptAnswers = this.state.keptAnswers.filter(
            (entry) => this.age(entry.at) < KEY_TIME,
        );
        this.state.keptAnswers.push({ ...answer, at: this.moment() });
        this.save();
    }

    private addRefund(
        paymentId: string,
        input: NewRefund,
        status: RefundStatus,
    ): Refund {
        this.checkAmount(paymentId, input.cents);
        const refund = {
            ...input,
            id: this.newId('re_'),
            paymentId,
            status,
            createdAt: this.moment(),
        };
        this.state.refunds.push(refund);
        this.save();
        return refund;
    }

    private checkAmount(paymentId: string, cents: number): void {
        if (this.payment(paymentId).status !== PaymentStatus.Paid) {
            throw unprocessable('The payment is not paid');
        }
        if (cents > this.remainingCents(paymentId)) {
            throw unprocessable(
                'The amount is higher than the maximum',
                'amount',
            );
        }
    }

    private finish(
        payment: State['payments'][number],
        status: PaymentStatus,
    ): void {
        payment.status = status;
        payment.method ??=
            status === PaymentStatus.Paid ? PaymentMethod.Ideal : null;
        payment.changedAt = this.moment();
        this.addMessage(payment.id);
    }

    private addMessage(paymentId: string): void {
        const { webhookUrl } = this.payment(paymentId);
        if (webhookUrl === null || this.answersNothing(paymentId)) {
            return;
        }
        this.state.messages.push({
            id: this.newId('message_'),
            paymentId,
            url: webhookUrl,
            dueAt: this.moment(),
            attempts: [],
        });
    }

    private newId(prefix: string): string {
        return prefix + crypto.randomUUID().replaceAll('-', '').slice(0, 12);
    }

    private moment(wait = 0): string {
        return new Date(this.now().getTime() + wait).toISOString();
    }

    private age(moment: string): number {
        return this.now().getTime() - Date.parse(moment);
    }

    private save(): void {
        const next = `${this.file}.next`;
        writeFileSync(next, JSON.stringify(this.state));
        renameSync(next, this.file);
    }
}
