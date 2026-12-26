import type { MedusaContainer } from '@medusajs/framework/types';
import { ActionCode } from '@minomarkt/emails/chat/buttons';
import { Notice } from '@minomarkt/emails/chat/texts';
import { ProblemCode } from '@minomarkt/shared/problems';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { readProblem, throwProblem } from '../../src/lib/problem.ts';
import {
    askConfirmation,
    cancelConfirmation,
    readQuestion,
    useConfirmation,
} from '../../src/modules/staff/access/confirm.ts';
import {
    askFirst,
    cancelWork,
    confirmWork,
} from '../../src/telegram/confirm.ts';
import type { ShopContext } from '../../src/telegram/context.ts';
import { answerShort } from '../../src/telegram/deliver.ts';
import { toText } from '../../src/telegram/screen-text.ts';
import type { Screen } from '../../src/telegram/screen.ts';

vi.mock('../../src/modules/staff/access/confirm.ts', () => ({
    askConfirmation: vi.fn(),
    cancelConfirmation: vi.fn(),
    readQuestion: vi.fn(),
    useConfirmation: vi.fn(),
}));

vi.mock('../../src/telegram/deliver.ts', () => ({ answerShort: vi.fn() }));

const SECRET = 'abcdefghijklmnopqrst_-';
const person = { id: 'staff_1' };
const scope = {} as MedusaContainer;
const context = { shop: { person, scope } } as ShopContext;
const QUESTION = {
    action: StaffAction.PointsCorrect,
    isAnswered: false,
    person: person.id,
    subject: 'cus_1',
};
const done: Screen = {
    isPrivate: true,
    isProtected: false,
    sections: [],
    title: 'Klaar',
};
const carryOut = vi.fn(async () => done);
const handler = {
    afterConfirming: { action: StaffAction.PointsCorrect, carryOut },
    code: ActionCode.PointsCorrect,
    start: async () => null,
};

function shown(screen: Screen | null): string {
    return screen === null ? '' : toText(screen);
}

function refuseWith(
    code: 'confirmation_expired' | 'confirmation_used' | 'not_allowed',
) {
    return async (): Promise<never> => throwProblem(code, {});
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(readQuestion).mockResolvedValue(QUESTION);
});

describe('a question', () => {
    it('shows what happens, until when, and two buttons', async () => {
        vi.mocked(askConfirmation).mockImplementation(async () =>
            throwProblem(ProblemCode.NeedsConfirmation, {
                code: SECRET,
                expiresAt: '2027-01-09T16:35:00.000Z',
                lines: ['50 punten erbij'],
                orders: null,
            }),
        );
        const screen = await askFirst(context, {
            action: StaffAction.PointsCorrect,
            code: ActionCode.PointsCorrect,
            content: { points: 50 },
            lines: ['50 punten erbij'],
            look: { yes: 'Ja, boek 50 punten' },
            subject: 'cus_1',
        });
        expect(toText(screen)).toBe(
            [
                '⚠️ Wil je deze actie uitvoeren?',
                '',
                '50 punten erbij',
                '',
                'Deze bevestiging verloopt om 17:35.',
                '',
                '[Annuleren] [Ja, boek 50 punten]',
            ].join('\n'),
        );
        expect(screen.rows?.[0]).toMatchObject([
            { data: `2:x:la:${SECRET}:` },
            { data: `2:c:la:${SECRET}:`, style: 'success' },
        ]);
        expect(screen.isProtected).toBe(true);
    });
});

