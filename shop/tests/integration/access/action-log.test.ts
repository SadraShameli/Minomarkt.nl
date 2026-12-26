import { ContainerRegistrationKeys } from '@medusajs/framework/utils';
import { Channel, Role } from '@minomarkt/shared/values/people';
import { ActionResult } from '@minomarkt/shared/values/staff-actions';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import {
    actorOf,
    type LogEntry,
    writeLog,
} from '../../../apps/medusa/src/modules/staff/access/log.ts';
import { LoggedAction } from '../../../apps/medusa/src/modules/staff/access/log-details.ts';
import { STAFF_MODULE } from '../../../apps/medusa/src/modules/staff/index.ts';
import type { StaffService } from '../../../apps/medusa/src/modules/staff/service.ts';
import { type StartedShop, startShop } from '../start.ts';

const ENTRY: LogEntry = {
    action: LoggedAction.OrderStep,
    channel: Channel.Dashboard,
    details: { from: 'preparing', to: 'ready' },
    key: 'invented-key',
    person: actorOf({
        id: 'staff_invented',
        name: 'Invented Person',
        role: Role.Staff,
    }),
    result: ActionResult.Done,
    subject: '1042',
};

const OLD_ROW = 'log_invented_old';

let shop: StartedShop;
let staff: StaffService;

function database() {
    return shop.scope.resolve(ContainerRegistrationKeys.PG_CONNECTION);
}

async function readRows() {
    return staff.listActionLogs({ subject: '1042' });
}

beforeAll(async () => {
    shop = await startShop();
    staff = shop.scope.resolve<StaffService>(STAFF_MODULE);
    await Promise.all(
        Array.from({ length: 5 }, () => writeLog(shop.scope, ENTRY)),
    );
});

afterAll(async () => {
    await shop?.stop();
});

describe('the action log', () => {
    it('has one row after five writes at the same moment', async () => {
        expect(await readRows()).toHaveLength(1);
    });

    it('refuses to change, remove or hide a row', async () => {
        const [row] = await readRows();
        const id = row?.id ?? '';
        await expect(
            staff.updateActionLogs({ id, result: ActionResult.Failed }),
        ).rejects.toThrow();
        await expect(staff.deleteActionLogs(id)).rejects.toThrow();
        await expect(staff.softDeleteActionLogs(id)).rejects.toThrow();
        expect(await readRows()).toEqual([row]);
    });

    it('refuses to empty the table', async () => {
        await expect(
            database().raw('truncate table "action_log"'),
        ).rejects.toThrow();
        expect(await readRows()).toHaveLength(1);
    });

    it('lets a row go after seven years', async () => {
        await staff.createActionLogs({
            action: LoggedAction.OrderStep,
            channel: Channel.System,
            id: OLD_ROW,
            key: OLD_ROW,
            result: ActionResult.Done,
            time: new Date('2015-01-09T12:00:00.000Z'),
        });
        await staff.deleteActionLogs(OLD_ROW);
        expect(await staff.listActionLogs({ id: OLD_ROW })).toEqual([]);
    });
});
