import type { MedusaResponse } from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import { PaperLayout } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { findAskedOrder } from '~/workflows/checkout/read-order-view';
import {
    FileKind,
    renderReceipt,
} from '~/workflows/documents/render-document';
import { readInput } from '~/api/read-input';
import { sendFile } from '~/api/send-file';
import { askedOrderOf, type VisitorRequest } from '~/api/store/shop/visitor';

const Question = z.object({ document: Id.optional() });

export async function GET(
    request: VisitorRequest,
    response: MedusaResponse,
): Promise<void> {
    const { query, scope } = request;
    const orderId = await findAskedOrder(scope, askedOrderOf(request));
    const { document } = readInput(Question, query);
    const { file } = await renderReceipt(scope, orderId, {
        document,
        kind: FileKind.Pdf,
        paper: PaperLayout.A4,
        print: false,
        showsPerson: false,
    });
    sendFile(response, file, 'inline');
}
