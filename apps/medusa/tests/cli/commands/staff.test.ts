import {
    BY_COOK,
    BY_OWNER,
    registerStaff,
} from '@minomarkt/medusa/tests/cli/register-staff';
import { runCli, runForRows } from '@minomarkt/medusa/tests/cli/run-cli';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { makeOwner, planOwner, readStaff } = vi.hoisted(() => ({
    makeOwner: vi.fn(),
    planOwner: vi.fn(),
    readStaff: vi.fn(),
}));

vi.mock('~/cli/commands/staff/owner/make-owner', async (load) => ({
    ...(await load<object>()),
    makeOwner,
    planOwner,
}));
vi.mock('~/modules/staff/access/log', async (load) => ({
    ...(await load<object>()),
    writeRefused: vi.fn(),
}));
vi.mock('~/modules/staff/overview', () => ({ readStaff }));

const OWNER = [
    'staff',
    'owner',
    '--email',
    'Owner@example.test',
    '--name',
    'Invented Owner',
];

beforeEach(() => {
    vi.resetAllMocks();
    registerStaff();
});

describe('staff list', () => {
    it('shows everybody with their role, as the page', async () => {
        readStaff.mockResolvedValue([
            {
                email: 'cook@example.test',
                id: 'staff_cook',
                invitation: { expiresAt: null, isExpired: true, mail: null },
                name: 'Invented Cook',
                on: true,
                role: Role.Staff,
                secondStepDone: false,
                telegramNumbers: ['1001', '1002'],
                userId: null,
            },
        ]);
        expect(await runForRows('staff', 'list', ...BY_OWNER)).toEqual([
            {
                aan: true,
                'e-mailadres': 'cook@example.test',
                naam: 'Invented Cook',
                rol: 'medewerker',
                telegram: '1001, 1002',
                'tweede stap': false,
                uitnodiging: 'verlopen',
            },
        ]);
        expect(readStaff).toHaveBeenCalledWith(expect.anything(), {
            channel: Channel.System,
            person: expect.objectContaining({
                staffId: 'staff_owner',
            }) as unknown,
        });
    });

    it('is personal data, for the owner', async () => {
        for (const who of [[], BY_COOK]) {
            expect((await runCli('staff', 'list', ...who)).exitCode).toBe(1);
        }
        expect(readStaff).not.toHaveBeenCalled();
    });
});

describe('staff owner', () => {
    it('gives the link', async () => {
        const link = 'https://dashboard.example.test/app/invite?token=made-up';
        makeOwner.mockResolvedValue({ link, work: 'invited' });
        const { output } = await runCli(...OWNER, '--confirm');
        expect(output).toContain('uitgenodigd');
        expect(output).toContain(link);
        expect(makeOwner).toHaveBeenCalledWith(expect.anything(), {
            email: 'owner@example.test',
            name: 'Invented Owner',
        });
    });

    it('only says what would happen with --dry-run', async () => {
        planOwner.mockResolvedValue({ work: 'reset' });
        const { output } = await runCli(...OWNER, '--dry-run');
        expect(output).toContain('tweede stap');
        expect(makeOwner).not.toHaveBeenCalled();
    });
});
