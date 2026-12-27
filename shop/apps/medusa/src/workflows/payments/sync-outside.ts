import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { type OrderedLine, refundAmounts } from '@minomarkt/money';
import { dayOf } from '@minomarkt/shared/dates';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    type BookChargebackInput,
    RefundWhat,
} from '@minomarkt/shared/shapes/refund';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import {
    PaymentOutcome,
    RefundPurpose,
    RefundSource,
    RefundState,
    RefundWay,
} from '@minomarkt/shared/values/order';

import { throwProblem } from '../../lib/problem.ts';
import {
    MollieResult,
    type ReadAnswer,
    readChargeback,
    readChargebacksSince,
    readRefundsSince,
} from '../../modules/mollie/client.ts';
import {
    type ChargebackAtMollie,
    type RefundAtMollie,
} from '../../modules/mollie/schemas.ts';
import { readRecord } from '../../modules/orders/history.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../modules/payments/index.ts';
import type { PaymentsService } from '../../modules/payments/service.ts';
import { SubjectType } from '../messages/person-message.ts';
import { type OrderAlert, raiseOrderAlerts } from '../orders/alerts.ts';
import { withWholeOrder } from '../orders/whole-order.ts';
import { readOrderMoney } from '../place/read-order-money.ts';
import { bookChargeback } from '../refunds/book-chargeback.ts';
import { bookRefund } from '../refunds/book-refund.ts';
import { readCodedLines } from '../refunds/coded-lines.ts';
import type { AttemptRow } from './attempts.ts';
import { endOfRefund, type SyncWork } from './sync-refunds.ts';

const OUTSIDE_KEY = 'outside';

interface OutsideRefund {
    readonly orderId: string;
    readonly paymentId: string;
    readonly refund: RefundAtMollie;
}

interface RefundPiece {
    readonly amountCents: number;
    readonly lines: ReturnType<typeof refundAmounts>['lines'] | null;
    readonly purpose: RefundPurpose;
}

interface ChargebackToBook extends BookChargebackInput {
    readonly orderId: string;
}

function paymentsOf(scope: MedusaContainer): PaymentsService {
    return scope.resolve<PaymentsService>(PAYMENTS_MODULE);
}

function valueOf<Value>(answer: ReadAnswer<Value>): Value {
    return answer.result === MollieResult.Done
        ? answer.value
        : throwProblem(ProblemCode.PaymentUnanswered, {});
}

export function splitOutsideRefund(
    amountCents: number,
    owedCents: number,
    lines: readonly OrderedLine[],
): RefundPiece[] {
    const differenceCents = Math.min(amountCents, owedCents);
    const orderCents = amountCents - differenceCents;
    const leftCents = lines.reduce(
        (sum, { netCents, refunded }) => sum + netCents - refunded.netCents,
        0,
    );
    const sharedCents = Math.min(orderCents, leftCents);
    const pieces: RefundPiece[] = [];
    if (differenceCents > 0) {
        pieces.push({
            amountCents: differenceCents,
            lines: null,
            purpose: RefundPurpose.Difference,
        });
    }
    if (orderCents > 0) {
        pieces.push({
            amountCents: orderCents,
            lines:
                sharedCents === 0
                    ? []
                    : refundAmounts({
                          lines,
                          target: {
                              what: RefundWhat.Amount,
                              amountCents: sharedCents,
                          },
                          owedCents: 0,
                          paymentsNewestFirst: [
                              { paymentId: '', leftCents: sharedCents },
                          ],
                          points: { earned: 0, spent: 0 },
                      }).lines,
            purpose: RefundPurpose.Order,
        });
    }
    return pieces;
}

