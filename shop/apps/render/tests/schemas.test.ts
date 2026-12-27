import { describe, expect, it } from 'vitest';

import {
    ERROR_STATUS,
    readImageRequest,
    readPdfRequest,
    RENDER_LIMITS,
    RenderError,
    requireAnswerSize,
    requireImageSide,
    requirePaperHeight,
} from '../src/schemas.ts';

const siteUrl = new URL('http://site.example.test:3000');
const paper = { widthMm: 210, heightMm: 297 };
const size = { widthPx: 1920, heightPx: 1080 };

function problem(code: RenderError): unknown {
    return expect.objectContaining({ code });
}

describe('readPdfRequest', () => {
    it('takes HTML with a paper size', () => {
        expect(readPdfRequest({ html: '<p>Bon</p>', paper }, siteUrl)).toEqual({
            source: { kind: 'html', html: '<p>Bon</p>' },
            paper,
        });
    });

    it('takes a roll of paper without a height', () => {
        const request = readPdfRequest(
            { html: '<p>Bon</p>', paper: { widthMm: 80 } },
            siteUrl,
        );
        expect(request.paper).toEqual({ widthMm: 80 });
    });

    it('takes a path of the site with its search part', () => {
        const path = '/internal/menu-designs/creme?screens=grill&theme=dark';
        expect(readPdfRequest({ path, paper }, siteUrl).source).toEqual({
            kind: 'path',
            address: new URL(path, siteUrl),
        });
    });

    it.each([
        'https://other.example.test/',
        'http://site.example.test:3000/menu/',
        '//other.example.test/',
        String.raw`/\other.example.test/`,
        String.raw`\\other.example.test/`,
        'file:///etc/hosts',
        'data:text/html,hello',
        'menu/',
    ])('refuses the address %s', (path) => {
        expect(() => readPdfRequest({ path, paper }, siteUrl)).toThrow(
            problem(RenderError.AddressRefused),
        );
    });

    it.each([
        ['nothing', null],
        ['no source', { paper }],
        ['two sources', { html: 'x', path: '/x', paper }],
        ['no paper', { html: 'x' }],
        ['paper without a width', { html: 'x', paper: { heightMm: 297 } }],
        ['paper of zero', { html: 'x', paper: { widthMm: 0 } }],
        ['an unknown field', { html: 'x', paper, scale: 2 }],
    ])('refuses a request with %s', (_, body) => {
        expect(() => readPdfRequest(body, siteUrl)).toThrow(
            problem(RenderError.InvalidRequest),
        );
    });

    it('counts the bytes of the HTML, not its letters', () => {
        const fits = 'é'.repeat(RENDER_LIMITS.htmlBytes / 2);
        expect(readPdfRequest({ html: fits, paper }, siteUrl).source).toEqual({
            kind: 'html',
            html: fits,
        });
        expect(() =>
            readPdfRequest({ html: `${fits}é`, paper }, siteUrl),
        ).toThrow(problem(RenderError.HtmlTooLarge));
    });
});

describe('readImageRequest', () => {
    it('has a scale of 1 when none is given', () => {
        const request = readImageRequest({ path: '/x', size }, siteUrl);
        expect(request.scale).toBe(1);
        expect(request.size).toEqual(size);
    });

    it('takes the scale of a print design', () => {
        const request = readImageRequest(
            {
                path: '/x',
                size: { widthPx: 1123, heightPx: 794 },
                scale: 300 / 96,
            },
            siteUrl,
        );
        expect(request.scale).toBe(3.125);
    });

    it('takes a long image without a height', () => {
        const request = readImageRequest(
            { html: 'x', size: { widthPx: 794 } },
            siteUrl,
        );
        expect(request.size).toEqual({ widthPx: 794 });
    });

    it.each([
        { widthPx: 7000, heightPx: 100 },
        { widthPx: 100, heightPx: 7000 },
    ])('refuses an image that its scale makes too large: %j', (large) => {
        expect(() =>
            readImageRequest({ path: '/x', size: large, scale: 2 }, siteUrl),
        ).toThrow(problem(RenderError.TooLarge));
    });

    it.each([0, -1, 5])('refuses the scale %d', (scale) => {
        expect(() =>
            readImageRequest({ path: '/x', size, scale }, siteUrl),
        ).toThrow(problem(RenderError.InvalidRequest));
    });
});

describe('limits', () => {
    it('allows an image of exactly the largest side', () => {
        expect(() => requireImageSide(12_000)).not.toThrow();
        expect(() => requireImageSide(12_001)).toThrow(
            problem(RenderError.TooLarge),
        );
    });

    it('allows paper of exactly the largest height', () => {
        expect(() => requirePaperHeight(5000)).not.toThrow();
        expect(() => requirePaperHeight(5001)).toThrow(
            problem(RenderError.TooLarge),
        );
    });

    it('allows a file of exactly 40 MB', () => {
        expect(() => requireAnswerSize(40 * 1024 * 1024)).not.toThrow();
        expect(() => requireAnswerSize(40 * 1024 * 1024 + 1)).toThrow(
            problem(RenderError.AnswerTooLarge),
        );
    });

    it('answers every error with a status of an error', () => {
        for (const code of Object.values(RenderError)) {
            expect(ERROR_STATUS[code]).toBeGreaterThanOrEqual(400);
        }
    });
});
