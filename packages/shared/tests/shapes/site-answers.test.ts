import { ProblemCode } from '@minomarkt/shared/problems';
import {
    OwnOrderKind,
    OwnOrdersQuestion,
    PointsQuestion,
} from '@minomarkt/shared/shapes/account';
import { PostcodeQuestion } from '@minomarkt/shared/shapes/addresses';
import { isProblem } from '@minomarkt/shared/shapes/answers';
import { ItemsNowQuestion } from '@minomarkt/shared/shapes/catalogue';
import { SearchQuestion } from '@minomarkt/shared/shapes/search';
import { describe, expect, it } from 'vitest';

describe('isProblem', () => {
    it('tells a refusal from an answer', () => {
        expect(isProblem({ code: ProblemCode.Busy, values: {} })).toBe(true);
        expect(isProblem({ received: true })).toBe(false);
    });
});

describe('questions in an address', () => {
    it('are read from text', () => {
        expect(
            OwnOrdersQuestion.parse({ kind: 'open', page: '2', search: 'kip' }),
        ).toEqual({ kind: OwnOrderKind.Open, page: 2, search: 'kip' });
    });

    it('hold many ids with commas between them', () => {
        expect(ItemsNowQuestion.parse({ ids: 'prod_1,prod_2' })).toEqual({
            ids: ['prod_1', 'prod_2'],
        });
        expect(ItemsNowQuestion.safeParse({ ids: '' }).success).toBe(false);
    });

    it('fill in what is left out', () => {
        expect(OwnOrdersQuestion.parse({})).toEqual({
            kind: null,
            page: 1,
            search: '',
        });
        expect(PointsQuestion.parse({})).toEqual({ kind: null, page: 1 });
        expect(SearchQuestion.parse({ word: 'kip' })).toEqual({
            kind: null,
            word: 'kip',
        });
        expect(
            PostcodeQuestion.parse({ number: '1', postcode: '1234 AB' }),
        ).toEqual({ addition: '', number: '1', postcode: '1234 AB' });
    });

    it.each(['0', '-1', '1.5', 'x'])('refuse the page %s', (page) => {
        expect(PointsQuestion.safeParse({ page }).success).toBe(false);
    });
});
