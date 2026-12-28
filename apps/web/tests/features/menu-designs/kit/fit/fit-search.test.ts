import { describe, expect, it } from 'vitest';

import { fitEach } from '~/features/menu-designs/kit/fit/fit-search';

function pretendTarget(largestThatFits: number) {
    const tried: number[] = [];
    return {
        overflows: () => (tried.at(-1) ?? 0) > largestThatFits,
        setScale: (scale: number) => {
            tried.push(scale);
        },
        tried,
    };
}

describe('letters that fit', () => {
    it('keeps the full size when everything fits at once', () => {
        const target = pretendTarget(1);
        fitEach([target]);
        expect(target.tried).toEqual([1]);
    });

    it('finds the largest size that fits in eight steps', () => {
        const target = pretendTarget(0.73);
        fitEach([target]);
        const last = target.tried.at(-1) ?? 0;
        expect(target.tried).toHaveLength(1 + 8 + 1);
        expect(target.tried[1]).toBeCloseTo(0.7);
        expect(last).toBeLessThanOrEqual(0.73);
        expect(0.73 - last).toBeLessThan(0.6 / 2 ** 8);
    });

    it('ends at the smallest size when nothing fits', () => {
        const target = pretendTarget(0.1);
        fitEach([target]);
        expect(target.tried.at(-1)).toBe(0.4);
        expect(target.tried).toHaveLength(1 + 8 + 1);
    });

    it('gives each box its own size', () => {
        const small = pretendTarget(0.5);
        const wide = pretendTarget(1);
        fitEach([small, wide]);
        expect(small.tried.at(-1)).toBeLessThanOrEqual(0.5);
        expect(wide.tried).toEqual([1]);
    });

    it('reads no box before every box has its size', () => {
        const steps: string[] = [];
        const target = (name: string) => ({
            overflows: () => {
                steps.push(`read ${name}`);
                return true;
            },
            setScale: () => {
                steps.push(`write ${name}`);
            },
        });
        fitEach([target('one'), target('two')]);
        expect(steps.slice(0, 8)).toEqual([
            'write one',
            'write two',
            'read one',
            'read two',
            'write one',
            'write two',
            'read one',
            'read two',
        ]);
    });
});