describe('pressing yes', () => {
    it('does the work with what was asked', async () => {
        vi.mocked(useConfirmation).mockResolvedValue({ points: 50 });
        expect(await confirmWork(context, handler, SECRET)).toBe(done);
        expect(useConfirmation).toHaveBeenCalledWith(scope, person, SECRET, {
            action: StaffAction.PointsCorrect,
            channel: 'telegram',
        });
        expect(carryOut).toHaveBeenCalledWith(context, { points: 50 });
    });

    it('changes nothing after five minutes', async () => {
        vi.mocked(useConfirmation).mockImplementation(
            refuseWith(ProblemCode.ConfirmationExpired),
        );
        const screen = await confirmWork(context, handler, SECRET);
        expect(shown(screen)).toContain('Deze bevestiging is verlopen.');
        expect(carryOut).not.toHaveBeenCalled();
    });

    it('is refused for another person or a lower role', async () => {
        vi.mocked(useConfirmation).mockImplementation(
            refuseWith(ProblemCode.NotAllowed),
        );
        const error = await confirmWork(context, handler, SECRET).catch(
            (reason: unknown) => reason,
        );
        expect(readProblem(error)?.code).toBe('not_allowed');
        expect(carryOut).not.toHaveBeenCalled();
    });

    it('replaces the question when the work is refused', async () => {
        vi.mocked(useConfirmation).mockResolvedValue({});
        carryOut.mockImplementationOnce(async () =>
            throwProblem(ProblemCode.Busy, {}),
        );
        const screen = await confirmWork(context, handler, SECRET);
        expect(shown(screen)).toContain('Iemand anders is hier net mee bezig');
    });
});

describe('work that takes its own confirmation', () => {
    const confirm = vi.fn(async () => done);
    const own = {
        afterConfirming: { confirm },
        code: ActionCode.PointsCorrect,
        start: async () => null,
    };

    it('gets the secret and what the question was about', async () => {
        expect(await confirmWork(context, own, SECRET)).toBe(done);
        expect(confirm).toHaveBeenCalledWith(context, SECRET, 'cus_1');
        expect(useConfirmation).not.toHaveBeenCalled();
    });

    it('says that a question expired', async () => {
        confirm.mockImplementationOnce(
            refuseWith(ProblemCode.ConfirmationExpired),
        );
        expect(shown(await confirmWork(context, own, SECRET))).toContain(
            'Deze bevestiging is verlopen.',
        );
    });
});

describe('pressing no', () => {
    it('says that nothing happened', async () => {
        expect(shown(await cancelWork(context, SECRET))).toContain(
            Notice.Cancelled,
        );
        expect(cancelConfirmation).toHaveBeenCalledWith(
            scope,
            person,
            SECRET,
            'telegram',
        );
    });
});

describe('pressing twice', () => {
    const USED = 'Deze bevestiging is al gebruikt.';
    const confirm = vi.fn(async () => done);
    const handlers = [
        ['work of the bot', handler],
        [
            'work that takes its own confirmation',
            {
                afterConfirming: { confirm },
                code: ActionCode.OrderCancel,
                start: async () => null,
            },
        ],
    ] as const;

    it.each(handlers)(
        'keeps the first answer in view: %s',
        async (_name, own) => {
            vi.mocked(readQuestion).mockResolvedValue({
                ...QUESTION,
                isAnswered: true,
            });
            vi.mocked(useConfirmation).mockImplementation(
                refuseWith(ProblemCode.ConfirmationUsed),
            );
            expect(await confirmWork(context, own, SECRET)).toBeNull();
            expect(answerShort).toHaveBeenCalledExactlyOnceWith(
                context,
                expect.stringContaining(USED),
            );
            expect(confirm).not.toHaveBeenCalled();
            expect(carryOut).not.toHaveBeenCalled();
        },
    );

    it('keeps it also after "no"', async () => {
        vi.mocked(cancelConfirmation).mockImplementation(
            refuseWith(ProblemCode.ConfirmationUsed),
        );
        expect(await cancelWork(context, SECRET)).toBeNull();
        expect(answerShort).toHaveBeenCalledOnce();
    });

    it('says nothing about it to somebody else', async () => {
        vi.mocked(readQuestion).mockResolvedValue({
            ...QUESTION,
            isAnswered: true,
            person: 'staff_2',
        });
        vi.mocked(useConfirmation).mockImplementation(
            refuseWith(ProblemCode.NotAllowed),
        );
        const error = await confirmWork(context, handler, SECRET).catch(
            (reason: unknown) => reason,
        );
        expect(readProblem(error)?.code).toBe('not_allowed');
        expect(answerShort).not.toHaveBeenCalled();
    });
});
