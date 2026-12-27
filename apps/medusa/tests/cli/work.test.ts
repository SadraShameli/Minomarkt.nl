import { ProblemCode } from '@minomarkt/shared/problems';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { throwProblem } from '~/lib/problem';

import {
    BY_COOK,
    BY_OWNER,
    OWNER_CONFIRMS,
    registerStaff,
} from './register-staff';
import { runCli } from './run-cli';

const calls = vi.hoisted(() => ({
    correctPointsNow: vi.fn(),
    makeOwner: vi.fn(),
    planCorrection: vi.fn(),
    readJobs: vi.fn(),
    refresh: vi.fn(),
    writeRefused: vi.fn(),
}));

vi.mock('~/cli/commands/staff/owner/make-owner', async (load) => ({
    ...(await load<object>()),
    makeOwner: calls.makeOwner,
}));
vi.mock('~/modules/staff/access/log', async (load) => ({
    ...(await load<object>()),
    writeRefused: calls.writeRefused,
}));
vi.mock('~/modules/system/settings/read', () => ({
    readSettings: async () => ({ jobsStopped: true }),
}));
vi.mock('~/workflows/customers/correct-points', async (load) => ({
    ...(await load<object>()),
    correctPointsNow: calls.correctPointsNow,
    planCorrection: calls.planCorrection,
}));
vi.mock('~/workflows/customers/read/find-people', () => ({
    findAccountId: async () => 'cus_1',
}));
vi.mock('~/workflows/messages/message-overview', () => ({
    readJobs: calls.readJobs,
}));
vi.mock('~/workflows/system/refresh-site', () => ({
    refreshSite: () => ({ run: calls.refresh }),
}));

const CORRECT = [
    'points',
    'correct',
    '--customer',
    'cus_1',
    '--points=-50',
    '--reason',
    'Invented',
];

beforeEach(() => {
    vi.resetAllMocks();
    registerStaff();
    calls.correctPointsNow.mockResolvedValue({ balance: 10 });
    calls.planCorrection.mockResolvedValue({ lines: ['zou dit doen'] });
});

describe('a command that changes something', () => {
    it('does it with a person and --confirm', async () => {
        const { exitCode, output } = await runCli(
            ...CORRECT,
            ...OWNER_CONFIRMS,
        );
        expect(exitCode).toBe(0);
        expect(output).toContain('Het nieuwe saldo is 10 punten.');
        expect(calls.correctPointsNow).toHaveBeenCalledExactlyOnceWith(
            expect.anything(),
            {
                channel: 'system',
                person: expect.objectContaining({
                    id: 'staff_owner',
                }) as unknown,
            },
            'cus_1',
            {
                expiresOn: null,
                order: null,
                points: -50,
                reason: 'Invented',
            },
            undefined,
        );
    });

    it.each([
        ['nothing is confirmed', BY_OWNER, '--confirm'],
        ['nobody is named', ['--confirm'], '--person'],
        [
            'the person is unknown',
            ['--person', 'other@example.test', '--confirm'],
            'bestaat niet of staat uit',
        ],
        [
            'a value is wrong',
            [...OWNER_CONFIRMS, '--points', 'veel'],
            '--points',
        ],
        [
            'a value is forgotten',
            ['--reference', '--dry-run', ...OWNER_CONFIRMS],
            '--reference',
        ],
        [
            'a word stands loose',
            [...OWNER_CONFIRMS, '1042'],
            'geen losse woorden',
        ],
    ])('changes nothing when %s', async (_name, flags, fault) => {
        const { exitCode, output } = await runCli(...CORRECT, ...flags);
        expect(exitCode).toBe(1);
        expect(output).toContain(fault);
        expect(calls.correctPointsNow).not.toHaveBeenCalled();
    });

    it('refuses a role that is too low and writes that down', async () => {
        const { exitCode } = await runCli(...CORRECT, ...BY_COOK, '--confirm');
        expect(exitCode).toBe(1);
        expect(calls.correctPointsNow).not.toHaveBeenCalled();
        expect(calls.writeRefused).toHaveBeenCalledOnce();
    });

    it('only shows it with --dry-run, also with --confirm', async () => {
        const { exitCode, output } = await runCli(
            ...CORRECT,
            ...OWNER_CONFIRMS,
            '--dry-run',
        );
        expect(exitCode).toBe(0);
        expect(output).toContain('zou dit doen');
        expect(calls.correctPointsNow).not.toHaveBeenCalled();
    });

    it('asks who looks when the preview holds personal data', async () => {
        const { exitCode, output } = await runCli(...CORRECT, '--dry-run');
        expect(exitCode).toBe(1);
        expect(output).toContain('--person');
        expect(calls.planCorrection).not.toHaveBeenCalled();
        expect((await runCli('refresh', '--dry-run')).exitCode).toBe(0);
        expect(calls.refresh).not.toHaveBeenCalled();
    });

    it('says a refusal of the shop in words', async () => {
        calls.correctPointsNow.mockImplementation(async () =>
            throwProblem(ProblemCode.Busy, {}),
        );
        const { exitCode, output } = await runCli(
            ...CORRECT,
            ...OWNER_CONFIRMS,
        );
        expect(exitCode).toBe(1);
        expect(output).toContain('Iemand anders is hier net mee bezig');
    });
});

describe('a command for before there is staff', () => {
    const OWNER = [
        'staff',
        'owner',
        '--email',
        'owner@example.test',
        '--name',
        'Invented Owner',
    ];

    it('needs --confirm, but no person', async () => {
        calls.makeOwner.mockResolvedValue({
            link: 'https://dashboard.example.test/app/login',
            work: 'made',
        });
        expect((await runCli(...OWNER)).exitCode).toBe(1);
        expect(calls.makeOwner).not.toHaveBeenCalled();
        const { exitCode, output } = await runCli(...OWNER, '--confirm');
        expect(exitCode).toBe(0);
        expect(output).toContain('/app/login');
    });
});

describe('a list', () => {
    const JOB = {
        lastGoodRun: null,
        lastRun: { error: '=som', started_at: null },
        name: 'clean-up',
        times: '04:00',
    };

    it('can be JSON', async () => {
        calls.readJobs.mockResolvedValue([JOB]);
        const { output } = await runCli('jobs', 'list', '--format', 'json');
        expect(JSON.parse(output)).toMatchObject([{ taak: 'clean-up' }]);
    });

    it('can be CSV, without a formula for a spreadsheet', async () => {
        calls.readJobs.mockResolvedValue([JOB]);
        const { output } = await runCli('jobs', 'list', '--format', 'csv');
        expect(output).toContain('taak,tijden');
        expect(output).toContain(',"\'=som",');
    });

    it('says that there is nothing', async () => {
        calls.readJobs.mockResolvedValue([]);
        expect((await runCli('jobs', 'list')).output).toContain(
            'Niets gevonden.',
        );
    });
});
