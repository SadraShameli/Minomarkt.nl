import type { MedusaResponse } from '@medusajs/framework/http';
import { Id } from '@minomarkt/shared/shapes/basics';
import { PaperLayout } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import { readInput } from '~/api/read-input';
import { sendFile } from '~/api/send-file';
import {
    askedOrderOf,
    languageOf,
    type VisitorRequest,
} from '~/api/store/shop/visitor';
import { findAskedOrder } from '~/workflows/checkout/read-order-view';
import { FileKind, renderReceipt } from '~/workflows/documents/render-document';

const Question = z.object({ document: Id.optional() });

export async function GET(
    request: VisitorRequest,
    response: MedusaResponse,
): Promise<void> {
    const { query, scope } = request;
    const { orderId } = await findAskedOrder(scope, askedOrderOf(request));
    const { document } = readInput(Question, query);
    const { file } = await renderReceipt(scope, orderId, {
        document,
        isForStaff: false,
        language: languageOf(request),
        kind: FileKind.Pdf,
        paper: PaperLayout.A4,
        print: false,
    });
    sendFile(response, file, 'inline');
}
