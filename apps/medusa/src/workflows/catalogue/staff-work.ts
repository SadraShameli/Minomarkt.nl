import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import type { Actor, StaffPerson } from '@minomarkt/shared/shapes/staff';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';
import type { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { logFault } from '~/modules/staff/access/log-fault';
import { actorOf } from '~/modules/staff/access/log';

import type { GonePart } from './gone-parts.ts';

export const CatalogueWork = {
    ChangeProduct: 'change-product',
    CopyDish: 'copy-dish',
    EndOffer: 'end-offer',
    ImportDishes: 'import-dishes',
    JoinTerms: 'join-terms',
    RemoveProduct: 'remove-product',
    RemoveGroup: 'remove-choice-group',
    RemoveTerm: 'remove-term',
    RestoreVersion: 'restore-version',
    SaveCategory: 'save-category',
    SaveDish: 'save-dish',
    SaveGroup: 'save-choice-group',
    SaveOrder: 'save-order',
    SavePackage: 'save-package',
    SaveTerm: 'save-term',
    SetOffer: 'set-offer',
} as const;

export type CatalogueWork = (typeof CatalogueWork)[keyof typeof CatalogueWork];

type CatalogueAction =
    | typeof StaffAction.AvailabilitySet
    | typeof StaffAction.CatalogueEdit
    | typeof StaffAction.DishChoice
    | typeof StaffAction.DishStock;

export interface CatalogueAct {
    readonly actor: Actor;
    readonly channel: Channel;
    readonly key: string;
}

export interface RestorePart {
    readonly earlierVersion: string;
    readonly productId: string;
    readonly version: string | null;
}

export interface RestoredParts {
    readonly fields: readonly string[];
    readonly gone: readonly GonePart[];
}

export function staffIdOf(actor: Actor): string | null {
    return actor.kind === ActorKind.Staff ? actor.staffId : null;
}

export function asStaff<Result>(
    scope: MedusaContainer,
    person: StaffPerson,
    {
        action,
        channel = Channel.Dashboard,
        key = randomUUID(),
        subject,
    }: {
        action: CatalogueAction;
        channel?: Channel;
        key?: string;
        subject: string | null;
    },
    run: (act: CatalogueAct) => Promise<Result>,
): Promise<Result> {
    const act = { actor: actorOf(person), channel, key };
    return logFault(scope, { channel, person }, { action, key, subject }, () =>
        run(act),
    );
}
