import type { MedusaContainer } from '@medusajs/framework/types';
import { matching } from '@minomarkt/medusa/tests/matching';
import { Channel, Role } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { WITHOUT_WORD } from '~/scripts/shop-runner/define-command';
import log from '~/scripts/shop/log';

const { noteLogRead, readLog } = vi.hoisted(() => ({
    noteLogRead: vi.fn(),
    readLog: vi.fn(),
}));

vi.mock('~/modules/staff/log-overview', async (load) => ({
    ...(await load<object>()),
    noteLogRead,
    readLog,
}));

const context = {
    page: 2,
    person: {
        email: 'owner@example.test',
        id: 'staff_owner',
        name: 'Invented Owner',
        role: Role.Owner,
        secondStepDone: true,
        telegramNumbers: [],
        userId: 'user_owner',
    },
    scope: {
        resolve: () => ({
            listStaffMembers: async () => [
                { email: 'Cook@example.test', id: 'staff_cook' },
            ],
        }),
    } as unknown as MedusaContainer,
};

const work = log.works[WITHOUT_WORD];

beforeEach(() => {
    vi.resetAllMocks();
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
        expect(await work?.run(context, {})).toEqual({
            rows: [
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
            ],
        });
    });

    it('filters as the page and writes that it was read', async () => {
        await work?.run(context, {
            by: 'cook@example.test',
            limit: '10',
            order: '1042',
            result: 'refused',
        });
        const filters = {
            order: '1042',
            person: 'staff_cook',
            result: 'refused',
        };
        expect(readLog).toHaveBeenCalledWith(context.scope, filters, {
            page: 2,
            perPage: 10,
        });
        expect(noteLogRead).toHaveBeenCalledWith(
            context.scope,
            {
                channel: Channel.System,
                person: matching(
                    expect.objectContaining({ staffId: 'staff_owner' }),
                ),
            },
            filters,
        );
    });

    it('says that a person is not there', async () => {
        await expect(
            work?.run(context, { by: 'nobody@example.test' }),
        ).rejects.toThrow('by=');
        expect(readLog).not.toHaveBeenCalled();
    });

    it.each([{ limit: '0' }, { result: 'other' }, { color: 'red' }])(
        'refuses %o',
        (given) => {
            expect(work?.input.safeParse(given).success).toBe(false);
        },
    );
});
