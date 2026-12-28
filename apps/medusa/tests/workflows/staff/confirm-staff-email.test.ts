import { Channel, Role } from '@minomarkt/shared/values/people';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { confirmStaffEmail } from '~/workflows/staff/confirm-staff-email';

import { flows } from './pretend-flows';
import {
    memberRow,
    OWNER,
    type PretendStaff,
    pretendStaff,
} from './pretend-staff';

vi.mock(
    '@medusajs/medusa/core-flows',
    async () =>
        (await import('@minomarkt/medusa/tests/workflows/staff/pretend-flows'))
            .coreFlows,
);
vi.mock('~/workflows/access/log-action', async () => ({
    logAction: (
        await import('@minomarkt/medusa/tests/workflows/staff/pretend-flows')
    ).logAction,
}));
vi.mock('~/workflows/messages/raise-alert', async () => ({
    raiseAlert: (
        await import('@minomarkt/medusa/tests/workflows/staff/pretend-flows')
    ).raiseAlert,
}));

const COOK = { ...OWNER, id: 'staff_cook', role: Role.Staff };
const NEW = 'new@example.test';

let shop: PretendStaff;

function confirm() {
    return confirmStaffEmail(shop.scope).run({
        input: { channel: Channel.Dashboard, code: 'invented', person: COOK },
    });
}

function startWith(askedEmail: string | null): void {
    shop = pretendStaff([
        memberRow(OWNER.id, { role: Role.Owner }),
        memberRow(COOK.id, { asked_email: askedEmail }),
    ]);
}

function emailOfCook(): unknown {
    return shop.members.find(({ id }) => id === COOK.id)?.email;
}

beforeEach(() => {
    vi.resetAllMocks();
    flows.confirmVerification.mockResolvedValue({
        auth_identity_id: 'authid_1',
        entity_id: NEW,
        entity_type: 'email',
        id: 'authver_1',
    });
});

describe('confirming a new address of oneself', () => {
    it('counts for the address that the owner filled in, and tells the shop', async () => {
        startWith(NEW);
        await confirm();
        expect(shop.members.find(({ id }) => id === COOK.id)).toMatchObject({
            asked_email: null,
            email: NEW,
        });
        expect(flows.raiseAlert).toHaveBeenCalledExactlyOnceWith({
            kind: 'staff_email_changed',
            subject: {
                event: expect.any(String) as unknown,
                id: COOK.id,
                type: 'staff_member',
            },
            values: {
                name: 'Invented Person',
                newEmail: NEW,
                oldEmail: 'staff_cook@example.test',
                staffId: COOK.id,
            },
        });
    });

    it.each([null, 'other@example.test'])(
        'is refused when the owner asked for %s',
        async (asked) => {
            startWith(asked);
            await expect(confirm()).rejects.toMatchObject({
                code: 'shop:link_unknown',
            });
            expect(emailOfCook()).toBe('staff_cook@example.test');
            expect(flows.raiseAlert).not.toHaveBeenCalled();
        },
    );

    it('is refused with the code of somebody else', async () => {
        startWith(NEW);
        flows.confirmVerification.mockResolvedValue({
            auth_identity_id: 'authid_2',
            entity_id: NEW,
            entity_type: 'email',
            id: 'authver_2',
        });
        await expect(confirm()).rejects.toMatchObject({
            code: 'shop:link_unknown',
        });
        expect(emailOfCook()).toBe('staff_cook@example.test');
    });
});
