import type { MedusaContainer } from '@medusajs/framework/types';
import { captureError } from '@minomarkt/observability/logger';
import {
    receiptFileName,
    receiptPage,
    testFileName,
    testPage,
    withPrintWindow,
    withStylesheet,
} from '@minomarkt/print/layout/render';
import {
    withoutPerson,
    withPresent,
} from '@minomarkt/print/receipt/build-receipt';
import {
    readLetters,
    readStylesheet,
} from '@minomarkt/print/styles/stylesheets';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Id } from '@minomarkt/shared/shapes/basics';
import { readRenderRefusal } from '@minomarkt/shared/shapes/render-refusal';
import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';
import { DocumentKind, PaperLayout } from '@minomarkt/shared/values/order';
import { TO_BE_PICKED_UP } from '@minomarkt/shared/values/order-steps';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { readEnvironment } from '~/environment';
import { throwProblem } from '~/lib/problem';
import { DOCUMENTS_MODULE } from '~/modules/documents/index';
import type { DocumentsService } from '~/modules/documents/service';
import { PrintRefusal } from '~/modules/printing/refusals';
import { writeLog } from '~/modules/staff/access/log';
import { receiptAsCustomerRead } from '~/workflows/orders/read/as-customer-read';
import { readCustomerOrder } from '~/workflows/orders/read/customer-order';
import { type AskedAction, orRefuse } from '~/workflows/orders/staff-step';
import { findRecord } from '~/workflows/staff-orders/read/find-record';

import { documentFor } from './make-document';
import { readSeller, refusePrint } from './receipt-source';

export const FileKind = {
    Html: 'html',
    Pdf: 'pdf',
    Png: 'png',
} as const;

export type FileKind = (typeof FileKind)[keyof typeof FileKind];

export const FileQuestion = z.object({
    kind: z.enum(FileKind).default(FileKind.Html),
    paper: z.enum(PaperLayout),
    print: z
        .literal('1')
        .optional()
        .transform((asked) => asked === '1'),
});
export type FileQuestion = z.infer<typeof FileQuestion>;

export const ReceiptQuestion = FileQuestion.extend({
    document: Id.optional(),
});
export type ReceiptQuestion = z.infer<typeof ReceiptQuestion>;

export interface PrintedFile {
    readonly content: Buffer | string;
    readonly kind: FileKind;
    readonly name: string;
}

const RENDER_WAITS_MS = 25_000;
const IMAGE_SCALE = 2;
const TOO_LARGE = 422;

const SIZES = {
    [PaperLayout.A4]: {
        paper: { heightMm: 297, widthMm: 210 },
        size: { widthPx: 794 },
    },
    [PaperLayout.Thermal]: {
        paper: { widthMm: 80 },
        size: { widthPx: 303 },
    },
} as const;

async function askRender(
    path: 'image' | 'pdf',
    body: Readonly<Record<string, unknown>>,
): Promise<Buffer> {
    const { RENDER_URL, SITE_KEY } = readEnvironment();
    const response = await fetch(new URL(path, RENDER_URL), {
        body: JSON.stringify(body),
        headers: {
            'content-type': 'application/json',
            'x-site-key': SITE_KEY,
        },
        method: 'POST',
        signal: AbortSignal.timeout(RENDER_WAITS_MS),
    });
    if (!response.ok) {
        const { message } = await readRenderRefusal(response);
        throw new Error(message, { cause: response.status });
    }
    return Buffer.from(await response.arrayBuffer());
}

export async function renderFile(
    kind: Exclude<FileKind, typeof FileKind.Html>,
    html: string,
    paper: PaperLayout,
    refuseLongImage?: () => never,
): Promise<Buffer> {
    const sizes = SIZES[paper];
    try {
        return kind === FileKind.Pdf
            ? await askRender('pdf', { html, paper: sizes.paper })
            : await askRender('image', {
                  html,
                  scale: IMAGE_SCALE,
                  size: sizes.size,
              });
    } catch (error) {
        if (
            kind === FileKind.Png &&
            error instanceof Error &&
            error.cause === TOO_LARGE
        ) {
            refuseLongImage?.();
        }
        captureError(error);
        return refusePrint(PrintRefusal.RenderFailed);
    }
}

async function toFile(
    page: string,
    name: string,
    { kind, paper, print }: FileQuestion,
): Promise<PrintedFile> {
    const [styles, letters] = await Promise.all([
        readStylesheet(paper),
        readLetters(),
    ]);
    const html = withStylesheet(page, `${styles}\n${letters}`);
    if (kind === FileKind.Html) {
        return { content: print ? withPrintWindow(html) : html, kind, name };
    }
    return {
        content: await renderFile(kind, html, paper),
        kind,
        name: `${name}.${kind}`,
    };
}

async function findDocument(
    scope: MedusaContainer,
    orderId: string,
    documentId: string | undefined,
) {
    const document =
        documentId === undefined
            ? await documentFor(scope, { kind: DocumentKind.Receipt, orderId })
            : await scope
                  .resolve<DocumentsService>(DOCUMENTS_MODULE)
                  .findOfOrder(orderId, documentId);
    return document ?? throwProblem(ProblemCode.NotFound, {});
}

export async function renderReceipt(
    scope: MedusaContainer,
    orderId: string,
    {
        document: documentId,
        isForStaff,
        language,
        ...question
    }: ReceiptQuestion & {
        readonly isForStaff: boolean;
        readonly language: Locale;
    },
) {
    const [document, order] = await Promise.all([
        findDocument(scope, orderId, documentId),
        readCustomerOrder(scope, orderId),
    ]);
    const saved = withPresent(document.content, order);
    const present = isForStaff
        ? saved
        : await receiptAsCustomerRead(scope, orderId, saved, language, order);
    const isForPerson =
        document.kind === DocumentKind.Invoice ||
        (isForStaff && TO_BE_PICKED_UP.includes(order.state));
    const receipt = isForPerson ? present : withoutPerson(present);
    const file = await toFile(
        receiptPage(receipt, question.paper, language),
        receiptFileName(receipt, question.paper, language),
        question,
    );
    return { document, file };
}

export async function downloadReceipt(
    scope: MedusaContainer,
    asked: Omit<AskedAction, 'action' | 'subject'>,
    idOrNumber: string,
    question: ReceiptQuestion,
): Promise<PrintedFile> {
    const { order_id: orderId } = await findRecord(scope, idOrNumber);
    const action = StaffAction.ReceiptDownload;
    const { document, file } = await orRefuse(
        scope,
        { ...asked, action, subject: orderId },
        () =>
            renderReceipt(scope, orderId, {
                ...question,
                isForStaff: true,
                language: DEFAULT_LOCALE,
            }),
    );
    if (question.kind !== FileKind.Html || question.print) {
        await writeLog(scope, {
            action,
            channel: asked.channel,
            details: {
                documentId: document.id,
                kind: document.kind,
                paper: question.paper,
            },
            key: crypto.randomUUID(),
            person: asked.actor,
            result: ActionResult.Done,
            subject: orderId,
        });
    }
    return file;
}

export async function renderTest(question: FileQuestion): Promise<PrintedFile> {
    const { name: brand } = await readSeller();
    const test = { brand, madeOn: new Date() };
    return toFile(
        testPage(test, question.paper),
        testFileName(test, question.paper),
        question,
    );
}
