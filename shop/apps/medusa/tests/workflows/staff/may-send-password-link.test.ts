import type { MedusaContainer } from '@medusajs/framework/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { maySendPasswordLink } from '~/workflows/staff/may-send-password-link';

const { countAttempt, findMember } = vi.hoisted(() => ({
    countAttempt: vi.fn(),
    findMember: vi.fn(),
}));

vi.mock('~/api/limits/count', () => ({ countAttempt }));
vi.mock('~/modules/staff/access/staff-person', () => ({
    findMember,
}));

const scope = {} as MedusaContainer;

beforeEach(() => {
    vi.resetAllMocks();
    findMember.mockResolvedValue({ id: 'staff_1' });
    countAttempt.mockResolvedValue({ allowed: true, waitSeconds: 0 });
});

describe('a password link for staff', () => {
    it('counts for the person', async () => {
        expect(await maySendPasswordLink(scope, 'user_1')).toBe(true);
        expect(findMember).toHaveBeenCalledWith(scope, { user_id: 'user_1' });
        expect(countAttempt).toHaveBeenCalledExactlyOnceWith(
            'staff_password_mail',
            'staff_1',
        );
    });

    it('is refused above the limit', async () => {
        countAttempt.mockResolvedValue({ allowed: false, waitSeconds: 60 });
        expect(await maySendPasswordLink(scope, 'user_1')).toBe(false);
    });

    it('is refused for who is off or removed, without counting', async () => {
        findMember.mockResolvedValue(null);
        expect(await maySendPasswordLink(scope, 'user_1')).toBe(false);
        expect(countAttempt).not.toHaveBeenCalled();
    });
});
