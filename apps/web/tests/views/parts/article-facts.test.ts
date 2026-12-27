import { describe, expect, it } from 'vitest';

import { changedOn, readingTime, shortText } from '~/views/parts/article-facts';

function words(count: number): string {
    return Array.from({ length: count }, (_, place) => `woord${place}`).join(
        ' ',
    );
}

describe('the reading time', () => {
    it.each([
        [1, '1 min lezen'],
        [200, '1 min lezen'],
        [201, '2 min lezen'],
        [1000, '5 min lezen'],
    ])('of %i words is %s', (count, time) => {
        expect(readingTime(count)).toBe(time);
    });

    it('is never less than a minute', () => {
        expect(readingTime(0)).toBe('1 min lezen');
    });
});

describe('the short text on a card', () => {
    it('ends after 24 words when it was cut from the article', () => {
        expect(shortText(`${words(30)}…`)).toBe(`${words(24)}…`);
    });

    it('keeps what the owner wrote', () => {
        expect(shortText(words(30))).toBe(words(30));
        expect(shortText('')).toBe('');
    });
});

describe('the day of a change', () => {
    const date = '2027-01-09T09:00:00.000Z';

    it('counts on another day', () => {
        const updatedAt = '2027-01-10T09:00:00.000Z';
        expect(changedOn({ date, updatedAt })).toBe(updatedAt);
    });

    it('does not count on the same day in Alkmaar', () => {
        const updatedAt = '2027-01-09T22:59:00.000Z';
        expect(changedOn({ date, updatedAt })).toBeNull();
        expect(
            changedOn({ date, updatedAt: '2027-01-09T23:01:00.000Z' }),
        ).not.toBeNull();
    });
});
