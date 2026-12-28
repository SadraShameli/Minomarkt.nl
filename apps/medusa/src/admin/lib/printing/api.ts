import { ProblemCode } from '@minomarkt/shared/problems';
import { ShopProblem } from '@minomarkt/shared/shapes/problem';
import type { PaperLayout } from '@minomarkt/shared/values/order';
import * as z from 'zod';

import { pagePerson } from '~/admin/components/access/page-person';
import { printing } from '~/admin/i18n/printing';
import { saveFile } from '~/admin/lib/save-file';
import { PrintBoard } from '~/workflows/printing/read/board-shape';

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
        ...(documentId !== undefined && { document: documentId }),
        ...(prints && { print: '1' }),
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
        `${PRINTING}/test-receipt?${fileQuery(question)}` as const,
} as const;

const BOARD = ['shop', 'printing', 'board'] as const;

export const PRINT_KEYS = {
    board: BOARD,
    order: (orderId: string) => [...BOARD, orderId] as const,
} as const;

export const PairedStation = z.object({
    station: z.object({ id: z.string(), name: z.string() }),
    key: z.string().length(64),
});
export type PairedStation = z.infer<typeof PairedStation>;

export interface PrintProblem {
    readonly key: string;
    readonly values: Readonly<Record<string, string>>;
}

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
    isUnanswered = false,
): PrintProblem {
    if (isUnanswered) {
        return { key: 'problems.no_answer', values: {} };
    }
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

const UNAUTHORIZED = 401;

export class BoardFault extends Error {
    readonly isSessionOver: boolean;

    constructor(status: number) {
        super(`The print queue answered ${status}.`);
        this.name = 'BoardFault';
        this.isSessionOver = status === UNAUTHORIZED;
    }
}

export async function readPrintBoard(
    isRefresh: boolean,
    orderId?: string,
): Promise<PrintBoard> {
    const question = orderId
        ? `?${new URLSearchParams({ order: orderId })}`
        : '';
    const response = await pagePerson.ask(
        `${PRINT_ADDRESSES.board}${question}`,
        { headers: isRefresh ? { 'x-own-refresh': '1' } : {} },
    );
    if (!response.ok) {
        throw new BoardFault(response.status);
    }
    return PrintBoard.parse(await response.json());
}

const waiting = new Map<string, string>();

export function requestIdOf(orderId: string): string {
    const requestId = waiting.get(orderId) ?? crypto.randomUUID();
    waiting.set(orderId, requestId);
    return requestId;
}

export function forgetRequest(orderId: string): void {
    waiting.delete(orderId);
}

export function forgetShownRequests({ jobs }: Pick<PrintBoard, 'jobs'>): void {
    for (const { orderId, requestId } of jobs) {
        if (waiting.get(orderId) === requestId) {
            waiting.delete(orderId);
        }
    }
}

export async function downloadFile(
    address: `/admin/shop/${string}`,
): Promise<PrintProblem | null> {
    const response = await pagePerson.ask(address).catch(() => null);
    if (response?.ok) {
        await saveFile(response, 'bon');
        return null;
    }
    const refusal: unknown = await response?.json().catch(() => null);
    return explainPrintProblem(ShopProblem.safeParse(refusal).data ?? null);
}
