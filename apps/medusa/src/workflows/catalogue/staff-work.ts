import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { transform } from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Actor, StaffPerson } from '@minomarkt/shared/shapes/staff';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';

import { readProblem } from '~/lib/problem';
import { actorOf, writeLog, writeRefused } from '~/modules/staff/access/log';

import { logAction } from '../access/log-action.ts';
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
    SetCategoryDishes: 'set-category-dishes',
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

interface CatalogueLine {
    readonly fields?: readonly string[];
    readonly items?: readonly string[];
    readonly subject: string | null;
    readonly versionIds?: readonly string[];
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

export async function asStaff<Result>(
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
    const act = {
        actor: actorOf(person),
        channel,
        key,
    };
    try {
        return await run(act);
    } catch (error) {
        const problem = readProblem(error)?.code;
        if (problem === ProblemCode.NeedsConfirmation) {
            throw error;
        }
        const entry = {
            action,
            channel: act.channel,
            details: { problem },
            subject,
        } as const;
        await (problem === undefined
            ? writeLog(scope, {
                  ...entry,
                  key: act.key,
                  person: act.actor,
                  result: ActionResult.Failed,
              })
            : writeRefused(scope, act.actor, entry));
        throw error;
    }
}

export function runAsStaff<Result>(
    scope: MedusaContainer,
    person: StaffPerson,
    about: {
        readonly action?: CatalogueAction;
        readonly subject: string | null;
    },
    run: (act: CatalogueAct) => Promise<{ readonly result: Result }>,
): Promise<Result> {
    return asStaff(
        scope,
        person,
        { action: StaffAction.CatalogueEdit, ...about },
        async (act) => (await run(act)).result,
    );
}

export function logCatalogue(
    work: CatalogueWork,
    input: CatalogueAct,
    line: CatalogueLine,
): void {
    logAction(
        transform({ input, line }, (data) => {
            const { fields, items, subject, versionIds } = data.line;
            return {
                action: StaffAction.CatalogueEdit,
                channel: data.input.channel,
                details: {
                    ...(fields && { fields: [...fields] }),
                    ...(items && { items: [...items] }),
                    ...(versionIds && { versionId: versionIds[0] }),
                    work,
                },
                key: data.input.key,
                person: data.input.actor,
                result: ActionResult.Done,
                subject,
            };
        }),
    );
}
