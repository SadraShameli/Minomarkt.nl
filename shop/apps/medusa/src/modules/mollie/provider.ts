import type {
    AuthorizePaymentInput,
    AuthorizePaymentOutput,
    CancelPaymentInput,
    CancelPaymentOutput,
    CapturePaymentInput,
    CapturePaymentOutput,
    DeletePaymentInput,
    DeletePaymentOutput,
    GetPaymentStatusInput,
    GetPaymentStatusOutput,
    InitiatePaymentInput,
    InitiatePaymentOutput,
    Logger,
    RefundPaymentInput,
    RefundPaymentOutput,
    RetrievePaymentInput,
    RetrievePaymentOutput,
    UpdatePaymentInput,
    UpdatePaymentOutput,
    WebhookActionResult,
} from '@medusajs/framework/types';
import {
    AbstractPaymentProvider,
    MathBN,
    PaymentActions,
    PaymentSessionStatus,
} from '@medusajs/framework/utils';
import { toCents } from '@minomarkt/money';
import { ProblemCode } from '@minomarkt/shared/problems';
import { PaymentState } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { throwProblem } from '~/lib/problem';

import {
    closePayment,
    MollieResult,
    readPayment,
    refundPayment,
} from './client.ts';
import { type PaymentAtMollie, SessionData } from './schemas.ts';

type Container = { readonly logger: Logger };

const NewSessionData = z.looseObject({ session_id: z.string().min(1) });

const RefundRequest = z.object({
    key: z.string(),
    paymentId: z.string(),
});

const SESSION_STATUSES: Readonly<
    Record<PaymentAtMollie['status'], PaymentSessionStatus>
> = {
    [PaymentState.Open]: PaymentSessionStatus.PENDING_AUTHORIZATION,
    [PaymentState.Pending]: PaymentSessionStatus.PENDING_AUTHORIZATION,
    [PaymentState.Paid]: PaymentSessionStatus.CAPTURED,
    [PaymentState.Failed]: PaymentSessionStatus.ERROR,
    [PaymentState.Canceled]: PaymentSessionStatus.CANCELED,
    [PaymentState.Expired]: PaymentSessionStatus.CANCELED,
};

export class MollieProvider extends AbstractPaymentProvider {
    static override identifier = 'mollie';

    private readonly logger: Logger;

    constructor(container: Container, options?: Record<string, unknown>) {
        super(container, options);
        this.logger = container.logger;
    }

    async initiatePayment({
        data,
    }: InitiatePaymentInput): Promise<InitiatePaymentOutput> {
        const session = NewSessionData.parse(data);
        return {
            id: session.session_id,
            status: PaymentSessionStatus.PENDING,
            data: { ...session, mollieId: null },
        };
    }

    async updatePayment({
        data,
    }: UpdatePaymentInput): Promise<UpdatePaymentOutput> {
        return { data };
    }

    async authorizePayment({
        data,
    }: AuthorizePaymentInput): Promise<AuthorizePaymentOutput> {
        const payment = await this.readAtMollie(data);
        return {
            data,
            status:
                payment?.status === PaymentState.Paid
                    ? PaymentSessionStatus.CAPTURED
                    : PaymentSessionStatus.PENDING_AUTHORIZATION,
        };
    }

    async capturePayment({
        data,
    }: CapturePaymentInput): Promise<CapturePaymentOutput> {
        return { data };
    }

    async refundPayment({
        data,
        amount,
        context,
    }: RefundPaymentInput): Promise<RefundPaymentOutput> {
        const session = SessionData.parse(data);
        const { key, paymentId } = RefundRequest.parse({
            key: context?.idempotency_key,
            paymentId: session.mollieId,
        });
        const answer = await refundPayment({
            paymentId,
            key,
            amountCents: toCents(MathBN.convert(amount).toFixed(0)),
        });
        if (answer.result === MollieResult.Done) {
            return {
                data: {
                    ...session,
                    refunds: { ...session.refunds, [key]: answer.value.id },
                },
            };
        }
        this.logger.warn(
            `Refund ${key} at Mollie: ${answer.result}, ${answer.detail}`,
        );
        switch (answer.result) {
            case MollieResult.Waiting: {
                return throwProblem(ProblemCode.RefundWaiting, {});
            }
            case MollieResult.Refused: {
                return throwProblem(ProblemCode.RefundRefused, {});
            }
            case MollieResult.NoAnswer: {
                return throwProblem(ProblemCode.PaymentUnanswered, {});
            }
        }
    }

    async cancelPayment({
        data,
    }: CancelPaymentInput): Promise<CancelPaymentOutput> {
        await this.closeAtMollie(data);
        return { data };
    }

    async deletePayment({
        data,
    }: DeletePaymentInput): Promise<DeletePaymentOutput> {
        await this.closeAtMollie(data);
        return { data };
    }

    async getPaymentStatus({
        data,
    }: GetPaymentStatusInput): Promise<GetPaymentStatusOutput> {
        const payment = await this.readAtMollie(data);
        return {
            data,
            status:
                payment === null
                    ? PaymentSessionStatus.PENDING
                    : SESSION_STATUSES[payment.status],
        };
    }

    async retrievePayment({
        data,
    }: RetrievePaymentInput): Promise<RetrievePaymentOutput> {
        return { data: { ...data, payment: await this.readAtMollie(data) } };
    }

    async getWebhookActionAndData(): Promise<WebhookActionResult> {
        return { action: PaymentActions.NOT_SUPPORTED };
    }

    private async readAtMollie(
        data: Record<string, unknown> | undefined,
    ): Promise<PaymentAtMollie | null> {
        const { mollieId } = SessionData.parse(data ?? {});
        if (!mollieId) {
            return null;
        }
        const answer = await readPayment(mollieId);
        if (answer.result === MollieResult.Done) {
            return answer.value;
        }
        this.logger.warn(
            `Payment ${mollieId} at Mollie: ${answer.result}, ${answer.detail}`,
        );
        return throwProblem(ProblemCode.PaymentUnanswered, {});
    }

    private async closeAtMollie(
        data: Record<string, unknown> | undefined,
    ): Promise<void> {
        const { mollieId } = SessionData.parse(data ?? {});
        if (!mollieId) {
            return;
        }
        const answer = await closePayment(mollieId);
        if (answer.result !== MollieResult.Done) {
            this.logger.warn(
                `Closing ${mollieId} at Mollie: ${answer.result}, ${answer.detail}`,
            );
        }
    }
}
