import { describe, expect, it } from 'vitest';

import { trimPaper } from '../src/trim-paper.ts';

function trimmed(text: string, widthMm: number, heightMm: number): string {
    const pdf = new TextEncoder().encode(text);
    return new TextDecoder().decode(trimPaper(pdf, { heightMm, widthMm }));
}

describe('trimPaper', () => {
    it.each([
        ['841.91998 595.91998', 297, 210, '[0 1.2 841.4 595.9]'],
        ['595.91998 841.91998', 210, 297, '[0 .5 594.7 841.9]'],
        ['420 595.91998', 148, 210, '[0 1.2 419.2 595.9]'],
    ])('cuts %s to what Chrome paints', (size, width, height, paper) => {
        const page = `<</MediaBox [0 0 ${size}]\n/Parent 2 0 R>>`;
        const result = trimmed(`${page}${page}`, width, height);
        expect(result.match(/\/MediaBox \[[^\]]*\]/g)).toEqual([
            `/MediaBox ${paper}`,
            `/MediaBox ${paper}`,
        ]);
        expect(result).toHaveLength(page.length * 2);
    });

    it('leaves a size without room as it is', () => {
        const page = '/MediaBox [0 0 420 596]';
        expect(trimmed(page, 148, 210)).toBe(page);
    });
});
