import { randomUUID } from 'node:crypto';
import { setTimeout } from 'node:timers/promises';

import type { PrintingSettings } from '@minomarkt/shared/settings/printing';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Role } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { PRINTING_MODULE } from '../../../apps/medusa/src/modules/printing/index.ts';
import type {
    NewJob,
    PrintingService,
} from '../../../apps/medusa/src/modules/printing/service.ts';
import {
    hashSecret,
    makeSecret,
} from '../../../apps/medusa/src/modules/printing/stations.ts';
import { STAFF_MODULE } from '../../../apps/medusa/src/modules/staff/index.ts';
import type { StaffService } from '../../../apps/medusa/src/modules/staff/service.ts';
import { SYSTEM_MODULE } from '../../../apps/medusa/src/modules/system/index.ts';
import type { SystemService } from '../../../apps/medusa/src/modules/system/service.ts';
import { forgetSettings } from '../../../apps/medusa/src/modules/system/settings/read.ts';
import { type InventedDish, inventOrder } from '../money/invented-order.ts';
import type { StartedShop } from '../start.ts';

export function printingOf(shop: StartedShop): PrintingService {
    return shop.scope.resolve<PrintingService>(PRINTING_MODULE);
}

export async function addStation(
    printing: PrintingService,
): Promise<{ readonly id: string; readonly key: string }> {
    const id = randomUUID();
    const key = makeSecret();
    await printing.addStation({
        id,
        keyHash: hashSecret(key),
        name: 'Invented kitchen',
        paper: 'thermal',
    });
    return { id, key };
}

export function inventJob(stationId: string, job: Partial<NewJob> = {}): NewJob {
    return {
        fingerprint: 'content',
        isReleased: true,
        now: new Date(),
        orderId: `order_${randomUUID()}`,
        person: null,
        receipt: null,
        requestId: randomUUID(),
        stationId,
        ...job,
    };
}

const SETTINGS_ARE_KEPT_MS = 5_500;

export async function choosePrinting(
    shop: StartedShop,
    content: Partial<PrintingSettings>,
): Promise<void> {
    const system = shop.scope.resolve<SystemService>(SYSTEM_MODULE);
    const group = SettingGroup.Printing;
    const [known] = await system.listSettings({ group });
    await (known
        ? system.updateSettings({ content, id: known.id })
        : system.createSettings({ content, group }));
    forgetSettings(group);
    await setTimeout(SETTINGS_ARE_KEPT_MS);
}

export async function inventPerson(
    shop: StartedShop,
    name: string,
    role: Role = Role.Staff,
): Promise<StaffPerson> {
    const email = `${name.toLowerCase()}@example.test`;
    const { id } = await shop.scope
        .resolve<StaffService>(STAFF_MODULE)
        .createStaffMembers({ email, name, role });
    return {
        email,
        id,
        name,
        role,
        secondStepDone: true,
        telegramNumbers: [],
        userId: null,
    };
}

export function newSoupOrder(
    shop: StartedShop,
    dish: InventedDish,
): Promise<string> {
    return inventOrder(shop.scope, dish, {
        day: '2027-01-09',
        end: '17:15',
        start: '17:00',
    });
}

export async function jobsOf(shop: StartedShop, orderId: string) {
    return printingOf(shop).listPrintJobs(
        { order_id: orderId },
        { order: { created_at: 'ASC' }, relations: ['events'] },
    );
}
