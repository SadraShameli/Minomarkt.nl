import {
    BY_COOK,
    BY_OWNER,
    registerStaff,
} from '@minomarkt/medusa/tests/cli/register-staff';
import { runCli, runForRows } from '@minomarkt/medusa/tests/cli/run-cli';
import { Channel, Role } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { noteLogRead, readLog } = vi.hoisted(() => ({
    noteLogRead: vi.fn(),
    readLog: vi.fn(),
}));

vi.mock('~/modules/staff/access/log', async (load) => ({
    ...(await load<object>()),
    writeRefused: vi.fn(),
}));
vi.mock('~/modules/staff/log-overview', async (load) => ({
    ...(await load<object>()),
    noteLogRead,
    readLog,
}));

beforeEach(() => {
    vi.resetAllMocks();
    registerStaff();
    readLog.mockResolvedValue({
        lines: [
            {
                action: StaffAction.OrderCancel,
                channel: Channel.Telegram,
                details: { problem: 'busy' },
                id: 'log_1',
                order: { id: 'order_1', number: '1042' },
                person: { id: 'staff_cook', name: 'Invented Cook' },
                result: ActionResult.Refused,
                role: Role.Staff,
                subject: 'order_1',
                time: '2027-01-09T14:05:00.000Z',
            },
        ],
        total: 1,
    });
});

describe('the command log', () => {
    it('shows the same line as the page', async () => {
        expect(await runForRows('log', ...BY_OWNER)).toEqual([
            {
                Actie: 'Bestelling geannuleerd',
                Bestelling: '1042',
                Dag: '2027-01-09',
                Details: '{"problem":"busy"}',
                Kanaal: 'telegram',
                Onderwerp: 'order_1',
                Persoon: 'Invented Cook',
                Tijd: '15:05',
                Uitkomst: 'Geweigerd',
            },
        ]);
    });

    it('filters as the page and writes that it was read', async () => {
        await runCli(
            'log',
            ...BY_OWNER,
            '--by',
            'cook@example.test',
            '--limit',
            '10',
            '--order',
            '1042',
            '--page',
            '2',
            '--result',
            'refused',
        );
        const filters = {
            order: '1042',
            person: 'staff_cook',
            result: 'refused',
        };
        expect(readLog).toHaveBeenCalledWith(expect.anything(), filters, {
            page: 2,
            perPage: 10,
        });
        expect(noteLogRead).toHaveBeenCalledWith(
            expect.anything(),
            {
                channel: Channel.System,
                person: expect.objectContaining({
                    staffId: 'staff_owner',
                }) as unknown,
            },
            filters,
        );
    });

    it.each([
        [['--by', 'nobody@example.test'], '--by'],
        [['--limit', '0'], '--limit'],
        [['--result', 'other'], '--result'],
    ])('refuses %j', async (flags, fault) => {
        const { exitCode, output } = await runCli('log', ...BY_OWNER, ...flags);
        expect(exitCode).toBe(1);
        expect(output).toContain(fault);
        expect(readLog).not.toHaveBeenCalled();
    });

    it('is personal, and the owner’s', async () => {
        for (const who of [[], BY_COOK]) {
            expect((await runCli('log', ...who)).exitCode).toBe(1);
        }
        expect(readLog).not.toHaveBeenCalled();
    });
});
