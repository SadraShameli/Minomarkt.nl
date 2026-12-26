import type { MedusaContainer } from '@medusajs/framework/types';
import { ScreenCode } from '@minomarkt/emails/chat/buttons';
import { Notice } from '@minomarkt/emails/chat/texts';
import { Role } from '@minomarkt/shared/values/people';
import { Composer } from 'grammy';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { requireLowestRole } from '../../../src/telegram/access.ts';
import {
    findCommand,
    joinParts,
    nearestCommand,
} from '../../../src/telegram/commands/index.ts';
import hulp, {
    helpScreen,
} from '../../../src/telegram/commands/hulp.ts';
import menu, {
    type MenuFigures,
    menuScreen,
} from '../../../src/telegram/commands/menu.ts';
import { COMMANDS } from '../../../src/telegram/command-list.ts';
import type { ShopContext } from '../../../src/telegram/context.ts';
import {
    answerShort,
    closeMessage,
    deliver,
} from '../../../src/telegram/deliver.ts';
import { workOfParts } from '../../../src/telegram/handlers.ts';
import { toText } from '../../../src/telegram/screen-text.ts';
import type { Screen } from '../../../src/telegram/screen.ts';

vi.mock('@sentry/bun', () => ({ captureException: vi.fn() }));
vi.mock('../../../src/telegram/access.ts', async (importOriginal) => ({
    ...(await importOriginal<
        typeof import('../../../src/telegram/access.ts')
    >()),
    requireLowestRole: vi.fn(),
}));
vi.mock('../../../src/telegram/deliver.ts', () => ({
    answerShort: vi.fn(),
    closeMessage: vi.fn(),
    deliver: vi.fn(),
}));
vi.mock('../../../src/telegram/forms/base.ts', () => ({
    formsMiddleware: () => (_: unknown, next: () => Promise<void>) => next(),
}));

const screen: Screen = {
    isPrivate: true,
    isProtected: false,
    sections: [{ lines: ['Openstaande bestellingen'] }],
    title: '',
};
const open = vi.fn(async (): Promise<Screen> => screen);
const parts = joinParts([
    hulp,
    menu,
    {
        command: { name: 'open', open, screen: ScreenCode.Open },
        screens: [{ code: ScreenCode.Open, open, role: Role.Staff }],
    },
]);

async function answer(asked: ShopContext['shop']['asked']): Promise<string> {
    const context = {
        shop: {
            asked,
            bot: 'kitchen',
            person: { role: Role.Staff },
            scope: {} as MedusaContainer,
        },
    } as ShopContext;
    const work = new Composer<ShopContext>(...workOfParts(parts));
    await work.middleware()(context, async () => {});
    const [, shown] = vi.mocked(deliver).mock.calls.at(-1) ?? [];
    return shown ? toText(shown) : '';
}

const type = (name: string) => answer({ kind: 'command', name, words: '' });
const tap = (data: string) => answer({ data, kind: 'tap' });

beforeEach(() => {
    vi.clearAllMocks();
});

describe('a command', () => {
    it('is found by its name, and /start opens the menu', async () => {
        expect(await type('open')).toBe('Openstaande bestellingen');
        expect(findCommand('start')).toMatchObject({
            about: { name: 'menu' },
            oldName: null,
        });
        expect(requireLowestRole).toHaveBeenCalledWith(
            expect.anything(),
            Role.Staff,
            'open',
        );
    });

    it('is found by its old name, with a hint', async () => {
        expect(await type('pending')).toContain('Gebruik voortaan /open.');
        for (const command of COMMANDS) {
            for (const name of 'oldNames' in command
                ? command.oldNames
                : []) {
                expect(findCommand(name)).toEqual({
                    about: command,
                    oldName: name,
                });
            }
        }
    });

    it('is suggested when at most two letters differ', async () => {
        const text = await type('opne');
        expect(text).toContain('Ik herken de opdracht /opne niet.');
        expect(text).toContain('Bedoel je /open?');
        expect(text).toContain('[/open]');
        expect(await type('xyzxyz')).not.toContain('Bedoel je');
    });

    it('of the owner is never suggested to staff', () => {
        expect(nearestCommand('beheerr', Role.Owner)?.name).toBe('beheer');
        expect(nearestCommand('beheerr', Role.Staff)).toBeNull();
    });

    it('gives one sentence when its screen cannot be read', async () => {
        open.mockRejectedValueOnce(new Error('invented fault'));
        expect(await type('open')).toContain(Notice.ScreenFailed);
    });
});

describe('a button', () => {
    it('opens its screen with subject and page', async () => {
        await tap('2:s:op:now:3');
        expect(open).toHaveBeenCalledWith(
            expect.anything(),
            expect.objectContaining({ page: 3, subject: 'now' }),
        );
    });

    it('closes the message', async () => {
        await tap('2:d:::');
        expect(closeMessage).toHaveBeenCalledOnce();
        expect(deliver).not.toHaveBeenCalled();
    });

    it('that nobody knows changes nothing', async () => {
        await tap('invented');
        expect(answerShort).toHaveBeenCalledWith(
            expect.anything(),
            Notice.ButtonUnknown,
        );
    });
});

describe('two parts', () => {
    it('never answer to the same code', () => {
        expect(() => joinParts([hulp, hulp])).toThrow('the same code');
    });
});

describe('help and menu', () => {
    it('show staff only what they may use', () => {
        const staff = toText(helpScreen(Role.Staff));
        const owner = toText(helpScreen(Role.Owner));
        expect(staff).not.toContain('/beheer');
        for (const { usage } of COMMANDS) {
            expect(owner).toContain(usage);
        }
        const now = new Date('2027-01-09T16:00:00.000Z');
        const figures: MenuFigures = {
            board: {
                day: {
                    averageCents: 0,
                    count: 3,
                    day: '2027-01-09',
                    perState: { ready: 1, received: 2 },
                    times: [],
                    totalCents: 0,
                },
                open: {
                    count: 4,
                    groups: [{ group: 'late', orders: [{} as never] }],
                    totalCents: 0,
                },
            },
            off: 2,
            today: { closed: false, closes: '21:00', opens: '12:00' },
        };
        const menuFor = (role: Role, today = figures.today) =>
            toText(menuScreen(role, now, { ...figures, today }));
        expect(menuFor(Role.Staff)).not.toContain('Beheer');
        expect(menuFor(Role.Owner)).toContain('Beheer]');
        for (const part of [
            'Mino-teammenu · 9 jan 2027 17:00',
            'Afhaaltijden vandaag: 12:00–21:00',
            '1 bestelling is over de afhaaltijd heen',
            '2 nieuw',
            '0 in bereiding',
            'Openstaand (4)',
            '2 producten of opties staan uit op de website',
            'Voorraad (2 uit)',
        ]) {
            expect(menuFor(Role.Staff)).toContain(part);
        }
        expect(
            menuFor(Role.Staff, { closed: true, closes: null, opens: null }),
        ).toContain('Vandaag is afhalen gesloten.');
    });
});
