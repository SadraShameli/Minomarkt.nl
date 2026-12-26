import { describe, expect, it } from 'vitest';

import {
    type ChoiceFacts,
    ChoicePhase,
    planChoiceRepair,
} from '../../../src/workflows/catalogue/check-choice-stock.ts';
import type { ChoiceHold } from '../../../src/workflows/stock/choice-stock.ts';

const SAUCE = 'ordli_1:choice_sauce';
const LINE = {
    choiceIds: ['choice_sauce', 'choice_bread'],
    dishId: 'prod_1',
    lineId: 'ordli_1',
    pieces: 2,
};

function hold(changes: Partial<ChoiceHold> = {}): ChoiceHold {
    return {
        externalId: SAUCE,
        givenBack: [],
        held: 0,
        itemId: 'iitem_1',
        locationId: 'sloc_1',
        used: 0,
        ...changes,
    };
}

function plan(phase: ChoicePhase, facts: Partial<ChoiceFacts>) {
    return planChoiceRepair({
        countedIds: new Set([SAUCE]),
        holds: [],
        lines: [LINE],
        phase,
        ...facts,
    });
}

describe('the stock of choices of an order', () => {
    it.each([
        [ChoicePhase.Held, hold({ held: 2 })],
        [ChoicePhase.Used, hold({ used: 2 })],
        [
            ChoicePhase.Used,
            hold({ givenBack: [{ key: 'refund', pieces: 1 }], used: 1 }),
        ],
        [
            ChoicePhase.Free,
            hold({ givenBack: [{ key: 'refund', pieces: 1 }] }),
        ],
    ])('is right when it is %s', (phase, right) => {
        expect(plan(phase, { holds: [right] }).wrongIds).toEqual([]);
    });

    it.each([
        ['too much is held', ChoicePhase.Held, [hold({ held: 3 })], false],
        ['it is used too early', ChoicePhase.Held, [hold({ used: 2 })], true],
        ['it is still held', ChoicePhase.Used, [hold({ held: 2 })], false],
        ['it was not freed', ChoicePhase.Free, [hold({ held: 2 })], true],
        [
            'it is held twice',
            ChoicePhase.Held,
            [hold({ held: 2 }), hold({ held: 2 })],
            true,
        ],
    ])('is wrong when %s', (_, phase, holds, frees) => {
        expect(plan(phase, { holds })).toMatchObject({
            frees,
            wrongIds: [SAUCE],
        });
    });

    it('misses only what has a number and is still to be made', () => {
        expect(plan(ChoicePhase.Held, {}).wrongIds).toEqual([SAUCE]);
        expect(
            plan(ChoicePhase.Held, { countedIds: new Set() }).wrongIds,
        ).toEqual([]);
        expect(plan(ChoicePhase.Used, {}).wrongIds).toEqual([]);
        expect(plan(ChoicePhase.Free, {}).wrongIds).toEqual([]);
    });

    it('never takes stock for a number that came after "ready"', () => {
        const { lines } = plan(ChoicePhase.Used, {
            countedIds: new Set([SAUCE, 'ordli_1:choice_bread']),
            holds: [hold({ held: 2 })],
        });
        expect(lines).toEqual([{ ...LINE, choiceIds: ['choice_sauce'] }]);
    });
});
