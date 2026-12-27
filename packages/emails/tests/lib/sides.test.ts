import { Edge, paddingAt, sideOf } from '@minomarkt/emails/lib/sides';
import { describe, expect, it } from 'vitest';

describe('the sides of a mail', () => {
    it.each([
        ['nl', 'left', 'right'],
        ['ar', 'right', 'left'],
        ['fa', 'right', 'left'],
    ] as const)('%s starts at the %s', (locale, start, end) => {
        expect(sideOf(Edge.Start, locale)).toBe(start);
        expect(sideOf(Edge.End, locale)).toBe(end);
    });

    it('puts the room between two columns on their side', () => {
        expect(paddingAt(Edge.End, '3', 'nl')).toBe('pr-3');
        expect(paddingAt(Edge.End, '3', 'ar')).toBe('pl-3');
        expect(paddingAt(Edge.Start, '2', 'ar')).toBe('pr-2');
    });
});
