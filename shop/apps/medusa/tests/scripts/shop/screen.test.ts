import type { MedusaContainer } from '@medusajs/framework/types';
import { ScreenCode } from '@minomarkt/emails/chat/buttons';
import { Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import screen from '../../../src/scripts/shop/screen.ts';
import { WITHOUT_WORD } from '../../../src/scripts/shop-runner/define-command.ts';
import { requireLowestRole } from '../../../src/telegram/access.ts';
import { joinParts, readParts } from '../../../src/telegram/commands/index.ts';
import { openForm } from '../../../src/telegram/forms/base.ts';
import { FieldKind } from '../../../src/telegram/forms/values.ts';
import { wordsOf } from '../../../src/telegram/order-list.ts';
import type { Screen } from '../../../src/telegram/screen.ts';

vi.mock('@sentry/bun', () => ({ captureException: vi.fn() }));
vi.mock('../../../src/telegram/access.ts', () => ({
    AskedKind: { Command: 'command', Tap: 'tap', Text: 'text' },
    requireLowestRole: vi.fn(),
}));
vi.mock('../../../src/telegram/commands/index.ts', async (load) => ({
    ...(await load<
        typeof import('../../../src/telegram/commands/index.ts')
    >()),
    readParts: vi.fn(),
}));

const connect = vi.fn();
const form = {
    fields: [
        {
            example: 'Bijvoorbeeld ZOMER10.',
            key: 'code',
            kind: FieldKind.Text,
            label: 'Welke code?',
        },
    ],
    finish: vi.fn(),
    name: 'coupon',
    title: 'Nieuwe code',
};
const context = {
    page: 1,
    person: {
        email: 'staff@example.test',
        id: 'staff_1',
        name: 'Eva',
        role: Role.Staff,
        secondStepDone: true,
        telegramNumbers: [],
        userId: null,
    },
    scope: {} as MedusaContainer,
};
const work = screen.works[WITHOUT_WORD];

function shown(title: string, page = 1): Screen {
    return {
        isPrivate: true,
        isProtected: false,
        pages: { code: ScreenCode.Search, page, subject: '~abc', total: 3 },
        sections: [],
        title,
    };
}

async function read(words: string[], page = 1): Promise<string> {
    const answer = await work?.run({ ...context, page }, { words });
    return answer && 'lines' in answer ? answer.lines.join('\n') : '';
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(requireLowestRole).mockResolvedValue();
    vi.mocked(readParts).mockResolvedValue(
        joinParts([
            {
                command: {
                    name: 'zoek',
                    open: async (asked) => shown(`“${wordsOf(asked)}”`),
                },
                screens: [
                    {
                        code: ScreenCode.Search,
                        open: async (_, { page, subject }) =>
                            shown(`${subject} ${page}`, page),
                        role: Role.Staff,
                    },
                ],
            },
            {
                command: {
                    name: 'coupon',
                    open: (asked) => openForm(asked, form),
                },
                forms: [form],
            },
            {
                command: {
                    name: 'webhook',
                    open: connect,
                    preview: async () => shown('Nog niets gedaan'),
                },
            },
            {
                command: {
                    name: 'menu',
                    open: async (asked) => {
                        await asked.api.getMe();
                        return null;
                    },
                },
            },
        ]),
    );
});

describe('the command screen', () => {
    it('needs a person, as every personal screen', () => {
        expect(work?.action).toBe(StaffAction.PersonView);
    });

    it('shows the screen of a command with its words', async () => {
        expect(await read(['/zoek', 'anna', 'v'])).toContain('“anna v”');
        expect(requireLowestRole).toHaveBeenCalledWith(
            { person: context.person, scope: context.scope },
            Role.Staff,
            'zoek',
        );
    });

    it('goes to another page of the same screen', async () => {
        expect(await read(['zoek', 'anna'], 2)).toContain('~abc 2');
    });

    it('shows the first question of a form', async () => {
        expect(await read(['coupon', 'nieuw'])).toContain('Welke code?');
    });

    it('changes nothing with a command that works at once', async () => {
        expect(await read(['webhook'])).toContain('Nog niets gedaan');
        expect(connect).not.toHaveBeenCalled();
    });

    it('sends nothing to Telegram', async () => {
        await expect(read(['menu'])).rejects.toThrow('sends nothing');
    });

    it('refuses when the role is too low', async () => {
        vi.mocked(requireLowestRole).mockRejectedValue(new Error('refused'));
        await expect(read(['zoek'])).rejects.toThrow('refused');
    });

    it.each([[[]], [['bestaat-niet']]])('names the screens', async (words) => {
        await expect(read(words)).rejects.toThrow('menu, vandaag');
    });
});