const saveOutside = createStep(
    'save-outside-refund',
    async ({ orderId, paymentId, refund }: OutsideRefund, { container }) => {
        const payments = paymentsOf(container);
        const known = await payments.listRefundRecords({
            mollie_refund_id: refund.id,
        });
        if (known.length > 0) {
            return new StepResponse<
                { alerts: OrderAlert[]; refundIds: string[] },
                string[]
            >({ alerts: [], refundIds: known.map(({ id }) => id) }, []);
        }
        const [payment] = await payments.listMolliePayments(
            { id: paymentId },
            { take: 1 },
        );
        const [record, money, lines] = await Promise.all([
            readRecord(
                container.resolve<OrdersService>(ORDERS_MODULE),
                orderId,
            ),
            readOrderMoney(container, orderId),
            readCodedLines(container, orderId),
        ]);
        const pieces =
            payment?.outcome === PaymentOutcome.Booked
                ? splitOutsideRefund(
                      refund.amountCents,
                      money.owedDifferenceCents,
                      lines,
                  )
                : [
                      {
                          amountCents: refund.amountCents,
                          lines: null,
                          purpose: RefundPurpose.Order,
                      },
                  ];
        const at = new Date(refund.createdAt);
        const saved = await payments.createRefundRecords(
            pieces.map((piece) => ({
                order_id: orderId,
                mollie_payment_id: paymentId,
                mollie_refund_id: refund.id,
                purpose: piece.purpose,
                amount_cents: piece.amountCents,
                way: RefundWay.Online,
                key: `${OUTSIDE_KEY}:${refund.id}:${piece.purpose}`,
                state: RefundState.AtMollie,
                source: RefundSource.MollieScreen,
                lines: piece.lines as unknown as Record<
                    string,
                    unknown
                > | null,
                requested_at: at,
                accepted_at: at,
            })),
        );
        const refundIds = saved.map(({ id }) => id);
        const alert: OrderAlert = {
            kind: AlertKind.OutsideRefund,
            subject: {
                type: SubjectType.Order,
                id: orderId,
                event: refund.id,
            },
            values: {
                alert: AlertKind.OutsideRefund,
                orderId,
                number: String(record.visible_number),
                amountCents: refund.amountCents,
                day: dayOf(at),
            },
        };
        return new StepResponse({ alerts: [alert], refundIds }, refundIds);
    },
    async (refundIds, { container }) => {
        await paymentsOf(container).deleteRefundRecords(refundIds ?? []);
    },
);

const bookOutside = createWorkflow(
    'save-outside-refund',
    (input: WorkflowData<OutsideRefund>) => {
        const saved = withWholeOrder(input.orderId, () => {
            const refund = saveOutside(input);
            raiseOrderAlerts(refund.alerts);
            return refund;
        });
        return new WorkflowResponse(
            transform({ saved }, (given) => given.saved.refundIds),
        );
    },
);

const bookSavedRefund = createWorkflow(
    'book-saved-refund',
    (input: WorkflowData<{ orderId: string; refundId: string }>) => {
        withWholeOrder(input.orderId, () => {
            bookRefund.runAsStep({ input: { refundId: input.refundId } });
        });
        return new WorkflowResponse(input.refundId);
    },
);

async function takeOutsideRefund(
    scope: MedusaContainer,
    input: OutsideRefund,
): Promise<void> {
    const { result: refundIds } = await bookOutside(scope).run({ input });
    for (const refundId of refundIds) {
        await bookSavedRefund(scope).run({
            input: { orderId: input.orderId, refundId },
        });
    }
}

const bookLockedChargeback = createWorkflow(
    'book-locked-chargeback',
    (input: WorkflowData<ChargebackToBook>) => {
        withWholeOrder(input.orderId, () => {
            bookChargeback.runAsStep({
                input: {
                    chargebackId: input.chargebackId,
                    reversedOn: input.reversedOn,
                },
            });
        });
        return new WorkflowResponse(input.chargebackId);
    },
);

