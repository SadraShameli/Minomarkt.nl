import { describe, expect, it } from 'vitest';

import { keptMetadata } from '../../../src/workflows/catalogue/keep-category.ts';
import { fieldsOfCategory } from '../../../src/workflows/catalogue/read/read-category.ts';
import { CategoryInput } from '../../../src/workflows/catalogue/schemas.ts';

const NAMED = { home_name: 'Pizza', home_name_of: 'Verzonnen pizza’s' };

describe('the fields of a category', () => {
    it('are empty when nothing was filled in', () => {
        expect(fieldsOfCategory(null, 'Soepen')).toEqual({
            hidden_places: [],
            home_name: null,
            home_position: null,
            kind: null,
            photo: null,
            search_description: null,
            search_title: null,
        });
    });

    it('have no short name of an earlier name', () => {
        const shortName = (name: string) =>
            fieldsOfCategory(NAMED, name).home_name;
        expect(shortName('Verzonnen pizza’s')).toBe('Pizza');
        expect(shortName('Nieuwe pizza’s')).toBeNull();
    });

    it('refuse a place on the home page below 1', () => {
        const fields = fieldsOfCategory(null, 'Soepen');
        const isRight = (home_position: number | null) =>
            CategoryInput.safeParse({ ...fields, home_position }).success;
        expect([null, 1, 0, -1].map(isRight)).toEqual([
            true,
            true,
            false,
            false,
        ]);
    });
});

describe('the upkeep of a category', () => {
    it('empties the short name after a new name, and nothing else', () => {
        expect(
            keptMetadata({
                metadata: { ...NAMED, kind: 'pizza' },
                name: 'Nieuwe pizza’s',
            }),
        ).toEqual({ kind: 'pizza' });
    });

    it('remembers for which name a moved short name was made', () => {
        expect(
            keptMetadata({
                metadata: { home_name: 'Pizza' },
                name: 'Verzonnen pizza’s',
            }),
        ).toEqual(NAMED);
    });
});
