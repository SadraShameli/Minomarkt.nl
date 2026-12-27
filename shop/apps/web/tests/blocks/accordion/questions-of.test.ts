import { beforeEach, describe, expect, it, vi } from 'vitest';

import { questionsOf } from '~/blocks/accordion/questions-of';

import { blockOf, textOf } from '@minomarkt/web/tests/views/page';

const { readQuestions } = vi.hoisted(() => ({ readQuestions: vi.fn() }));

vi.mock('~/server/content', () => ({ readQuestions }));

const ORDERING = { address: null, id: '10', name: 'Bestellen' };
const PAYING = { address: null, id: '20', name: 'Betalen' };

function question(id: string, group: typeof ORDERING | null, answer = 'Ja.') {
    return { answer: textOf(answer), group, id, question: `Vraag ${id}` };
}

function accordion(values: Readonly<Record<string, unknown>> = {}) {
    return blockOf('accordion', {
        chooseQuestions: false,
        groups: [],
        items: [],
        questions: [],
        useQuestions: true,
        ...values,
    });
}

async function idsOf(values: Readonly<Record<string, unknown>> = {}) {
    return (await questionsOf(accordion(values))).map(({ id }) => id);
}

beforeEach(() => {
    readQuestions.mockResolvedValue([
        question('1', ORDERING),
        question('2', PAYING),
        question('3', null),
    ]);
});

describe('the questions of a block', () => {
    it('takes the questions that are typed in the block', async () => {
        const items = [
            { answer: textOf('Van 12:00.'), id: 'a', question: 'Hoe laat?' },
        ];
        expect(await questionsOf(accordion({ items, useQuestions: false })))
            .toEqual(items);
        expect(readQuestions).not.toHaveBeenCalled();
    });

    it('takes every question of the chosen groups', async () => {
        expect(await idsOf({ groups: [PAYING] })).toEqual(['2']);
        expect(await idsOf({ groups: [PAYING, ORDERING] })).toEqual([
            '1',
            '2',
        ]);
    });

    it('takes every question without a chosen group', async () => {
        expect(await idsOf()).toEqual(['1', '2', '3']);
    });

    it('keeps the order of chosen questions', async () => {
        const chosen = { chooseQuestions: true, groups: [ORDERING] };
        const questions = [{ id: '3' }, { id: '1' }];
        expect(await idsOf({ ...chosen, questions })).toEqual(['3', '1']);
        expect(await idsOf(chosen)).toEqual([]);
    });

    it('leaves out a chosen question that was deleted', async () => {
        const questions = [{ id: '99' }, { id: '2' }];
        expect(await idsOf({ chooseQuestions: true, questions })).toEqual([
            '2',
        ]);
    });

    it('leaves out a question without an answer', async () => {
        readQuestions.mockResolvedValue([
            question('1', null, ''),
            { ...question('2', null), answer: null },
            question('3', null),
        ]);
        expect(await idsOf()).toEqual(['3']);
    });
});
