import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { GET } from '../../../src/api/admin/invites/route.ts';

const { graph, requireStaff } = vi.hoisted(() => ({
    graph: vi.fn(),
    requireStaff: vi.fn(),
}));

vi.mock('../../../src/modules/staff/access/require-staff.ts', () => ({
    requireStaff,
}));
vi.mock('../../../src/workflows/staff/change-staff.ts', () => ({
    runStaffChange: vi.fn(),
    StaffWork: {},
}));
vi.mock('../../../src/workflows/staff/medusa-staff.ts', () => ({
    wantedFromEmail: vi.fn(),
}));

beforeEach(() => {
    vi.resetAllMocks();
    graph.mockResolvedValue({ data: [], metadata: { count: 0 } });
});

describe('the invitations of Medusa', () => {
    it('never ask for the token, also not when a caller wants it', async () => {
        const json = vi.fn();
        await GET(
            {
                filterableFields: {},
                queryConfig: {
                    fields: ['id', 'token'],
                    pagination: { skip: 0, take: 50 },
                },
                scope: { resolve: () => ({ graph }) },
            } as unknown as AuthenticatedMedusaRequest,
            { json } as unknown as MedusaResponse,
        );
        expect(graph.mock.calls[0]?.[0].fields).not.toContain('token');
        expect(json).toHaveBeenCalledExactlyOnceWith({
            count: 0,
            invites: [],
            limit: 0,
            offset: 0,
        });
        expect(requireStaff).toHaveBeenCalledOnce();
    });
});
