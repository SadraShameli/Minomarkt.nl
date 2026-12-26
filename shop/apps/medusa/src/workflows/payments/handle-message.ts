import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { HandleMessageInput } from '@minomarkt/shared/shapes/order';

import { describeError } from '../../lib/describe-error.ts';
import { throwProblem } from '../../lib/problem.ts';
import { MollieResult, readPayment } from '../../modules/mollie/client.ts';
import { PAYMENTS_MODULE } from '../../modules/payments/index.ts';
import type { PaymentsService } from '../../modules/payments/service.ts';
import type { AttemptRow } from './attempts.ts';
import { settlePayment } from './settle-payment.ts';

export async function findAttemptOfMollie(
    scope: MedusaContainer,
    mollieId: string,
): Promise<AttemptRow | null> {
    const payments = scope.resolve<PaymentsService>(PAYMENTS_MODULE);
    const [known] = await payments.listMolliePayments(
        { mollie_id: mollieId },
        { take: 1 },
    );
    if (known) {
        return known;
    }
    const answer = await readPayment(mollieId);
    if (answer.result === MollieResult.NoAnswer) {
        return throwProblem(ProblemCode.PaymentUnanswered, {});
    }
    if (answer.result === MollieResult.NotFound || !answer.value.metadata) {
        return null;
    }
    const { attemptId, orderId } = answer.value.metadata;
    const [attempt] = await payments.listMolliePayments(
        { id: attemptId, order_id: orderId },
        { take: 1 },
    );
    if (!attempt) {
        return null;
    }
    if (attempt.mollie_id !== null && attempt.mollie_id !== mollieId) {
        throw new Error(`Attempt ${attemptId} has two payments at Mollie.`);
    }
    return payments.updateMolliePayments({
        id: attempt.id,
        mollie_id: mollieId,
    });
}

export async function handleMessage(
    scope: MedusaContainer,
    { messageId }: HandleMessageInput,
): Promise<void> {
    const payments = scope.resolve<PaymentsService>(PAYMENTS_MODULE);
    const [message] = await payments.listMollieMessages(
        { id: messageId },
        { take: 1 },
    );
    if (!message || message.handled_at !== null) {
        return;
    }
    const attempts = message.attempts + 1;
    try {
        const attempt = await findAttemptOfMollie(scope, message.mollie_id);
        if (attempt) {
            await settlePayment(scope, {
                orderId: attempt.order_id,
                paymentId: attempt.id,
            });
        }
    } catch (fault) {
        await payments.updateMollieMessages({
            id: messageId,
            attempts,
            error: describeError(fault),
        });
        throw fault;
    }
    await payments.updateMollieMessages({
        id: messageId,
        attempts,
        error: null,
        handled_at: new Date(),
    });
}
