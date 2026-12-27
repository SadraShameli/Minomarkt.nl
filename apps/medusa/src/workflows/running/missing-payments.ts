import type { MedusaContainer } from '@medusajs/framework/types';
import { toCents } from '@minomarkt/money';
import { PaymentState } from '@minomarkt/shared/values/order';
import { subMinutes } from 'date-fns';
import { z } from 'zod';

import { MollieResult, readRowsSince } from '~/modules/mollie/client';
import { ListAtMollie } from '~/modules/mollie/schemas';
import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { PaymentsService } from '~/modules/payments/service';

const MINUTES_BEFORE = 10;

const WITH_MONEY: ReadonlySet<string> = new Set([
    PaymentState.Open,
    PaymentState.Paid,
    PaymentState.Pending,
]);

export const PaymentToFind = z
    .object({
        amount: z.object({ value: z.string() }),
        createdAt: z.iso
            .datetime({ offset: true })
            .transform((value) => new Date(value).toISOString()),
        description: z.string(),
        id: z.string(),
        metadata: z.object({ attemptId: z.string() }).nullable().catch(null),
        status: z.string(),
    })
    .transform(({ amount, metadata, ...payment }) => ({
        ...payment,
        amountCents: toCents(amount.value),
        attemptId: metadata?.attemptId ?? null,
    }));

export type PaymentToFind = z.output<typeof PaymentToFind>;

interface KnownPayments {
    readonly attemptIds: ReadonlySet<string>;
    readonly mollieIds: ReadonlySet<string>;
}

export function findMissing(
    payments: readonly PaymentToFind[],
    { attemptIds, mollieIds }: KnownPayments,
): PaymentToFind[] {
    return payments.filter(
        ({ attemptId, id, status }) =>
            WITH_MONEY.has(status) &&
            !mollieIds.has(id) &&
            (attemptId === null || !attemptIds.has(attemptId)),
    );
}

async function readKnown(
    scope: MedusaContainer,
    payments: readonly PaymentToFind[],
): Promise<KnownPayments> {
    const service = scope.resolve<PaymentsService>(PAYMENTS_MODULE);
    const [byMollie, byAttempt] = await Promise.all([
        service.listMolliePayments(
            { mollie_id: payments.map(({ id }) => id) },
            { select: ['mollie_id'], take: null },
        ),
        service.listMolliePayments(
            { id: payments.flatMap(({ attemptId }) => attemptId ?? []) },
            { select: ['id'], take: null },
        ),
    ]);
    return {
        attemptIds: new Set(byAttempt.map(({ id }) => id)),
        mollieIds: new Set(
            byMollie.flatMap(({ mollie_id }) => mollie_id ?? []),
        ),
    };
}

export async function readMissingPayments(
    scope: MedusaContainer,
    restoredAt: Date,
): Promise<PaymentToFind[]> {
    const answer = await readRowsSince(
        PaymentToFind,
        (mollie, part) => mollie.payments.list(part),
        ListAtMollie.Payments,
        subMinutes(restoredAt, MINUTES_BEFORE),
    );
    if (answer.result !== MollieResult.Done) {
        throw new Error('Mollie gave no list of payments');
    }
    return findMissing(answer.value, await readKnown(scope, answer.value));
}
