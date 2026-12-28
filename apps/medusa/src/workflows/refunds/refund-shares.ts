import { isDeepStrictEqual } from 'node:util';

import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import { createStep, StepResponse } from '@medusajs/framework/workflows-sdk';
import type { OrderedLine } from '@minomarkt/money';
import { ProblemCode } from '@minomarkt/shared/problems';
import { LineAmounts } from '@minomarkt/shared/shapes/amounts';
import {
    type AmountPart,
    RefundPurpose,
    RefundState,
} from '@minomarkt/shared/values/order';
import { OPEN_REFUNDS } from '@minomarkt/shared/values/order-steps';
import { z } from 'zod';

import { throwProblem } from '~/lib/problem';
import { ORDERS_MODULE } from '~/modules/orders/index';
import type { OrdersService } from '~/modules/orders/service';
import { PAYMENTS_MODULE } from '~/modules/payments/index';
import type { Chargeback } from '~/modules/payments/models/chargeback';
import type { RefundRecord } from '~/modules/payments/models/refund-record';
import type { PaymentsService } from '~/modules/payments/service';
import type { LineRow } from '~/workflows/place/save-line-amounts';

export type ChargebackRow = InferTypeOf<typeof Chargeback>;
export type RefundRow = InferTypeOf<typeof RefundRecord>;

const StoredShares = z.array(LineAmounts);

type RefundedColumns = Pick<
    LineRow,
    | 'id'
    | 'refunded_amount'
    | 'refunded_coupon_cents'
    | 'refunded_gross_cents'
    | 'refunded_net_cents'
    | 'refunded_package_cents'
    | 'refunded_points_cents'
    | 'refunded_vat_cents'
>;

export type SharedColumns = RefundedColumns & Pick<LineRow, 'vat_cents'>;

export async function readRefundRecord(
    scope: MedusaContainer,
    refundId: string,
): Promise<RefundRow> {
    const [refund] = await scope
        .resolve<PaymentsService>(PAYMENTS_MODULE)
        .listRefundRecords({ id: refundId }, { take: 1 });
    return refund ?? throwProblem(ProblemCode.NotFound, {});
}

export function sharesOf({ lines, purpose }: RefundRow): LineAmounts[] {
    return purpose === RefundPurpose.Order
        ? StoredShares.parse(lines ?? [])
        : [];
}

export function stillOwedOf(
    old: RefundRow,
    refunds: readonly RefundRow[],
    lines: readonly OrderedLine[],
    owedDifferenceCents: number,
): number {
    if (old.purpose === RefundPurpose.Difference) {
        return Math.min(old.amount_cents, owedDifferenceCents);
    }
    const paidBackSince = refunds
        .filter(
            ({ purpose, requested_at: at, state }) =>
                purpose === RefundPurpose.Difference &&
                state !== RefundState.Failed &&
                old.failed_at !== null &&
                new Date(at) >= new Date(old.failed_at),
        )
        .reduce((sum, { amount_cents: cents }) => sum + cents, 0);
    const leftOnLines = sharesOf(old).reduce((sum, share) => {
        const line = lines.find(
            ({ lineId, part }) =>
                lineId === share.lineId && part === share.part,
        );
        const left = line ? line.netCents - line.refunded.netCents : 0;
        return sum + Math.min(share.netCents, left);
    }, 0);
    return Math.max(
        0,
        Math.min(
            leftOnLines,
            old.amount_cents - paidBackSince - owedDifferenceCents,
        ),
    );
}

export function sharesOfChargeback({
    lines,
}: Pick<ChargebackRow, 'lines'>): LineAmounts[] {
    return StoredShares.parse(lines ?? []);
}

export function sharesAtBank(
    chargebacks: readonly Pick<ChargebackRow, 'lines' | 'reversed_on'>[],
): LineAmounts[] {
    return chargebacks
        .filter(({ reversed_on }) => reversed_on === null)
        .flatMap(sharesOfChargeback);
}

export async function readSharesAtBank(
    scope: MedusaContainer,
    orderId: string,
    exceptId?: string,
): Promise<LineAmounts[]> {
    const service = scope.resolve<PaymentsService>(PAYMENTS_MODULE);
    const payments = await service.listMolliePayments(
        { order_id: orderId },
        { select: ['id'] },
    );
    const chargebacks = await service.listChargebacks({
        mollie_payment_id: payments.map(({ id }) => id),
    });
    return sharesAtBank(chargebacks.filter(({ id }) => id !== exceptId));
}