async function takeChargeback(
    scope: MedusaContainer,
    payment: AttemptRow,
    chargeback: ChargebackAtMollie,
): Promise<void> {
    const payments = paymentsOf(scope);
    const [known] = await payments.listChargebacks(
        { mollie_id: chargeback.id },
        { take: 1 },
    );
    const row =
        known ??
        (await payments.createChargebacks({
            mollie_id: chargeback.id,
            mollie_payment_id: payment.id,
            amount_cents: chargeback.amountCents,
            charged_back_on: dayOf(new Date(chargeback.createdAt)),
        }));
    const input = { chargebackId: row.id, orderId: payment.order_id };
    if (row.reversed_on === null) {
        await bookLockedChargeback(scope).run({
            input: { ...input, reversedOn: null },
        });
    }
    if (chargeback.reversedAt !== null) {
        const reversedOn = dayOf(new Date(chargeback.reversedAt));
        await bookLockedChargeback(scope).run({
            input: { ...input, reversedOn },
        });
    }
}

async function readPaymentsOf(
    scope: MedusaContainer,
    mollieIds: readonly string[],
): Promise<Map<string, AttemptRow>> {
    const rows = await paymentsOf(scope).listMolliePayments({
        mollie_id: [...new Set(mollieIds)],
    });
    return new Map(
        rows.flatMap((row) =>
            row.mollie_id === null ? [] : [[row.mollie_id, row]],
        ),
    );
}

export async function planOutsideRefunds(
    scope: MedusaContainer,
    since: Date,
): Promise<SyncWork[]> {
    const refunds = valueOf(await readRefundsSince(since));
    if (refunds.length === 0) {
        return [];
    }
    const payments = paymentsOf(scope);
    const [attempts, byNumber, byKey] = await Promise.all([
        readPaymentsOf(
            scope,
            refunds.map(({ paymentId }) => paymentId),
        ),
        payments.listRefundRecords({
            mollie_refund_id: refunds.map(({ id }) => id),
        }),
        payments.listRefundRecords({
            key: refunds.flatMap(({ key }) => (key === null ? [] : [key])),
        }),
    ]);
    const numbers = new Set(byNumber.map((row) => row.mollie_refund_id));
    return refunds.flatMap((refund): SyncWork[] => {
        const attempt = attempts.get(refund.paymentId);
        if (!attempt || numbers.has(refund.id)) {
            return [];
        }
        const own = byKey.find(({ key }) => key === refund.key);
        if (own) {
            return [
                () =>
                    payments.updateRefundRecords({
                        id: own.id,
                        mollie_refund_id: refund.id,
                    }),
            ];
        }
        return endOfRefund(refund.status) === RefundState.Failed
            ? []
            : [
                  () =>
                      takeOutsideRefund(scope, {
                          orderId: attempt.order_id,
                          paymentId: attempt.id,
                          refund,
                      }),
              ];
    });
}

export async function planChargebacks(
    scope: MedusaContainer,
    since: Date,
): Promise<SyncWork[]> {
    const chargebacks = valueOf(await readChargebacksSince(since));
    if (chargebacks.length === 0) {
        return [];
    }
    const attempts = await readPaymentsOf(
        scope,
        chargebacks.map(({ paymentId }) => paymentId),
    );
    const finished = await paymentsOf(scope).listChargebacks({
        mollie_id: chargebacks.map(({ id }) => id),
        reversed_on: { $ne: null },
    });
    const done = new Set(finished.map((row) => row.mollie_id));
    return chargebacks.flatMap((chargeback) => {
        const attempt = attempts.get(chargeback.paymentId);
        return attempt && !done.has(chargeback.id)
            ? [() => takeChargeback(scope, attempt, chargeback)]
            : [];
    });
}

export async function planOpenChargebacks(
    scope: MedusaContainer,
): Promise<SyncWork[]> {
    const payments = paymentsOf(scope);
    const open = await payments.listChargebacks({ reversed_on: null });
    const attempts = await payments.listMolliePayments({
        id: open.map((row) => row.mollie_payment_id),
    });
    return open.flatMap((row) => {
        const attempt = attempts.find(({ id }) => id === row.mollie_payment_id);
        const mollieId = attempt?.mollie_id;
        return attempt && mollieId
            ? [
                  async () =>
                      takeChargeback(
                          scope,
                          attempt,
                          valueOf(
                              await readChargeback(mollieId, row.mollie_id),
                          ),
                      ),
              ]
            : [];
    });
}
