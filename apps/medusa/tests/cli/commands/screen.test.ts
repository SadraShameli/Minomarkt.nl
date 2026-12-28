import { ScreenCode } from '@minomarkt/emails/chat/buttons';
import {
    BY_COOK,
    registerStaff,
} from '@minomarkt/medusa/tests/cli/register-staff';
import { type CliResult, runCli } from '@minomarkt/medusa/tests/cli/run-cli';
import { Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { requireLowestRole } from '~/telegram/access';
import { joinParts, readParts } from '~/telegram/commands/index';
import { openForm } from '~/telegram/forms/base';
import { FieldKind } from '~/telegram/forms/values';
import { wordsOf } from '~/telegram/order-list';
import type { Screen } from '~/telegram/screen';

vi.mock('@minomarkt/observability/logger', () => ({ captureError: vi.fn() }));
vi.mock('~/telegram/access', () => ({
    AskedKind: { Command: 'command', Tap: 'tap', Text: 'text' },
    requireLowestRole: vi.fn(),
}));
vi.mock('~/telegram/commands/index', async (load) => ({
    ...(await load<object>()),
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

function shown(title: string, page = 1): Screen {
    return {
        isPrivate: true,
        isProtected: false,
        pages: { code: ScreenCode.Search, page, subject: '~abc', total: 3 },
        sections: [],
        title,
    };
}

function read(...words: string[]): Promise<CliResult> {
    return runCli('screen', ...words, ...BY_COOK);
}

beforeEach(() => {
    vi.clearAllMocks();
    registerStaff();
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
    it('needs a person, as every personal screen', async () => {
        expect((await runCli('screen', 'zoek', 'anna')).exitCode).toBe(1);
        expect(readParts).not.toHaveBeenCalled();
    });

    it('shows the screen of a command with its words', async () => {
        const { output } = await read('/zoek', 'anna', 'v');
        expect(output).toContain('“anna v”');
        expect(requireLowestRole).toHaveBeenCalledWith(
            expect.objectContaining({
                person: expect.objectContaining({
                    id: 'staff_cook',
                }) as unknown,
            }),
            Role.Staff,
            'zoek',
        );
    });

    it('goes to another page of the same screen', async () => {
        const { output } = await read('zoek', 'anna', '--page', '2');
        expect(output).toContain('~abc 2');
    });

    it('shows the first question of a form', async () => {
        expect((await read('coupon', 'nieuw')).output).toContain('Welke code?');
    });

    it('changes nothing with a command that works at once', async () => {
        expect((await read('webhook')).output).toContain('Nog niets gedaan');
        expect(connect).not.toHaveBeenCalled();
    });

    it('sends nothing to Telegram', async () => {
        const { exitCode, output } = await read('menu');
        expect(exitCode).toBe(1);
        expect(output).toContain('sends nothing');
    });

    it('refuses when the role is too low', async () => {
        vi.mocked(requireLowestRole).mockRejectedValue(new Error('refused'));
        expect((await read('zoek')).output).toContain('refused');
    });

    it.each([[[]], [['bestaat-niet']]])('names the screens', async (words) => {
        const { exitCode, output } = await read(...words);
        expect(exitCode).toBe(1);
        expect(output).toContain('menu, vandaag');
    });
});
