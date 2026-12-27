import { randomUUID } from 'node:crypto';

import type { ExecArgs } from '@medusajs/framework/types';
import { dayOf } from '@minomarkt/shared/dates';
import type { Photo } from '@minomarkt/shared/shapes/catalogue';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { Channel, LinkKind } from '@minomarkt/shared/values/people';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';

import type { PhotoKey } from '../../../../infra/start-data/data/photos.ts';
import {
    pickupDays,
    printStation,
    settings,
} from '../../../../infra/start-data/data/settings.ts';
import { PEOPLE_MODULE } from '../modules/people';
import type { PeopleService } from '../modules/people/service';
import { PICKUP_MODULE } from '../modules/pickup';
import type { PickupService } from '../modules/pickup/service';
import { hashSecret, makeSecret } from '../modules/printing/stations';
import { actorOf } from '../modules/staff/access/log';
import type { Fields } from '../modules/system/settings/change';
import { readSettings } from '../modules/system/settings/read';
import { closeDay } from '../workflows/orders/close-day';
import { printingOf } from '../workflows/printing/print-settings';
import { saveStation, StationWork } from '../workflows/printing/save-station';
import { startSaving } from '../workflows/settings/change-settings';
import { readOwnerSettings } from '../workflows/settings/read/owner-settings';
import { setDayHours } from '../workflows/settings/set-day-hours';
import { confirmMailbox } from '../workflows/shop-mailbox/confirm-mailbox';
import { dateOf, newAct, readOwner, readPhotos } from './example-shop';
import { ensureMollieKey, mollieAnswers } from './pretend-mollie';

type Container = ExecArgs['container'];

interface WantedGroup {
    readonly content: Fields;
    readonly group: SettingGroup;
    readonly photos: Readonly<Record<string, Photo | null>>;
}

async function describeGroups(container: Container): Promise<WantedGroup[]> {
    const photos = await readPhotos(container);
    const photoOf = (key: PhotoKey): Photo | null => {
        const found = photos.get(key);
        if (!found) {
            return null;
        }
        const { photo_id: id, ...photo } = found;
        return { ...photo, id };
    };
    const { logo, name, ...company } = settings.company;
    const { photo, ...restaurant } = settings.restaurant;
    return [
        {
            content: { ...company, legalName: name },
            group: SettingGroup.Company,
            photos: { logo: photoOf(logo) },
        },
        {
            content: restaurant,
            group: SettingGroup.Restaurant,
            photos: { photo: photoOf(photo) },
        },
        {
            content: settings.ordering,
            group: SettingGroup.Ordering,
            photos: {},
        },
        {
            content: settings.reviews,
            group: SettingGroup.Reviews,
            photos: {},
        },
    ];
}

async function ensureGroup(
    container: Container,
    owner: StaffPerson,
    { content, group, photos }: WantedGroup,
): Promise<void> {
    const stored = await readOwnerSettings(container, group);
    const current: Fields = { ...stored.content };
    const missingPhotos = Object.fromEntries(
        Object.entries(photos).filter(
            ([field, photo]) => photo !== null && current[field] === null,
        ),
    );
    const wanted = {
        ...(stored.version === null && content),
        ...missingPhotos,
    };
    if (Object.keys(wanted).length > 0) {
        await startSaving(container, owner, group, {
            content: wanted,
            keys: {},
            version: stored.version,
        });
    }
}

async function ensureMailbox(
    container: Container,
    owner: StaffPerson,
): Promise<void> {
    const { shopMailbox } = await readSettings(SettingGroup.Messages);
    if (shopMailbox !== '') {
        return;
    }
    const { code } = await container
        .resolve<PeopleService>(PEOPLE_MODULE)
        .makeLink({
            kind: LinkKind.ShopMailbox,
            subject: owner.id,
            target: settings.messages.shopMailbox,
        });
    await confirmMailbox(container).run({ input: { code } });
}

async function ensurePrintStation(
    container: Container,
    owner: StaffPerson,
): Promise<void> {
    const [known] = await printingOf(container).listPrintStations(
        {},
        { select: ['id'], take: 1 },
    );
    if (known) {
        return;
    }
    const id = randomUUID();
    const { name, paper } = printStation;
    await saveStation(container).run({
        input: {
            actor: actorOf(owner),
            channel: Channel.Dashboard,
            key: id,
            station: { id, keyHash: hashSecret(makeSecret()), name, paper },
            work: StationWork.Pair,
        },
    });
    const { version } = await readOwnerSettings(
        container,
        SettingGroup.Printing,
    );
    await startSaving(container, owner, SettingGroup.Printing, {
        content: { paper, stationId: id },
        keys: {},
        version,
    });
}

async function ensurePickupDays(container: Container): Promise<void> {
    const [known] = await container
        .resolve<PickupService>(PICKUP_MODULE)
        .listPickupDays({}, { select: ['id'], take: 1 });
    if (known) {
        return;
    }
    for (const { closes, daysFromNow, isClosed, opens, reason } of pickupDays) {
        const day = dayOf(dateOf({ daysFromNow, time: '12:00' }));
        if (opens !== null && closes !== null) {
            await setDayHours(container).run({
                input: {
                    ...newAct(),
                    day,
                    hours: { closes, opens },
                    seen: null,
                },
            });
        }
        if (isClosed) {
            await closeDay(container).run({
                input: { ...newAct(), day, reason },
            });
        }
    }
}

export default async function loadSettings({
    container,
}: ExecArgs): Promise<void> {
    const owner = await readOwner(container);
    for (const group of await describeGroups(container)) {
        await ensureGroup(container, owner, group);
    }
    if (await mollieAnswers()) {
        await ensureMollieKey(container, owner);
    }
    await ensureMailbox(container, owner);
    await ensurePickupDays(container);
    await ensurePrintStation(container, owner);
}
