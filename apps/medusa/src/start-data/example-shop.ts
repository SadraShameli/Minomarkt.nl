import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import { choiceGroups } from '@minomarkt/infra/start-data/data/choices';
import { staff } from '@minomarkt/infra/start-data/data/customers';
import { dishes, type DishKey } from '@minomarkt/infra/start-data/data/dishes';
import type { Moment } from '@minomarkt/infra/start-data/data/moment';
import { type PhotoKey, photos } from '@minomarkt/infra/start-data/data/photos';
import { type TermKey, terms } from '@minomarkt/infra/start-data/data/terms';
import { addDays, dayOf, momentOf } from '@minomarkt/shared/dates';
import type { Photo } from '@minomarkt/shared/shapes/catalogue';
import type { NamedPhoto } from '@minomarkt/shared/shapes/photos';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';

import { CHOICES_MODULE } from '../modules/choices';
import type { ChoicesService } from '../modules/choices/service';
import { DISH_MODULE } from '../modules/dish';
import type { DishService } from '../modules/dish/service';
import { STAFF_MODULE } from '../modules/staff';
import {
    findMember,
    toStaffPerson,
} from '../modules/staff/access/staff-person';
import type { StaffService } from '../modules/staff/service';
import type { CatalogueAct } from '../workflows/catalogue/staff-work';
import { askPhotos } from '../workflows/content/ask-photos';

export interface KnownChoices {
    readonly choiceIds: ReadonlyMap<string, string>;
    readonly groupIds: ReadonlyMap<string, string>;
}

export interface KnownPhoto extends Omit<Photo, 'id'> {
    readonly photo_id: string;
}

export function pick<Key>(
    ids: ReadonlyMap<Key, string>,
    keys: readonly Key[],
): string[] {
    return keys.flatMap((key) => ids.get(key) ?? []);
}

export function dateOf({ daysFromNow, time }: Moment): Date {
    return momentOf(addDays(dayOf(new Date()), daysFromNow), time);
}

export function newAct(): CatalogueAct {
    return {
        actor: { kind: ActorKind.System },
        channel: Channel.System,
        key: randomUUID(),
    };
}

export async function readOwner(
    container: MedusaContainer,
): Promise<StaffPerson> {
    const email = staff.find(({ key }) => key === 'eigenaar')?.email ?? '';
    const [owner] = await container
        .resolve<StaffService>(STAFF_MODULE)
        .listStaffMembers({ email }, { select: ['id'], take: 1 });
    const member = owner && (await findMember(container, { id: owner.id }));
    if (!member) {
        throw new Error('The owner of the example shop does not exist');
    }
    return toStaffPerson(member, true);
}

export async function readDishIds(
    container: MedusaContainer,
): Promise<ReadonlyMap<DishKey, string>> {
    const products = await container
        .resolve(Modules.PRODUCT)
        .listProducts(
            { handle: dishes.map(({ address }) => address) },
            { select: ['handle', 'id'], take: dishes.length },
        );
    const idOf = new Map(products.map(({ handle, id }) => [handle, id]));
    return new Map(
        dishes.flatMap(({ address, key }) => {
            const id = idOf.get(address);
            return id === undefined ? [] : [[key, id] as const];
        }),
    );
}

export async function readTermIds(
    container: MedusaContainer,
): Promise<ReadonlyMap<TermKey, string>> {
    const rows = await container
        .resolve<DishService>(DISH_MODULE)
        .listDishTerms(
            { address: terms.map(({ address }) => address) },
            { select: ['address', 'id', 'kind'] },
        );
    return new Map(
        terms.flatMap(({ address, key, kind }) => {
            const row = rows.find(
                (one) => one.address === address && one.kind === kind,
            );
            return row ? [[key, row.id] as const] : [];
        }),
    );
}

export async function readChoiceIds(
    container: MedusaContainer,
): Promise<KnownChoices> {
    const rows = await container
        .resolve<ChoicesService>(CHOICES_MODULE)
        .listChoiceGroups(
            { staff_name: choiceGroups.map(({ staffName }) => staffName) },
            { relations: ['choices'] },
        );
    const known = choiceGroups.flatMap((group) => {
        const row = rows.find((one) => one.staff_name === group.staffName);
        return row ? [{ group, row }] : [];
    });
    return {
        choiceIds: new Map<string, string>(
            known.flatMap(({ group, row }) =>
                group.choices.flatMap(({ key, label }) => {
                    const choice = row.choices.find(
                        (one) => one.label === label,
                    );
                    return choice ? [[key, choice.id] as const] : [];
                }),
            ),
        ),
        groupIds: new Map<string, string>(
            known.map(({ group, row }) => [group.key, row.id]),
        ),
    };
}

async function askAllPhotos(): Promise<NamedPhoto[]> {
    const first = await askPhotos({});
    const others = await Promise.all(
        Array.from({ length: Math.max(0, first.pages - 1) }, (_, place) =>
            askPhotos({ page: place + 2 }),
        ),
    );
    return [first, ...others].flatMap((list) => list.photos);
}

export async function readPhotos(
    container: MedusaContainer,
): Promise<ReadonlyMap<PhotoKey, KnownPhoto>> {
    let found: readonly NamedPhoto[];
    try {
        found = await askAllPhotos();
    } catch (error) {
        const reason = error instanceof Error ? error.message : String(error);
        container
            .resolve(ContainerRegistrationKeys.LOGGER)
            .warn(
                `Overgeslagen: foto's, want de site geeft ze niet (${reason})`,
            );
        return new Map();
    }
    const byName = new Map(
        found.map(({ id, name, ...photo }) => [
            name,
            { ...photo, photo_id: id },
        ]),
    );
    return new Map(
        photos.flatMap(({ file, key }) => {
            const photo = byName.get(file);
            return photo ? [[key, photo] as const] : [];
        }),
    );
}
