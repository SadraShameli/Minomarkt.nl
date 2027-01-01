import { describe, expect, it } from 'vitest';

import { sizesFor } from '~/components/photo/sizes';

const SIZES = '(max-width: 50em) clamp(83px, 24.1vw, 114px), min(20vw, 243px)';
const DENSE = '(min-resolution: 2.25dppx)';
const SAVING = [
    `${DENSE} and (max-width: 50em) calc(0.7 * (clamp(83px, 24.1vw, 114px)))`,
    `${DENSE} calc(0.7 * (min(20vw, 243px)))`,
].join(', ');

describe('sizesFor', () => {
    it('asks less than every point of a dense screen, and all of another', () => {
        expect(sizesFor({ sizes: SIZES })).toBe(`${SAVING}, ${SIZES}`);
    });

    it('asks a larger copy when the box cuts off the sides', () => {
        expect(sizesFor({ boxShape: 1, photoShape: 1.5, sizes: '50vw' })).toBe(
            `${DENSE} calc(1.05 * (50vw)), calc(1.5 * (50vw))`,
        );
    });

    it('splits a width with functions in functions in the right place', () => {
        expect(sizesFor({ sizes: 'max(1px, min(2px, 3px))' })).toBe(
            `${DENSE} calc(0.7 * (max(1px, min(2px, 3px)))), max(1px, min(2px, 3px))`,
        );
    });

    it.each([
        ['the same shape', 1.01],
        ['a photo that is higher than the box', 0.6],
        ['a photo without known size', undefined],
    ])('asks nothing larger for %s', (_, photoShape) => {
        expect(sizesFor({ boxShape: 1, photoShape, sizes: SIZES })).toBe(
            `${SAVING}, ${SIZES}`,
        );
    });
});
