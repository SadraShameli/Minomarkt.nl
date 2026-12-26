import type { AuthIdentityProviderService } from '@medusajs/framework/types';
import { MedusaError } from '@medusajs/framework/utils';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SignInLinkService } from '../../../src/modules/sign-in-link/service.ts';

const EMAIL = 'noor@example.test';
const IDENTITY = { id: 'authid_1', provider_identities: [] };

const identities = {
    create: vi.fn(),
    getState: vi.fn(),
    retrieve: vi.fn(),
    setState: vi.fn(),
    update: vi.fn(),
} satisfies AuthIdentityProviderService;

class OpenService extends SignInLinkService {
    constructor() {
        super({}, {});
    }
}

const provider = new OpenService();

function register(email: string) {
    return provider.register({ body: { email } }, identities);
}

beforeEach(() => {
    vi.resetAllMocks();
    identities.create.mockResolvedValue(IDENTITY);
    identities.retrieve.mockResolvedValue(IDENTITY);
});

describe('the identity of an address', () => {
    it('is found under one spelling of the address', async () => {
        expect(await register(' Noor@Example.test ')).toEqual({
            authIdentity: IDENTITY,
            success: true,
        });
        expect(identities.retrieve).toHaveBeenCalledExactlyOnceWith({
            entity_id: EMAIL,
        });
        expect(identities.create).not.toHaveBeenCalled();
    });

    it('is made for a new address', async () => {
        identities.retrieve.mockRejectedValue(
            new MedusaError(MedusaError.Types.NOT_FOUND, 'not found'),
        );
        expect((await register(EMAIL)).success).toBe(true);
        expect(identities.create).toHaveBeenCalledExactlyOnceWith({
            entity_id: EMAIL,
        });
    });

    it('is not made when reading failed', async () => {
        identities.retrieve.mockRejectedValue(new Error('invented fault'));
        await expect(register(EMAIL)).rejects.toThrow('invented fault');
        expect(identities.create).not.toHaveBeenCalled();
    });

    it.each(['', 'noor', `${'n'.repeat(100)}@example.test`])(
        'is refused for the address "%s"',
        async (email) => {
            expect((await register(email)).success).toBe(false);
            expect(identities.retrieve).not.toHaveBeenCalled();
        },
    );
});

describe("Medusa's own addresses", () => {
    const request = {
        body: { email: EMAIL },
        headers: {},
        protocol: 'https',
        query: {},
        url: '/auth/customer/sign-in-link/register',
    };

    it('give no identity at registering', async () => {
        expect(await provider.register(request, identities)).toMatchObject({
            success: false,
        });
        expect(identities.retrieve).not.toHaveBeenCalled();
        expect(identities.create).not.toHaveBeenCalled();
    });

    it('sign nobody in', async () => {
        expect((await provider.authenticate()).success).toBe(false);
    });

    it('have no way back from another site', async () => {
        await expect(
            provider.validateCallback(request, identities),
        ).rejects.toThrow('not implemented');
    });
});
