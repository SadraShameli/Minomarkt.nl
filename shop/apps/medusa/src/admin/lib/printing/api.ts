import {
    ProblemCode,
    type ShopProblem,
} from '@minomarkt/shared/problems';
import type { Buyer } from '@minomarkt/shared/shapes/receipt';
import type { PaperLayout } from '@minomarkt/shared/values/order';
import * as z from 'zod';

import { PrintBoard } from '../../../workflows/printing/read/board-shape.ts';
import { askShop } from '../../components/access/ask-shop.ts';
import { printing } from '../../i18n/printing.ts';

const PRINTING = '/admin/shop/printing';
const ORDERS = '/admin/shop/orders';

export const FileKind = {
    Html: 'html',
    Pdf: 'pdf',
    Png: 'png',
} as const;

export type FileKind = (typeof FileKind)[keyof typeof FileKind];

export interface ReceiptQuestion {
    readonly documentId?: string;
    readonly kind: FileKind;
    readonly paper: PaperLayout;
    readonly prints?: boolean;
}

function fileQuery({
    documentId,
    kind,
    paper,
    prints = false,
}: ReceiptQuestion): URLSearchParams {
    return new URLSearchParams({
        kind,
        paper,
        ...(documentId === undefined ? {} : { document: documentId }),
        ...(prints ? { print: '1' } : {}),
    });
}

export const PRINT_ADDRESSES = {
    board: `${PRINTING}/board`,
    cancel: (id: string) => `${PRINTING}/jobs/${id}/cancel` as const,
    invoice: (orderId: string) => `${ORDERS}/${orderId}/invoice` as const,
    jobs: `${PRINTING}/jobs`,
    receipt: (orderId: string, question: ReceiptQuestion) =>
        `${ORDERS}/${orderId}/receipt?${fileQuery(question)}` as const,
    release: (id: string) => `${PRINTING}/jobs/${id}/release` as const,
    retry: (id: string) => `${PRINTING}/jobs/${id}/retry` as const,
    revoke: (id: string) => `${PRINTING}/stations/${id}/revoke` as const,
    settings: '/admin/shop/settings/printing',
    stations: `${PRINTING}/stations`,
    test: (question: Omit<ReceiptQuestion, 'documentId'>) =>
        `${PRINTING}/test?${fileQuery(question)}` as const,
} as const;

export const PRINT_KEYS = { board: ['shop', 'printing', 'board'] } as const;

export const PairedStation = z.object({
    station: z.object({ id: z.string(), name: z.string() }),
    key: z.string().length(64),
});
export type PairedStation = z.infer<typeof PairedStation>;

const MadeJob = z.object({ id: z.string() });
const MadeInvoice = z.object({ id: z.string(), number: z.string() });

export interface PrintProblem {
    readonly key: string;
    readonly values: Readonly<Record<string, string>>;
}

export type PrintAnswer<Content> =
    | { readonly answer: Content; readonly isDone: true }
    | {
          readonly isAnswered: boolean;
          readonly isDone: false;
          readonly problem: PrintProblem;
      };

function hasReason(
    state: string | null,
): state is keyof typeof printing.reasons {
    return state !== null && Object.hasOwn(printing.reasons, state);
}

function hasText(code: string): code is keyof typeof printing.problems {
    return Object.hasOwn(printing.problems, code);
}

export function explainPrintProblem(
    problem: ShopProblem | null,
): PrintProblem {
    if (problem === null) {
        return { key: 'problems.general', values: {} };
    }
    if (problem.code === ProblemCode.AlreadyDone && problem.values.person) {
        return {
            key: 'problems.already_done_by',
            values: { person: problem.values.person },
        };
    }
    if (
        problem.code === ProblemCode.NotPossibleNow &&
        hasReason(problem.values.state)
    ) {
        return { key: `reasons.${problem.values.state}`, values: {} };
    }
    return {
        key: hasText(problem.code)
            ? `problems.${problem.code}`
            : 'problems.general',
        values: {},
    };
}

export async function askPrinting<Content>(
    address: `/admin/shop/${string}`,
    content: z.ZodType<Content>,
    body?: Readonly<Record<string, unknown>>,
): Promise<PrintAnswer<Content>> {
    const asked = await askShop(address, { body }).catch(() => null);
    if (asked === null) {
        return {
            isAnswered: false,
            isDone: false,
            problem: { key: 'problems.no_answer', values: {} },
        };
    }
    if (!asked.isDone) {
        return {
            isAnswered: asked.problem !== null,
            isDone: false,
            problem: explainPrintProblem(asked.problem),
        };
    }
    const answer = content.safeParse(asked.answer);
    return answer.success
        ? { answer: answer.data, isDone: true }
        : {
              isAnswered: false,
              isDone: false,
              problem: { key: 'problems.invalid_answer', values: {} },
          };
}

const UNAUTHORIZED = 401;

export class BoardFault extends Error {
    readonly isSessionOver: boolean;

    constructor(status: number) {
        super(`The print queue answered ${status}.`);
        this.name = 'BoardFault';
        this.isSessionOver = status === UNAUTHORIZED;
    }
}

export async function readPrintBoard(isRefresh: boolean): Promise<PrintBoard> {
    const response = await fetch(PRINT_ADDRESSES.board, {
        credentials: 'include',
        headers: isRefresh ? { 'x-own-refresh': '1' } : {},
    });
    if (!response.ok) {
        throw new BoardFault(response.status);
    }
    return PrintBoard.parse(await response.json());
}

const waiting = new Map<string, string>();

export async function printAgain(
    orderId: string,
): Promise<PrintAnswer<z.infer<typeof MadeJob>>> {
    const requestId = waiting.get(orderId) ?? crypto.randomUUID();
    waiting.set(orderId, requestId);
    const asked = await askPrinting(PRINT_ADDRESSES.jobs, MadeJob, {
        orderId,
        requestId,
    });
    if (!asked.isDone && asked.isAnswered) {
        waiting.delete(orderId);
    }
    return asked;
}

export function forgetShownRequests({
    jobs,
}: Pick<PrintBoard, 'jobs'>): void {
    for (const { orderId, requestId } of jobs) {
        if (waiting.get(orderId) === requestId) {
            waiting.delete(orderId);
        }
    }
}

export function makeInvoice(
    orderId: string,
    buyer: Buyer,
): Promise<PrintAnswer<z.infer<typeof MadeInvoice>>> {
    return askPrinting(PRINT_ADDRESSES.invoice(orderId), MadeInvoice, {
        buyer,
    });
}
