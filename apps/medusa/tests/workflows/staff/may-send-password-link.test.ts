import type { MedusaContainer } from '@medusajs/framework/types';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { maySendPasswordLink } from '~/workflows/staff/staff-rules';

const { countAttempt, findMember, hasMonthRoom } = vi.hoisted(() => ({
    countAttempt: vi.fn(),
    findMember: vi.fn(),
    hasMonthRoom: vi.fn(),
}));

vi.mock('~/api/limits/count', () => ({ countAttempt }));
vi.mock('~/modules/staff/access/staff-person', () => ({
    findMember,
}));
vi.mock('~/workflows/messages/tell-mail-limit', () => ({ hasMonthRoom }));

const scope = {} as MedusaContainer;

beforeEach(() => {
    vi.resetAllMocks();
    findMember.mockResolvedValue({ id: 'staff_1' });
    countAttempt.mockResolvedValue({ allowed: true, waitSeconds: 0 });
    hasMonthRoom.mockResolvedValue(true);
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

    it('is refused when the mails of the month are used', async () => {
        hasMonthRoom.mockResolvedValue(false);
        expect(await maySendPasswordLink(scope, 'user_1')).toBe(false);
        expect(hasMonthRoom).toHaveBeenCalledWith(
            scope,
            'staff_password_reset',
        );
        expect(countAttempt).not.toHaveBeenCalled();
    });

    it('is refused for who is off or removed, without counting', async () => {
        findMember.mockResolvedValue(null);
        expect(await maySendPasswordLink(scope, 'user_1')).toBe(false);
        expect(countAttempt).not.toHaveBeenCalled();
    });
});
