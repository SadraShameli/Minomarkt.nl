import type { MedusaContainer } from '@medusajs/framework/types';
import { CheckoutIssue } from '@minomarkt/emails/lib/alerts';
import { paymentAddress } from '@minomarkt/shared/payment-address';
import { ProblemCode } from '@minomarkt/shared/problems';
import { PaymentState } from '@minomarkt/shared/values/order';

import { readProblem } from '~/lib/problem';

import { warnDuringCheckout } from './checkout-warning';
import { type PaymentToStart, startPayment } from './start-payment';

export async function beginPayment(
    scope: MedusaContainer,
    input: PaymentToStart,
): Promise<string | null> {
    const { method, orderId } = input;
    try {
        const { result } = await startPayment(scope).run({ input });
        if (result.state === PaymentState.Paid) {
            return null;
        }
        const address = paymentAddress(result.payAddress);
        if (!address && result.state === PaymentState.Open) {
            await warnDuringCheckout(scope, {
                issue: CheckoutIssue.Redirect,
                method,
                orderId,
            });
        }
        return address;
    } catch (error) {
        const problem = readProblem(error);
        if (
            !problem ||
            problem.code === ProblemCode.PaymentNotPossible ||
            problem.code === ProblemCode.PaymentUnanswered
        ) {
            await warnDuringCheckout(scope, {
                issue: CheckoutIssue.Start,
                method,
                orderId,
            });
        }
        throw error;
    }
}
