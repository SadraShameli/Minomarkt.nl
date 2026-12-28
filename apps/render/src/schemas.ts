import { z } from 'zod';

export const RENDER_LIMITS = {
    htmlBytes: 10 * 1024 * 1024,
    requestBytes: 32 * 1024 * 1024,
    answerBytes: 40 * 1024 * 1024,
    milliseconds: 20_000,
    atTheSameTime: 1,
    filesPerBrowser: 100,
    imageSide: 12_000,
    paperMillimetres: 5000,
} as const;

export const RenderError = {
    InvalidRequest: 'invalid_request',
    HtmlTooLarge: 'html_too_large',
    AddressRefused: 'address_refused',
    PageNotOpened: 'page_not_opened',
    PageFailed: 'page_failed',
    TooLarge: 'too_large',
    AnswerTooLarge: 'answer_too_large',
    TooSlow: 'too_slow',
    Failed: 'failed',
} as const;

export type RenderError = (typeof RenderError)[keyof typeof RenderError];

export const ERROR_STATUS: Readonly<Record<RenderError, number>> = {
    invalid_request: 400,
    html_too_large: 413,
    address_refused: 400,
    page_not_opened: 502,
    page_failed: 422,
    too_large: 422,
    answer_too_large: 422,
    too_slow: 504,
    failed: 500,
};

export class RenderProblem extends Error {
    readonly code: RenderError;

    constructor(code: RenderError, text: string, options?: ErrorOptions) {
        super(text, options);
        this.name = 'RenderProblem';
        this.code = code;
    }
}

const source = {
    html: z.string().min(1).optional(),
    path: z.string().min(1).optional(),
};

function hasOneSource(request: {
    html?: string | undefined;
    path?: string | undefined;
}): boolean {
    return (request.html === undefined) !== (request.path === undefined);
}

const ONE_SOURCE = 'Give either html or path';

const millimetres = z.number().positive().max(RENDER_LIMITS.paperMillimetres);
const pixels = z.number().int().positive().max(RENDER_LIMITS.imageSide);

const pdfSchema = z
    .strictObject({
        ...source,
        paper: z.strictObject({
            widthMm: millimetres,
            heightMm: millimetres.optional(),
        }),
    })
    .refine(hasOneSource, ONE_SOURCE);

const imageSchema = z
    .strictObject({
        ...source,
        size: z.strictObject({
            widthPx: pixels,
            heightPx: pixels.optional(),
        }),
        scale: z.number().positive().max(4).default(1),
    })
    .refine(hasOneSource, ONE_SOURCE);

export type PageSource =
    { kind: 'html'; html: string } | { kind: 'path'; address: URL };

export interface PdfRequest {
    source: PageSource;
    paper: { widthMm: number; heightMm?: number | undefined };
}

export interface ImageRequest {
    source: PageSource;
    size: { widthPx: number; heightPx?: number | undefined };
    scale: number;
}

export function readPdfRequest(body: unknown, siteUrl: URL): PdfRequest {
    const { html, path, paper } = accept(pdfSchema, body);
    return { source: readSource(html, path, siteUrl), paper };
}

export function readImageRequest(body: unknown, siteUrl: URL): ImageRequest {
    const { html, path, size, scale } = accept(imageSchema, body);
    requireImageSide(size.widthPx * scale);
    requireImageSide((size.heightPx ?? 0) * scale);
    return { source: readSource(html, path, siteUrl), size, scale };
}

export function requireImageSide(outputPixels: number): void {
    if (outputPixels > RENDER_LIMITS.imageSide) {
        throw new RenderProblem(
            RenderError.TooLarge,
            `An image has at most ${RENDER_LIMITS.imageSide} pixels per side`,
        );
    }
}

export function requirePaperHeight(millimetresHigh: number): void {
    if (millimetresHigh > RENDER_LIMITS.paperMillimetres) {
        throw new RenderProblem(
            RenderError.TooLarge,
            `Paper has at most ${RENDER_LIMITS.paperMillimetres} millimetres`,
        );
    }
}

export function requireAnswerSize(bytes: number): void {
    if (bytes > RENDER_LIMITS.answerBytes) {
        throw new RenderProblem(
            RenderError.AnswerTooLarge,
            'The file is larger than 40 MB',
        );
    }
}

function accept<T>(schema: z.ZodType<T>, body: unknown): T {
    const result = schema.safeParse(body);
    if (result.success) {
        return result.data;
    }
    throw new RenderProblem(
        RenderError.InvalidRequest,
        z.prettifyError(result.error),
    );
}

function readSource(
    html: string | undefined,
    path: string | undefined,
    siteUrl: URL,
): PageSource {
    if (html !== undefined) {
        requireHtmlSize(html);
        return { kind: 'html', html };
    }
    return { kind: 'path', address: resolvePath(path ?? '', siteUrl) };
}

function requireHtmlSize(html: string): void {
    if (new TextEncoder().encode(html).byteLength > RENDER_LIMITS.htmlBytes) {
        throw new RenderProblem(
            RenderError.HtmlTooLarge,
            'The HTML is larger than 10 MB',
        );
    }
}

function resolvePath(path: string, siteUrl: URL): URL {
    const address = path.startsWith('/') ? URL.parse(path, siteUrl) : null;
    if (address?.origin !== siteUrl.origin) {
        throw new RenderProblem(
            RenderError.AddressRefused,
            'Only a path of the site itself can be opened',
        );
    }
    return address;
}
