import { asValue } from '@medusajs/framework/awilix';
import type { MedusaContainer } from '@medusajs/framework/types';
import { createMedusaContainer, Modules } from '@medusajs/framework/utils';
import { LinkKind } from '@minomarkt/shared/values/people';
import { beforeEach, expect, it, vi } from 'vitest';

import { PEOPLE_MODULE } from '~/modules/people/index';
import { findOwnInvitation } from '~/workflows/staff/open-invitation';

const EMAIL = 'new@example.test';
const KEPT = 'head.content.signature';
const LINK = { kind: LinkKind.StaffInvite, subject: 'invite_1' };

const lookAtLink = vi.fn();
const validateInviteToken = vi.fn();
const retrieveAuthIdentity = vi.fn();

let scope: MedusaContainer;

function find() {
    return findOwnInvitation(scope, 'head.content.code', 'authid_1');
}

function identityOf(address: string) {
    return {
        provider_identities: [{ entity_id: address, provider: 'emailpass' }],
    };
}

beforeEach(() => {
    vi.resetAllMocks();
    lookAtLink.mockResolvedValue(LINK);
    validateInviteToken.mockResolvedValue({ email: EMAIL, token: KEPT });
    retrieveAuthIdentity.mockResolvedValue(identityOf(EMAIL));
    scope = createMedusaContainer();
    scope.register(PEOPLE_MODULE, asValue({ lookAtLink }));
    scope.register(
        Modules.USER,
        asValue({
            retrieveInvite: async () => ({ token: KEPT }),
            validateInviteToken,
        }),
    );
    scope.register(Modules.AUTH, asValue({ retrieveAuthIdentity }));
});

it('finds the invitation with the code of the link', async () => {
    expect(await find()).toEqual({ email: EMAIL, token: KEPT });
    expect(lookAtLink).toHaveBeenCalledExactlyOnceWith({ code: 'code' });
    expect(validateInviteToken).toHaveBeenCalledExactlyOnceWith(KEPT);
});

it('refuses a link of another kind', async () => {
    lookAtLink.mockResolvedValue({ ...LINK, kind: LinkKind.SignIn });
    await expect(find()).rejects.toMatchObject({ code: 'shop:link_unknown' });
    expect(validateInviteToken).not.toHaveBeenCalled();
});

it('gives nothing to the sign-in of another address', async () => {
    retrieveAuthIdentity.mockResolvedValue(identityOf('other@example.test'));
    expect(await find()).toBeNull();
});
