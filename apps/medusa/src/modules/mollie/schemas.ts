import { toCents } from '@minomarkt/money';
import { paymentAddress } from '@minomarkt/shared/payment-address';
import { PaymentState, PayMethod } from '@minomarkt/shared/values/order';
import { z } from 'zod';

export const OUR_KEY_PREFIX = 'mino-';

export function payKey(attemptId: string): string {
    return `${OUR_KEY_PREFIX}pay:${attemptId}`;
}

export function refundKey(refundRecordId: string): string {
    return `${OUR_KEY_PREFIX}refund:${refundRecordId}`;
}

export function returnKey(attemptId: string, attempt: number): string {
    return `${OUR_KEY_PREFIX}return:${attemptId}:${attempt}`;
}

export const RefundStatus = {
    Queued: 'queued',
    Pending: 'pending',
    Processing: 'processing',
    Refunded: 'refunded',
    Failed: 'failed',
    Canceled: 'canceled',
} as const;

export type RefundStatus = (typeof RefundStatus)[keyof typeof RefundStatus];

export const PaymentNumber = z.string().regex(/^tr_[A-Za-z0-9]+$/);

const amount = z
    .object({ currency: z.string(), value: z.string() })
    .transform(({ currency, value }) => ({
        currency,
        amountCents: toCents(value),
    }));

const moment = z.iso
    .datetime({ offset: true })
    .transform((value) => new Date(value).toISOString());

const momentOrNull = moment.nullish().transform((value) => value ?? null);

const reference = z.string().min(1).catch('');
const paymentMetadata = z
    .object({ key: reference, orderId: reference, attemptId: reference })
    .nullish()
    .transform((value) => value ?? null)
    .catch({ key: '', orderId: '', attemptId: '' });

export function validReferences(
    metadata: z.output<typeof paymentMetadata>,
): boolean {
    return (
        metadata === null ||
        (metadata.orderId !== '' &&
            metadata.attemptId !== '' &&
            metadata.key === payKey(metadata.attemptId))
    );
}

const refundMetadata = z.object({ key: z.string() }).nullable().catch(null);

const payMethod = z.enum(PayMethod).nullable().catch(null);

export const CardWallet = z.enum([PayMethod.ApplePay, PayMethod.GooglePay]);

const cardDetails = z.object({ wallet: CardWallet }).nullable().catch(null);

export const PaymentAtMollie = z
    .object({
        id: z.string(),
        status: z.enum([
            PaymentState.Open,
            PaymentState.Pending,
            PaymentState.Paid,
            PaymentState.Failed,
            PaymentState.Canceled,
            PaymentState.Expired,
        ]),
        amount,
        method: payMethod,
        details: cardDetails,
        metadata: paymentMetadata,
        createdAt: moment,
        paidAt: momentOrNull,
        failedAt: momentOrNull,
        canceledAt: momentOrNull,
        expiredAt: momentOrNull,
        links: z.object({
            checkout: z.object({ href: z.string() }).nullable().catch(null),
        }),
    })
    .transform((payment) => ({
        id: payment.id,
        status: payment.status,
        ...payment.amount,
        method:
            payment.status === PaymentState.Paid &&
            payment.method === PayMethod.CreditCard
                ? (payment.details?.wallet ?? payment.method)
                : payment.method,
        metadata: payment.metadata,
        payAddress: validReferences(payment.metadata)
            ? paymentAddress(payment.links.checkout?.href ?? null)
            : null,
        createdAt: payment.createdAt,
        paidAt: payment.paidAt,
        endedAt: payment.failedAt ?? payment.canceledAt ?? payment.expiredAt,
    }));

export type PaymentAtMollie = z.output<typeof PaymentAtMollie>;

export const RefundAtMollie = z
    .object({
        id: z.string(),
        paymentId: z.string(),
        status: z.enum(RefundStatus),
        amount,
        metadata: refundMetadata,
        createdAt: moment,
    })
    .transform(({ amount: money, metadata, ...refund }) => ({
        ...refund,
        ...money,
        key: metadata?.key ?? null,
    }));

export type RefundAtMollie = z.output<typeof RefundAtMollie>;

export const ChargebackAtMollie = z
    .object({
        id: z.string(),
        paymentId: z.string(),
        amount,
        createdAt: moment,
        reversedAt: momentOrNull,
    })
    .transform(({ amount: money, ...chargeback }) => ({
        ...chargeback,
        ...money,
    }));

export type ChargebackAtMollie = z.output<typeof ChargebackAtMollie>;

export const AvailableMethods = z
    .object({
        embedded: z.object({ methods: z.array(z.object({ id: z.string() })) }),
    })
    .transform(({ embedded }) => embedded.methods.map(({ id }) => id));

export const ListAtMollie = {
    Payments: 'payments',
    Refunds: 'refunds',
    Chargebacks: 'chargebacks',
} as const;

export type ListAtMollie = (typeof ListAtMollie)[keyof typeof ListAtMollie];

type PageAtMollie<Row> = { rows: Row[]; next: string | null };

const nextFrom = z
    .object({ href: z.url() })
    .transform(({ href }) => new URL(href).searchParams.get('from'))
    .pipe(z.string().min(1));

export function pageOf<Row>(
    row: z.ZodType<Row>,
    list: ListAtMollie,
): z.ZodType<PageAtMollie<Row>> {
    return z
        .object({
            embedded: z.object({ [list]: z.array(row) }),
            links: z.object({ next: nextFrom.nullable() }),
        })
        .transform(({ embedded, links }) => ({
            rows: Object.values(embedded).flat(),
            next: links.next,
        }));
}

export function toNameOfClient(_name: string, value: unknown): unknown {
    const found = z.looseObject({}).safeParse(value);
    return found.success
        ? Object.fromEntries(
              Object.entries(found.data).map(([name, part]) => [
                  name.replace(/^_(?=(?:embedded|links)$)/, ''),
                  part,
              ]),
          )
        : value;
}

export const SessionData = z.looseObject({
    mollieId: z.string().nullish(),
    refunds: z.record(z.string(), z.string()).default({}),
});

export type SessionData = z.output<typeof SessionData>;
