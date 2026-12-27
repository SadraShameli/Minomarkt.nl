import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createStep,
    createWorkflow,
    StepResponse,
    type WorkflowData,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { documentFingerprint } from '@minomarkt/print/receipt/fingerprint';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Id } from '@minomarkt/shared/shapes/basics';
import { Buyer } from '@minomarkt/shared/shapes/receipt';
import { DocumentKind } from '@minomarkt/shared/values/order';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { throwProblem } from '~/lib/problem';
import { DOCUMENTS_MODULE } from '~/modules/documents/index';
import type {
    DocumentsService,
    DocumentSubject,
    StoredDocument,
} from '~/modules/documents/service';
import { PrintRefusal } from '~/modules/printing/refusals';
import { writeLog } from '~/modules/staff/access/log';
import { type AskedAction, orRefuse } from '~/workflows/orders/staff-step';
import { withWholeOrder } from '~/workflows/orders/whole-order';
import { findRecord } from '~/workflows/staff-orders/read/find-record';

import {
    readReceivedOrder,
    readSeller,
    refusePrint,
    type WriteReceipt,
    writerOfOrder,
    writerOfRefund,
} from './receipt-source';

const MakeDocumentInput = z.discriminatedUnion('kind', [
    z.object({ kind: z.literal(DocumentKind.Receipt), orderId: Id }),
    z.object({
        kind: z.literal(DocumentKind.RefundReceipt),
        orderId: Id,
        refundId: Id,
    }),
    z.object({
        buyer: Buyer,
        kind: z.literal(DocumentKind.Invoice),
        orderId: Id,
    }),
]);
export type MakeDocumentInput = z.infer<typeof MakeDocumentInput>;

const NOT_NUMBERED = {
    madeOn: new Date(0).toISOString(),
    number: '',
    replaces: null,
};

function subjectOf(input: MakeDocumentInput): DocumentSubject {
    return {
        kind: input.kind,
        orderId: input.orderId,
        refundId:
            input.kind === DocumentKind.RefundReceipt ? input.refundId : null,
    };
}

async function writerOf(
    scope: MedusaContainer,
    input: MakeDocumentInput,
): Promise<WriteReceipt | null> {
    if (input.kind === DocumentKind.RefundReceipt) {
        return writerOfRefund(scope, input.orderId, input.refundId);
    }
    const [order, seller] = await Promise.all([
        readReceivedOrder(scope, input.orderId),
        readSeller(),
    ]);
    if (input.kind === DocumentKind.Receipt) {
        return writerOfOrder(order, seller, null);
    }
    return seller.vat === null
        ? refusePrint(PrintRefusal.NoVatNumber)
        : writerOfOrder(order, seller, input.buyer);
}

function documentsOf(scope: MedusaContainer): DocumentsService {
    return scope.resolve<DocumentsService>(DOCUMENTS_MODULE);
}

const writeDocument = createStep(
    'write-document',
    async (input: MakeDocumentInput, { container }) => {
        const write = await writerOf(container, input);
        return new StepResponse(
            write === null
                ? null
                : await documentsOf(container).makeDocument(container, {
                      ...subjectOf(input),
                      fingerprint: documentFingerprint(write(NOT_NUMBERED)),
                      write,
                  }),
        );
    },
);

const makeDocument = createWorkflow(
    'make-document',
    (input: WorkflowData<MakeDocumentInput>) =>
        new WorkflowResponse(
            withWholeOrder(input.orderId, () => writeDocument(input)),
        ),
);

async function findPresent(
    scope: MedusaContainer,
    input: MakeDocumentInput,
): Promise<StoredDocument | null> {
    const last = await documentsOf(scope).findNewest(subjectOf(input));
    if (last === null || input.kind === DocumentKind.RefundReceipt) {
        return last;
    }
    const write = await writerOf(scope, input);
    return write !== null &&
        last.fingerprint === documentFingerprint(write(NOT_NUMBERED))
        ? last
        : null;
}

export async function documentFor(
    scope: MedusaContainer,
    question: MakeDocumentInput,
): Promise<StoredDocument | null> {
    const input = MakeDocumentInput.parse(question);
    const present = await findPresent(scope, input);
    if (present !== null) {
        return present;
    }
    const { result } = await makeDocument(scope).run({ input });
    return result ?? null;
}

export async function makeInvoice(
    scope: MedusaContainer,
    asked: Pick<AskedAction, 'actor' | 'channel'>,
    idOrNumber: string,
    buyer: Buyer,
): Promise<{ readonly id: string; readonly number: string }> {
    const { order_id: orderId } = await findRecord(scope, idOrNumber);
    const action = StaffAction.ReceiptDownload;
    const invoice = await orRefuse(
        scope,
        { ...asked, action, subject: orderId },
        () =>
            documentFor(scope, { buyer, kind: DocumentKind.Invoice, orderId }),
    );
    if (invoice === null) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    await writeLog(scope, {
        action,
        channel: asked.channel,
        details: { documentId: invoice.id, kind: invoice.kind },
        key: `invoice:${invoice.id}`,
        person: asked.actor,
        result: ActionResult.Done,
        subject: orderId,
    });
    return { id: invoice.id, number: invoice.number };
}