function refundedOf(line: LineRow): RefundedColumns {
    return {
        id: line.id,
        refunded_amount: line.refunded_amount,
        refunded_gross_cents: line.refunded_gross_cents,
        refunded_package_cents: line.refunded_package_cents,
        refunded_coupon_cents: line.refunded_coupon_cents,
        refunded_points_cents: line.refunded_points_cents,
        refunded_net_cents: line.refunded_net_cents,
        refunded_vat_cents: line.refunded_vat_cents,
    };
}

export function refundedColumns(
    line: Pick<LineRow, 'id' | 'line_item_id' | 'part'>,
    refunds: readonly RefundRow[],
): RefundedColumns {
    const shares = refunds
        .filter(({ state }) => state !== RefundState.Failed)
        .flatMap(sharesOf)
        .filter(
            ({ lineId, part }) =>
                lineId === line.line_item_id && part === line.part,
        );
    const total = (amountOf: (share: LineAmounts) => number): number =>
        shares.reduce((sum, share) => sum + amountOf(share), 0);
    return {
        id: line.id,
        refunded_amount: total(({ pieces }) => pieces),
        refunded_gross_cents: total(({ grossCents }) => grossCents),
        refunded_package_cents: total(({ packageCents }) => packageCents),
        refunded_coupon_cents: total(({ couponCents }) => couponCents),
        refunded_points_cents: total(({ pointsCents }) => pointsCents),
        refunded_net_cents: total(({ netCents }) => netCents),
        refunded_vat_cents: total(({ vatCents }) => vatCents),
    };
}

export function withoutOpenRefunds(
    lines: readonly LineRow[],
    refunds: readonly RefundRow[],
): LineRow[] {
    const open = refunds.filter(({ state }) => OPEN_REFUNDS.includes(state));
    return lines.map((line) => {
        const asked = refundedColumns(line, open);
        return {
            ...line,
            refunded_amount: line.refunded_amount - asked.refunded_amount,
            refunded_gross_cents:
                line.refunded_gross_cents - asked.refunded_gross_cents,
            refunded_package_cents:
                line.refunded_package_cents - asked.refunded_package_cents,
            refunded_coupon_cents:
                line.refunded_coupon_cents - asked.refunded_coupon_cents,
            refunded_points_cents:
                line.refunded_points_cents - asked.refunded_points_cents,
            refunded_net_cents:
                line.refunded_net_cents - asked.refunded_net_cents,
            refunded_vat_cents:
                line.refunded_vat_cents - asked.refunded_vat_cents,
        };
    });
}

export function areSharesRight(
    lines: readonly LineRow[],
    refunds: readonly RefundRow[],
): boolean {
    return lines.every((line) =>
        isDeepStrictEqual(refundedColumns(line, refunds), refundedOf(line)),
    );
}

export interface CorrectedVat {
    readonly lineId: string;
    readonly part: AmountPart;
    readonly vatCents: number;
}

export async function restoreLines(
    scope: MedusaContainer,
    before: readonly SharedColumns[],
): Promise<void> {
    await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .updateOrderLineAmounts([...before]);
}

export async function saveRefundedShares(
    scope: MedusaContainer,
    orderId: string,
    correctedVat: readonly CorrectedVat[] = [],
): Promise<SharedColumns[]> {
    const orders = scope.resolve<OrdersService>(ORDERS_MODULE);
    const [lines, refunds] = await Promise.all([
        orders.listOrderLineAmounts({ order_id: orderId }),
        scope
            .resolve<PaymentsService>(PAYMENTS_MODULE)
            .listRefundRecords({ order_id: orderId }),
    ]);
    await orders.updateOrderLineAmounts(
        lines.map((line) => ({
            ...refundedColumns(line, refunds),
            vat_cents:
                correctedVat.find(
                    ({ lineId, part }) =>
                        lineId === line.line_item_id && part === line.part,
                )?.vatCents ?? line.vat_cents,
        })),
    );
    return lines.map((line) => ({
        ...refundedOf(line),
        vat_cents: line.vat_cents,
    }));
}

export const saveRefundedSharesStep = createStep(
    'save-refunded-shares',
    async (
        {
            correctedVat,
            orderId,
        }: { orderId: string; correctedVat: readonly CorrectedVat[] },
        { container },
    ) =>
        new StepResponse(
            orderId,
            await saveRefundedShares(container, orderId, correctedVat),
        ),
    async (before, { container }) => {
        await restoreLines(container, before ?? []);
    },
);
