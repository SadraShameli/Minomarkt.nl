import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createWorkflow,
    transform,
    when,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { VersionSubject } from '@minomarkt/shared/values/catalogue';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { withCatalogueLock } from '~/lib/locks';

import { requireSubject } from './dish-variant';
import { readEarlierVersion } from './read-version';
import { restoreDish } from './restore-dish';
import { restorePackage } from './restore-package';
import { ReadVersion } from './schemas';
import {
    asStaff,
    type CatalogueAct,
    CatalogueWork,
    logCatalogue,
    type RestoredParts,
    type RestorePart,
    staffIdOf,
} from './staff-work';
import { writeVersion } from './write-version';

export interface RestoreVersionInput extends CatalogueAct, RestorePart {
    readonly subject: VersionSubject;
}

export interface RestoredVersion extends RestoredParts {
    readonly productId: string;
}

export const RestoreVersionBody = z.strictObject({ version: ReadVersion });
export type RestoreVersionBody = z.infer<typeof RestoreVersionBody>;

export const restoreVersion = createWorkflow(
    'restore-version',
    (input: RestoreVersionInput) =>
        withCatalogueLock(() => {
            const dish = when(
                'restore-dish',
                { input },
                (data) => data.input.subject === VersionSubject.Dish,
            ).then(() => restoreDish.runAsStep({ input }));
            const pack = when(
                'restore-package',
                { input },
                (data) => data.input.subject === VersionSubject.Package,
            ).then(() => restorePackage.runAsStep({ input }));
            const madeIds = writeVersion(
                transform({ input }, (data) => ({
                    person: staffIdOf(data.input.actor),
                    productIds: [data.input.productId],
                })),
            );
            const result = transform(
                { dish, input, pack },
                (data): RestoredVersion => ({
                    fields: [],
                    gone: [],
                    ...(data.dish ?? data.pack),
                    productId: data.input.productId,
                }),
            );
            logCatalogue(CatalogueWork.RestoreVersion, input, {
                fields: result.fields,
                subject: input.productId,
                versionIds: madeIds,
            });
            return new WorkflowResponse(result);
        }),
);

export async function startRestoring(
    scope: MedusaContainer,
    person: StaffPerson,
    earlierVersion: string,
    { version }: RestoreVersionBody,
): Promise<RestoredVersion> {
    const { productId, subject } = await readEarlierVersion(
        scope,
        earlierVersion,
    );
    return asStaff(
        scope,
        person,
        { action: StaffAction.CatalogueEdit, subject: productId },
        async (act) => {
            await requireSubject(scope, productId, subject);
            const { result } = await restoreVersion(scope).run({
                input: { ...act, earlierVersion, productId, subject, version },
            });
            return result;
        },
    );
}
