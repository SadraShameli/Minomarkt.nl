import type { MedusaResponse } from '@medusajs/framework/http';
import { Role } from '@minomarkt/shared/values/people';
import { beforeEach, expect, it, vi } from 'vitest';

import { POST } from '../../../../../src/api/admin/users/me/route.ts';

const calls = vi.hoisted(() => ({ update: vi.fn(), writeLog: vi.fn() }));

vi.mock('@medusajs/medusa/core-flows', () => ({
    updateUsersWorkflow: () => ({ run: calls.update }),
}));
vi.mock('../../../../../src/modules/staff/access/log.ts', async (load) => ({
    ...(await load<object>()),
    writeLog: calls.writeLog,
}));
vi.mock('../../../../../src/modules/staff/access/require-staff.ts', () => ({
    requireStaff: async () => ({ id: 'staff_1', role: Role.Staff }),
}));

const change = (body: object) =>
    POST(
        {
            auth_context: { actor_id: 'user_1' },
            body,
            scope: {},
        } as unknown as Parameters<typeof POST>[0],
        { json: vi.fn() } as unknown as MedusaResponse,
    );

beforeEach(() => {
    vi.clearAllMocks();
    calls.update.mockResolvedValue({ result: [{ id: 'user_1' }] });
});

it('changes the two names, and writes it down without them', async () => {
    await change({ first_name: 'Noor', last_name: 'Verzonnen' });
    expect(calls.update).toHaveBeenCalledWith({
        input: {
            updates: [
                { first_name: 'Noor', id: 'user_1', last_name: 'Verzonnen' },
            ],
        },
    });
    expect(calls.writeLog).toHaveBeenCalledOnce();
    expect(JSON.stringify(calls.writeLog.mock.calls)).not.toContain('Noor');
});

it.each([
    { metadata: { free: 'text' } },
    { avatar_url: 'https://other.example.test' },
    { email: 'other@example.test' },
])('refuses %j', async (body) => {
    await expect(change(body)).rejects.toBeDefined();
    expect(calls.update).not.toHaveBeenCalled();
});
