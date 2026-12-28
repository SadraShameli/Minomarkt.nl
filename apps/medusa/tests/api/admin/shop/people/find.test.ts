import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { POST } from '~/api/admin/shop/people/find/route';
import { readProblem } from '~/lib/problem';

const calls = vi.hoisted(() => ({
    findPeople: vi.fn(),
    logView: vi.fn(),
    previewPersonData: vi.fn(),
    readPerson: vi.fn(),
    readPersonOrders: vi.fn(),
    readPointsHistory: vi.fn(),
}));

vi.mock('~/modules/staff/access/log', () => ({
    actorOf: ({ id }: { id: string }) => ({ staffId: id }),
    logView: calls.logView,
}));
vi.mock('~/modules/staff/access/require-staff', () => ({
    requireStaff: async () => ({ id: 'staff_1', role: Role.Staff }),
}));
vi.mock('~/workflows/customers/read/account-details', () => ({
    readAccountDetails: vi.fn(),
}));
vi.mock('~/workflows/customers/read/data-preview', () => ({
    previewPersonData: calls.previewPersonData,
}));
vi.mock('~/workflows/customers/read/find-people', () => ({
    findPeople: calls.findPeople,
}));
vi.mock('~/workflows/customers/read/person', () => ({
    readPerson: calls.readPerson,
}));
vi.mock('~/workflows/customers/read/person-orders', () => ({
    readPersonOrders: calls.readPersonOrders,
}));
vi.mock('~/workflows/customers/read/points-history', () => ({
    readPointsHistory: calls.readPointsHistory,
}));

const json = vi.fn();

function ask(body: unknown): Promise<void> {
    return POST(
        { body, scope: {} } as AuthenticatedMedusaRequest,
        { json, set: vi.fn() } as unknown as MedusaResponse,
    );
}

beforeEach(() => {
    vi.resetAllMocks();
});

describe('finding people', () => {
    it('writes a line for a search, without the words', async () => {
        calls.findPeople.mockResolvedValue([]);
        await ask({ words: ' noor ' });
        expect(calls.findPeople).toHaveBeenCalledWith({}, 'noor');
        expect(json).toHaveBeenCalledWith({ people: [] });
        expect(calls.logView).toHaveBeenCalledExactlyOnceWith(
            {},
            {
                channel: Channel.Dashboard,
                person: { staffId: 'staff_1' },
                screen: 'people-find',
                subject: 'customers',
            },
        );
    });

    it('refuses one letter', async () => {
        const problem = await ask({ words: 'n' }).then(() => null, readProblem);
        expect(problem).toMatchObject({
            code: ProblemCode.DetailsMissing,
            values: { fields: [{ field: 'words' }] },
        });
        expect(calls.logView).not.toHaveBeenCalled();
    });

    it('shows what is kept about one address, and writes a line', async () => {
        calls.previewPersonData.mockResolvedValue({
            orders: [{ id: 'order_1' }],
            parts: [{ count: 1, title: 'Bestellingen' }],
        });
        await ask({ contact: 'noor@example.test' });
        expect(calls.logView.mock.calls[0]?.[1]).toMatchObject({
            subject: 'order_1',
        });
    });

    it.each([
        [[{ count: 1, title: 'Account' }], 1],
        [[], 0],
    ])(
        'writes a line without orders when something is kept',
        async (parts, lines) => {
            calls.previewPersonData.mockResolvedValue({ orders: [], parts });
            await ask({ contact: 'noor@example.test' });
            expect(calls.logView).toHaveBeenCalledTimes(lines);
        },
    );

    it('writes a line for an opened guest, with only the key', async () => {
        calls.readPerson.mockResolvedValue({
            customerId: null,
            guestKey: 'order_first',
            kind: 'guest',
        });
        await ask({ person: 'order_second' });
        expect(calls.logView).toHaveBeenCalledWith(
            {},
            {
                channel: Channel.Dashboard,
                person: { staffId: 'staff_1' },
                screen: 'people-find',
                subject: 'order_first',
            },
        );
        expect(calls.readPointsHistory).not.toHaveBeenCalled();
    });
});
