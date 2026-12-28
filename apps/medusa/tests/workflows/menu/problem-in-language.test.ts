import { Modules } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { Locale } from '@minomarkt/shared/values/locale';
import {
    TotalChangeKind,
    TotalChangeSubject,
} from '@minomarkt/shared/values/order';
import { expect, it } from 'vitest';

import { CHOICES_MODULE } from '~/modules/choices/index';
import { problemInLanguage } from '~/workflows/menu/problem-in-language';

import { translatedScope } from './translated-scope';

const scope = translatedScope(
    Locale.Arabic,
    {
        garlic: { label: 'ثوم' },
        milk: { name: 'الحليب' },
        sauce: { title: 'الصلصة' },
        toast: { title: 'توست' },
    },
    {
        [CHOICES_MODULE]: { listDishChoices: async () => [] },
        [Modules.CART]: {
            listLineItems: async () => [{ id: 'line_1', product_id: 'toast' }],
        },
    },
);

const dish = { id: 'toast', name: 'Toast' };

it.each<[string, ShopProblem, object]>([
    [
        'dish, group and choice',
        {
            code: ProblemCode.ChoiceOff,
            values: {
                choice: { id: 'garlic', name: 'Knoflook' },
                dish,
                group: { id: 'sauce', name: 'Saus' },
            },
        },
        {
            choice: { id: 'garlic', name: 'ثوم' },
            dish: { id: 'toast', name: 'توست' },
            group: { id: 'sauce', name: 'الصلصة' },
        },
    ],
    [
        'allergens',
        {
            code: ProblemCode.HasYourAllergen,
            values: {
                allergens: [{ id: 'milk', name: 'melk' }],
                choice: null,
                dish,
            },
        },
        {
            allergens: [{ id: 'milk', name: 'الحليب' }],
            choice: null,
            dish: { id: 'toast', name: 'توست' },
        },
    ],
    [
        'the lines of another total, with the same amounts',
        {
            code: ProblemCode.TotalChanged,
            values: {
                changes: [
                    {
                        change: TotalChangeKind.Price,
                        id: 'line_1',
                        name: 'Toast',
                        newCents: 900,
                        oldCents: 800,
                        subject: TotalChangeSubject.Line,
                    },
                    {
                        change: TotalChangeKind.Gone,
                        id: 'ZOMER',
                        name: 'ZOMER',
                        newCents: 0,
                        oldCents: 100,
                        subject: TotalChangeSubject.Discount,
                    },
                ],
                newCents: 900,
                oldCents: 700,
            },
        },
        {
            changes: [
                {
                    change: TotalChangeKind.Price,
                    id: 'line_1',
                    name: 'توست',
                    newCents: 900,
                    oldCents: 800,
                    subject: TotalChangeSubject.Line,
                },
                {
                    change: TotalChangeKind.Gone,
                    id: 'ZOMER',
                    name: 'ZOMER',
                    newCents: 0,
                    oldCents: 100,
                    subject: TotalChangeSubject.Discount,
                },
            ],
            newCents: 900,
            oldCents: 700,
        },
    ],
])('names %s in the language', async (_, problem, values) => {
    expect(await problemInLanguage(scope, Locale.Arabic, problem)).toEqual({
        code: problem.code,
        values,
    });
    expect(await problemInLanguage(scope, Locale.Dutch, problem)).toBe(problem);
});
