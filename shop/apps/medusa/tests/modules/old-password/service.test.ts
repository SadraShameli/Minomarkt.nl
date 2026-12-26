import type { AuthIdentityProviderService } from '@medusajs/framework/types';
import { MedusaError } from '@medusajs/framework/utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { OldPasswordService } from '../../../src/modules/old-password/service.ts';

const EMAIL = 'noor@example.test';
const HASH = '$wp$2y$04$H4uWTDmo1E2W024siEQPQ./Vxi/yh0U1PjhsryUy9dOVTYYGUN9ZG';

const identities = {
    create: vi.fn(),
    getState: vi.fn(),
    retrieve: vi.fn(),
    setState: vi.fn(),
    update: vi.fn(),
} satisfies AuthIdentityProviderService;

class OpenService extends OldPasswordService {
    constructor() {
        super({}, {});
    }
}

const provider = new OpenService();

function signIn(password: string, email = EMAIL) {
    return provider.authenticate({ body: { email, password } }, identities);
}

beforeEach(() => {
    vi.resetAllMocks();
    identities.retrieve.mockResolvedValue({
        id: 'authid_1',
        provider_identities: [
            {
                entity_id: EMAIL,
                id: 'provid_1',
                provider: 'old-password',
                provider_metadata: { password: HASH },
            },
        ],
    });
});

describe('signing in with a password of the old shop', () => {
    it('gives the identity without its hash', async () => {
        const answer = await signIn('geheim-woord', ' Noor@Example.test');
        expect(answer).toMatchObject({
            authIdentity: { id: 'authid_1' },
            success: true,
        });
        expect(JSON.stringify(answer)).not.toContain(HASH);
        expect(identities.retrieve).toHaveBeenCalledExactlyOnceWith({
            entity_id: EMAIL,
        });
    });

    it('gives one answer for a wrong password and an unknown address', async () => {
        const wrong = await signIn('ander-woord');
        identities.retrieve.mockRejectedValue(
            new MedusaError(MedusaError.Types.NOT_FOUND, 'not found'),
        );
        expect(await signIn('geheim-woord')).toEqual(wrong);
        expect(wrong.success).toBe(false);
    });

    it('still checks a hash for an unknown address', async () => {
        const verify = vi.spyOn(Bun.password, 'verify');
        identities.retrieve.mockRejectedValue(
            new MedusaError(MedusaError.Types.NOT_FOUND, 'not found'),
        );
        await signIn('geheim-woord');
        expect(verify).toHaveBeenCalledOnce();
        verify.mockRestore();
    });

    it('makes no account and has no way back from another site', async () => {
        const request = { body: { email: EMAIL, password: 'geheim-woord' } };
        await expect(provider.register(request, identities)).rejects.toThrow(
            'not implemented',
        );
        await expect(
            provider.validateCallback(request, identities),
        ).rejects.toThrow('not implemented');
        expect(identities.create).not.toHaveBeenCalled();
    });
});
