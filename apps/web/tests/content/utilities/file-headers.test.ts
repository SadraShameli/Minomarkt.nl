import { describe, expect, it } from 'vitest';

import { headersOfFile } from '~/content/utilities/file-headers';

function dispositionOf(type: string): string | null {
    const headers = new Headers({ 'content-type': type });
    return headersOfFile({ headers }).get('content-disposition');
}

describe('a file from the page editor', () => {
    it.each([
        'application/pdf',
        'image/webp',
        'image/svg+xml',
        'audio/mpeg',
        'video/mp4',
        'text/plain; charset=utf-8',
    ])('opens in the browser as %s', (type) => {
        expect(dispositionOf(type)).toBeNull();
    });

    it.each([
        'text/html',
        'application/xml',
        'text/javascript',
        'application/zip',
        'application/vnd.ms-excel',
    ])('is only downloaded as %s', (type) => {
        expect(dispositionOf(type)).toBe('attachment');
    });

    it.each([
        ['image/webp', 'public, max-age=31536000, immutable'],
        ['application/pdf', null],
    ])('is kept for ever only as a photo: %s', (type, kept) => {
        const headers = new Headers({ 'content-type': type });
        expect(headersOfFile({ headers }).get('cache-control')).toBe(kept);
    });
});
