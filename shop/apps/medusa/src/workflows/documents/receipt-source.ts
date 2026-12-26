import type { MedusaContainer } from '@medusajs/framework/types';
import {
    type LedgerRow,
    openRows,
    oppositeRows,
    sumPerRate,
} from '@minomarkt/money';
import {
    amountsOfOrder,
    amountsOfRefund,
    buildReceipt,
    finishReceipt,
    linesOfChange,
    type ReceiptPaper,
    type RefundedShare,
    type RefundToShow,
} from '@minomarkt/print/receipt/build-receipt';
import { ProblemCode } from '@minomarkt/shared/problems';
import type {
    LineAmounts,
    RateAmounts,
} from '@minomarkt/shared/shapes/amounts';
import { OrderedChoices } from '@minomarkt/shared/shapes/choices';
import type { Buyer, Receipt, Seller } from '@minomarkt/shared/shapes/receipt';
import {
    AmountRowKind,
    DocumentKind,
    PaymentOutcome,
    RefundPurpose,
    RefundState,
    RefundWay,
    WayToPay,
} from '@minomarkt/shared/values/order';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { throwProblem } from '../../lib/problem.ts';
import { DOCUMENTS_MODULE } from '../../modules/documents/index.ts';
import type {
    DocumentsService,
    StoredDocument,
} from '../../modules/documents/service.ts';
import { ORDERS_MODULE } from '../../modules/orders/index.ts';
import type { OrdersService } from '../../modules/orders/service.ts';
import { PAYMENTS_MODULE } from '../../modules/payments/index.ts';
import type { PaymentsService } from '../../modules/payments/service.ts';
import { PrintRefusal } from '../../modules/printing/refusals.ts';
import { readSettings } from '../../modules/system/settings/read.ts';
import { readShopDetails } from '../messages/shop-details.ts';
import {
    type CustomerOrder,
    readCustomerOrder,
} from '../orders/read/customer-order.ts';
import {
    ledgerRowOf,
    readRows,
    rowsOfSource,
    standingRows,
    type StoredRow,
} from '../place/write-amount-rows.ts';
import { type RefundRow, sharesOf } from '../refunds/refund-shares.ts';
import { addColumns } from '../staff-orders/read/order-lines.ts';

type PaperOfDocument = Pick<ReceiptPaper, 'madeOn' | 'number' | 'replaces'>;

export type WriteReceipt = (paper: PaperOfDocument) => Receipt;

export function refusePrint(state: PrintRefusal): never {
    return throwProblem(ProblemCode.NotPossibleNow, {
        at: null,
        person: null,
        state,
    });
}

export async function readSeller(): Promise<Seller> {
    const [{ legalName, vat }, { address, email, kvk, name, phone }] =
        await Promise.all([
            readSettings(SettingGroup.Company),
            readShopDetails(),
        ]);
    return {
        name,
        legalName: legalName || null,
        street: address.street,
        postcode: address.postcode,
        city: address.city,
        phone,
        email,
        kvk,
        vat: vat || null,
    };
}

export async function readReceivedOrder(
    scope: MedusaContainer,
    orderId: string,
): Promise<CustomerOrder> {
    const order = await readCustomerOrder(scope, orderId);
    return order.receivedAt === null
        ? refusePrint(PrintRefusal.NotReceived)
        : order;
}

export function writerOfOrder(
    order: CustomerOrder,
    seller: Seller,
    buyer: Buyer | null,
): WriteReceipt {
    return (paper) =>
        buildReceipt(
            {
                ...paper,
                belongsTo: [],
                buyer,
                kind:
                    buyer === null
                        ? DocumentKind.Receipt
                        : DocumentKind.Invoice,
                seller,
            },
            order,
            amountsOfOrder(order),
        );
}

function centsOf(refunds: readonly RefundRow[]): number {
    return refunds.reduce((sum, { amount_cents }) => sum + amount_cents, 0);
}

function changesUpTo(
    ledger: readonly StoredRow[],
    changeId: string | null,
): LedgerRow[] {
    const changes = standingRows(ledger).filter(
        ({ kind }) => kind === AmountRowKind.Change,
    );
    const last = changes.findLastIndex(
        ({ source_id }) =>
            source_id === changeId || source_id.startsWith(`${changeId}:`),
    );
    return last === -1
        ? changes.map(ledgerRowOf)
        : changes.slice(0, last + 1).map(ledgerRowOf);
}

function takenFromChanges(
    changes: readonly LedgerRow[],
    amountCents: number,
): RateAmounts[] {
    const lowered = changes.flatMap(({ kind, sourceId, ...row }) =>
        oppositeRows([row]).map((opposite) => ({
            ...opposite,
            kind,
            sourceId,
        })),
    );
    return oppositeRows(openRows(lowered, amountCents));
}

