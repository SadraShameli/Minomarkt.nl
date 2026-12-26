import { describe, expect, it } from 'vitest';

import { settings } from '../../../src/api/rules/settings.ts';
import { Access } from '../../../src/api/rules/types.ts';
import { STAFF_ACTIONS } from '../../../src/modules/staff/access/actions.ts';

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
