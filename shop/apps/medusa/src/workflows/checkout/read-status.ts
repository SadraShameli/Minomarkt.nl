import type { MedusaContainer } from '@medusajs/framework/types';
import { dayOf } from '@minomarkt/shared/dates';
import type { HoursSettings } from '@minomarkt/shared/settings/hours';
import type { DayHours, ShopStatus } from '@minomarkt/shared/shapes/pickup';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import { PICKUP_MODULE } from '../../modules/pickup/index.ts';
import type { PickupService } from '../../modules/pickup/service.ts';
import { orderPassWorks } from '../../modules/system/order-pass.ts';
import { readSettings } from '../../modules/system/settings/read.ts';

function hoursOf(
    { groups }: HoursSettings,
    { isPickup }: { readonly isPickup: boolean },
): DayHours[] {
    const group = groups.find((one) => one.isPickup === isPickup);
    return (group?.days ?? []).map(({ day, ...hours }) => ({
        weekday: day,
        ...hours,
    }));
}

export async function readStatus(
    scope: MedusaContainer,
    orderPass: string | null,
): Promise<ShopStatus> {
    const now = new Date();
    const fresh = { fresh: true };
    const [hours, pickup, ordering, otherDays] = await Promise.all([
        readSettings(SettingGroup.Hours, fresh),
        readSettings(SettingGroup.Pickup, fresh),
        readSettings(SettingGroup.Ordering, fresh),
        scope
            .resolve<PickupService>(PICKUP_MODULE)
            .listPickupDays(
                { day: { $gte: dayOf(now) } },
                { order: { day: 'ASC' } },
            ),
    ]);
    const onlyThisVisitor =
        !ordering.enabled &&
        orderPass !== null &&
        (await orderPassWorks(scope, orderPass));
    const orderingOn = ordering.enabled || onlyThisVisitor;
    return {
        now: now.toISOString(),
        orderingOn,
        onlyThisVisitor,
        reopensAt: orderingOn ? null : ordering.reopensAt,
        pickupHours: hoursOf(hours, { isPickup: true }),
        shopHours: hoursOf(hours, { isPickup: false }),
        otherDays: otherDays.map(({ day, closed, opens, closes }) => ({
            day,
            closed,
            opens,
            closes,
        })),
        daysAhead: pickup.daysAhead,
        slotMinutes: pickup.slotMinutes,
        leadMinutes: pickup.leadMinutes,
    };
}
