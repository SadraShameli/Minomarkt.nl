import { Modules } from '@medusajs/framework/utils';
import {
    makeOwner,
    OwnerWork,
} from '@minomarkt/medusa/src/cli/commands/staff/owner/make-owner';
import { STAFF_MODULE } from '@minomarkt/medusa/src/modules/staff/index';
import type { StaffService } from '@minomarkt/medusa/src/modules/staff/service';
import { Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { type StartedShop, startShop } from '../start.ts';

const OWNER = { email: 'owner@example.test', name: 'Invented Owner' };

let shop: StartedShop;
let staff: StaffService;

beforeAll(async () => {
    shop = await startShop();
    staff = shop.scope.resolve(STAFF_MODULE);
});

afterAll(async () => {
    await shop.stop();
});

describe('the first owner', () => {
    it('is let in beside an owner who has no login yet', async () => {
        const waiting = await staff.createStaffMembers({
            email: 'waiting@example.test',
            name: 'Waiting Owner',
            role: Role.Owner,
        });
        const { work } = await makeOwner(shop.scope, OWNER);
        expect(work).toBe(OwnerWork.Invited);
        await staff.deleteStaffMembers(waiting.id);
    });

    it('gets an invitation, and a new link when it is asked again', async () => {
        const first = await makeOwner(shop.scope, OWNER);
        const second = await makeOwner(shop.scope, OWNER);
        for (const { link, work } of [first, second]) {
            expect(work).toBe(OwnerWork.Invited);
            expect(new URL(link).searchParams.get('token')).toBeTruthy();
        }
        expect(second.link).not.toBe(first.link);
        expect(await staff.listStaffMembers({ role: Role.Owner })).toEqual([
            expect.objectContaining({ ...OWNER, on: true, user_id: null }),
        ]);
    });

    it('is linked when Medusa knows the person already', async () => {
        const user = await shop.scope
            .resolve(Modules.USER)
            .createUsers({ email: OWNER.email });
        const { link, work } = await makeOwner(shop.scope, OWNER);
        expect(work).toBe(OwnerWork.Made);
        expect(new URL(link).pathname).toBe('/app/login');
        const [owner] = await staff.listStaffMembers({ role: Role.Owner });
        expect(owner?.user_id).toBe(user.id);
    });

    it('gets a reset as the only owner, which the log shows', async () => {
        const { work } = await makeOwner(shop.scope, OWNER);
        expect(work).toBe(OwnerWork.Reset);
        const rows = await staff.listActionLogs({
            action: StaffAction.StaffChange,
        });
        expect(rows.map(({ details }) => details)).toContainEqual({
            work: 'second_step',
        });
    });

    it('is refused when there is another owner', async () => {
        await expect(
            makeOwner(shop.scope, { ...OWNER, email: 'other@example.test' }),
        ).rejects.toThrow('/app/settings/medewerkers');
    });
});
