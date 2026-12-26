import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Buyer } from '@minomarkt/shared/shapes/receipt';
import { DocumentKind } from '@minomarkt/shared/values/order';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { throwProblem } from '../../lib/problem.ts';
import { writeLog } from '../../modules/staff/access/log.ts';
import { type AskedAction, orRefuse } from '../orders/staff-step.ts';
import { findRecord } from '../staff-orders/read/find-record.ts';
import { documentFor } from './make-document.ts';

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
