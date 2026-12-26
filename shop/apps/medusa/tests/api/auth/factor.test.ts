import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { ProblemCode } from '@minomarkt/shared/problems';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { DELETE } from '../../../src/api/auth/mfa/factors/[id]/route.ts';
import { readProblem } from '../../../src/lib/problem.ts';

const auth = { disableAuthMfa: vi.fn(), retrieveAuthMfa: vi.fn() };

function remove(): Promise<unknown> {
    const request = {
        auth_context: { auth_identity_id: 'authid_one' },
        params: { id: 'mfa_one' },
        scope: { resolve: () => auth },
    } as unknown as AuthenticatedMedusaRequest;
    const response = { json: vi.fn() } as unknown as MedusaResponse;
    return DELETE(request, response).catch((error: unknown) => error);
}

beforeEach(() => {
    vi.resetAllMocks();
});

describe('switching off a second step', () => {
    it.each(['enabled', 'disabled'])('is refused when %s', async (status) => {
        auth.retrieveAuthMfa.mockResolvedValue({ status });
        expect(readProblem(await remove())?.code).toBe(ProblemCode.NotAllowed);
        expect(auth.disableAuthMfa).not.toHaveBeenCalled();
    });

    it('lets a person start again with one that was never finished', async () => {
        auth.retrieveAuthMfa.mockResolvedValue({ status: 'pending' });
        await remove();
        expect(auth.retrieveAuthMfa).toHaveBeenCalledWith({
            auth_identity_id: 'authid_one',
            id: 'mfa_one',
        });
        expect(auth.disableAuthMfa).toHaveBeenCalledWith({ id: 'mfa_one' });
    });
});
