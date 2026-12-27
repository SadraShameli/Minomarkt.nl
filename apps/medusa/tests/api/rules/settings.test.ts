import { describe, expect, it } from 'vitest';

import { settings } from '~/api/rules/settings';
import { Access } from '~/api/rules/types';
import { STAFF_ACTIONS } from '~/modules/staff/access/actions';

describe('the addresses of settings and status', () => {
    it('are open to staff only for their own address and the messages', () => {
        const forStaff = settings.rules
            .filter(({ role }) => role === Access.Staff)
            .map(({ address, method }) => `${method} ${address}`);
        expect(forStaff).toEqual([
            'POST /admin/shop/staff/email/confirm',
            'GET /admin/shop/status',
        ]);
    });

    it('ask the role of their action', () => {
        for (const rule of settings.rules) {
            if ('action' in rule && rule.action !== undefined) {
                expect(rule.role).toBe(STAFF_ACTIONS[rule.action].role);
            }
        }
    });
});