export function ratesOfDifference(
    refund: RefundRow,
    refunds: readonly RefundRow[],
    ledger: readonly StoredRow[],
): RateAmounts[] {
    const changes = changesUpTo(ledger, refund.change_id);
    const before = centsOf(
        refunds.filter(
            (one) =>
                one.id !== refund.id &&
                one.purpose === RefundPurpose.Difference &&
                one.change_id === refund.change_id &&
                one.state !== RefundState.Failed &&
                (one.requested_at < refund.requested_at ||
                    (one.requested_at.getTime() ===
                        refund.requested_at.getTime() &&
                        one.id < refund.id)),
        ),
    );
    const untilNow = takenFromChanges(changes, before + refund.amount_cents);
    return before === 0
        ? untilNow
        : oppositeRows(
              oppositeRows(
                  sumPerRate([
                      ...untilNow,
                      ...oppositeRows(takenFromChanges(changes, before)),
                  ]),
              ),
          );
}

async function readChangedLines(
    scope: MedusaContainer,
    orderId: string,
    rates: readonly RateAmounts[],
): Promise<Receipt['lines']> {
    const { netCents } = addColumns(rates);
    const receipts = await scope
        .resolve<DocumentsService>(DOCUMENTS_MODULE)
        .listReceipts(orderId);
    const place = receipts.findLastIndex(({ content }, at) => {
        const before = receipts[at - 1]?.content;
        return (
            before !== undefined &&
            before.total.netCents - content.total.netCents === netCents
        );
    });
    const [before, after] = receipts.slice(Math.max(0, place - 1), place + 1);
    return before && after
        ? linesOfChange(before.content, after.content)
        : [];
}

async function nameShares(
    scope: MedusaContainer,
    orderId: string,
    order: CustomerOrder,
    shares: readonly LineAmounts[],
): Promise<RefundedShare[]> {
    const rows = await scope
        .resolve<OrdersService>(ORDERS_MODULE)
        .listOrderLineAmounts({ order_id: orderId });
    return shares.map((amounts) => {
        const row = rows.find(
            ({ line_item_id }) => line_item_id === amounts.lineId,
        );
        const line = order.lines.find(({ id }) => id === amounts.lineId);
        return {
            name: row?.name ?? '',
            choices: OrderedChoices.parse(row?.choices ?? []),
            packageName: line?.package?.name ?? null,
            amounts,
        };
    });
}

async function readRefundToShow(
    scope: MedusaContainer,
    order: CustomerOrder,
    refund: RefundRow,
    refunds: readonly RefundRow[],
): Promise<RefundToShow | null> {
    const orderId = refund.order_id;
    const ledger = await readRows(scope, orderId);
    const isDifference = refund.purpose === RefundPurpose.Difference;
    const rates = isDifference
        ? ratesOfDifference(refund, refunds, ledger)
        : oppositeRows(
              rowsOfSource(ledger, AmountRowKind.Refund, refund.id).map(
                  ledgerRowOf,
              ),
          );
    if (rates.length === 0) {
        return null;
    }
    return {
        changedLines: isDifference
            ? await readChangedLines(scope, orderId, rates)
            : [],
        rates,
        shares: await nameShares(scope, orderId, order, sharesOf(refund)),
        total: addColumns(rates),
    };
}

async function readOriginals(
    scope: MedusaContainer,
    orderId: string,
): Promise<StoredDocument[]> {
    const documents = scope.resolve<DocumentsService>(DOCUMENTS_MODULE);
    const found = await Promise.all(
        [DocumentKind.Receipt, DocumentKind.Invoice].map((kind) =>
            documents.findLast({ kind, orderId, refundId: null }),
        ),
    );
    return found.filter((document) => document !== null);
}

export async function writerOfRefund(
    scope: MedusaContainer,
    orderId: string,
    refundId: string,
): Promise<WriteReceipt | null> {
    const payments = scope.resolve<PaymentsService>(PAYMENTS_MODULE);
    const refunds = await payments.listRefundRecords({ order_id: orderId });
    const refund = refunds.find(({ id }) => id === refundId);
    if (!refund) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    if (refund.state !== RefundState.Done) {
        return null;
    }
    const [payment] =
        refund.mollie_payment_id === null
            ? []
            : await payments.listMolliePayments(
                  { id: refund.mollie_payment_id },
                  { take: 1 },
              );
    if (payment && payment.outcome !== PaymentOutcome.Booked) {
        return null;
    }
    const order = await readCustomerOrder(scope, orderId);
    const shown = await readRefundToShow(scope, order, refund, refunds);
    if (shown === null) {
        return null;
    }
    const [seller, originals] = await Promise.all([
        readSeller(),
        readOriginals(scope, orderId),
    ]);
    const isByHand = refund.way === RefundWay.ByHand;
    return (paper) =>
        finishReceipt({
            ...buildReceipt(
                {
                    ...paper,
                    belongsTo: originals.map(({ content, number }) => ({
                        madeOn: content.madeOn,
                        number,
                    })),
                    buyer: null,
                    kind: DocumentKind.RefundReceipt,
                    seller,
                },
                order,
                amountsOfRefund(shown),
            ),
            method: isByHand ? null : (payment?.method ?? null),
            note: '',
            pickup: null,
            way: isByHand ? WayToPay.Cash : WayToPay.Online,
        });
}
