import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { RequestInput } from '@minomarkt/shared/shapes/requests';
import { FormKind, RequestBox } from '@minomarkt/shared/values/requests';
import { subHours, subYears } from 'date-fns';
import { describe, expect, it, vi } from 'vitest';

import { readProblem } from '../../../src/lib/problem.ts';
import {
    chooseRepeat,
    type EarlierRequest,
    findRepeat,
    senderKeyOf,
} from '../../../src/workflows/requests/repeat.ts';

vi.mock('../../../src/environment.ts', () => ({
    readEnvironment: () => ({
        PERSON_KEY: 'invented-person-key-with-enough-characters',
    }),
}));

const NOW = new Date('2027-01-09T12:00:00Z');
const sent = { page: '/', proof: null, trap: '' };

const ANSWERS = {
    date: '20/01/2027',
    name: 'Invented Guest',
    people: 25,
    phone: '0612345678',
    wishes: '',
};

function catering(changes: Partial<typeof ANSWERS> = {}): RequestInput {
    return {
        ...sent,
        answers: { ...ANSWERS, ...changes },
        form: FormKind.Catering,
    };
}

function newsletter(email = 'gast@example.test'): RequestInput {
    return { ...sent, answers: { email }, form: FormKind.Newsletter };
}

function earlier(changes: Partial<EarlierRequest> = {}): EarlierRequest {
    return {
        answers: ANSWERS,
        box: RequestBox.Active,
        created_at: subHours(NOW, 1),
        id: 'formreq_1',
        ...changes,
    };
}

function choose(
    rows: readonly EarlierRequest[],
    input = catering(),
    box: RequestBox = RequestBox.Active,
) {
    const repeat = chooseRepeat({ box, input, sentAt: NOW }, rows);
    return repeat && { id: repeat.earlier.id, moves: repeat.movesToInbox };
}

const KEPT = { id: 'formreq_1', moves: false };

function problemOf(work: () => unknown) {
    try {
        work();
    } catch (error) {
        return readProblem(error)?.code;
    }
    return undefined;
}

describe('the key of a sender', () => {
    it('is one for a phone number in three ways of writing', () => {
        const keys = ['0612345678', '06 12 34 56 78', '+31612345678'].map(
            (phone) => senderKeyOf(catering({ phone })),
        );
        expect(new Set(keys).size).toBe(1);
        expect(keys[0]).not.toContain('12345678');
    });

    it('is one for an email address, also in capitals', () => {
        expect(senderKeyOf(newsletter(' Gast@EXAMPLE.test '))).toBe(
            senderKeyOf(newsletter()),
        );
    });

    it('refuses a phone number that does not exist', () => {
        expect(problemOf(() => senderKeyOf(catering({ phone: '06' })))).toBe(
            ProblemCode.InvalidPhone,
        );
    });
});

describe('a repeated catering or contact request', () => {
    it.each([
        [23, KEPT],
        [24, KEPT],
        [25, null],
    ])('with the same answers after %i hours', (hours, expected) => {
        expect(
            choose([earlier({ created_at: subHours(NOW, hours) })]),
        ).toEqual(expected);
    });

    it('is not a repeat with other answers', () => {
        expect(choose([earlier()], catering({ people: 30 }))).toBeNull();
        expect(choose([earlier()], catering({ wishes: 'Extra' }))).toBeNull();
    });

    it('looks past the way of writing of the phone number', () => {
        expect(
            choose([earlier()], catering({ phone: '+31612345678' })),
        ).toEqual(KEPT);
    });

    it('looks past the order of the answers, numbers as text and an empty answer', () => {
        const { wishes: _wishes, ...filled } = ANSWERS;
        const answers = Object.fromEntries(
            Object.entries({ ...filled, people: '25' }).toReversed(),
        );
        expect(choose([earlier({ answers })])).toEqual(KEPT);
    });

    it.each([RequestBox.Spam, RequestBox.Trash])(
        'is new when it is valid and the first one is in %s',
        (box) => {
            expect(choose([earlier({ box })])).toBeNull();
        },
    );

    it.each([RequestBox.Spam, RequestBox.Doubtful])(
        'stays the first one when the new one is %s',
        (box) => {
            for (const first of Object.values(RequestBox)) {
                expect(
                    choose([earlier({ box: first })], catering(), box),
                ).toEqual(KEPT);
            }
        },
    );

    it('moves a doubtful first one to the inbox when the new one is valid', () => {
        expect(choose([earlier({ box: RequestBox.Doubtful })])).toEqual({
            id: 'formreq_1',
            moves: true,
        });
    });

    it('takes the one in the inbox, otherwise the newest', () => {
        const old = earlier({
            box: RequestBox.Doubtful,
            created_at: subHours(NOW, 5),
            id: 'formreq_old',
        });
        const inbox = earlier({
            created_at: subHours(NOW, 4),
            id: 'formreq_inbox',
        });
        const newest = earlier({
            box: RequestBox.Doubtful,
            id: 'formreq_newest',
        });
        expect(choose([old, newest, inbox])?.id).toBe('formreq_inbox');
        expect(choose([old, newest])?.id).toBe('formreq_newest');
    });
});

describe('a repeated newsletter signup', () => {
    it('is a repeat after a year', () => {
        const row = earlier({
            answers: { email: 'gast@example.test' },
            created_at: subYears(NOW, 1),
        });
        expect(choose([row], newsletter())).toEqual(KEPT);
        expect(
            choose([{ ...row, box: RequestBox.Trash }], newsletter()),
        ).toBeNull();
    });
});

describe('looking for an earlier request', () => {
    it('asks for this form and sender, inside the transaction', async () => {
        const listFormRequests = vi.fn(async () => [earlier()]);
        const scope = {
            resolve: () => ({ listFormRequests }),
        } as unknown as MedusaContainer;
        const context = { transactionManager: {} };
        const input = catering();
        const repeat = await findRepeat(
            scope,
            { box: RequestBox.Active, input, sentAt: NOW },
            context,
        );
        expect(repeat?.earlier.id).toBe('formreq_1');
        expect(listFormRequests).toHaveBeenCalledWith(
            { form: FormKind.Catering, repeat_key: senderKeyOf(input) },
            {},
            context,
        );
    });
});
