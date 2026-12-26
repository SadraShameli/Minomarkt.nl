import type { MedusaContainer } from '@medusajs/framework/types';
import {
    createWorkflow,
    transform,
    when,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { VersionSubject } from '@minomarkt/shared/values/catalogue';
import { Channel } from '@minomarkt/shared/values/people';
import {
    ActionResult,
    StaffAction,
} from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { withCatalogueLock } from '../../lib/locks.ts';
import { throwProblem } from '../../lib/problem.ts';
import {
    askConfirmation,
    useConfirmation,
} from '../../modules/staff/access/confirm.ts';
import { logAction } from '../access/log-action.ts';
import { requireSubject } from './dish-variant.ts';
import { findGoneOfDish, withoutGone } from './gone-parts.ts';
import { asksAboutAllergens, UNCHECKED_ALLERGENS } from './may-publish.ts';
import { readEarlierVersion } from './read-version.ts';
import { restoreDish } from './restore-dish.ts';
import { restorePackage } from './restore-package.ts';
import { type Confirmed, ReadVersion } from './schemas.ts';
import {
    asStaff,
    type CatalogueAct,
    CatalogueWork,
    type RestoredParts,
    type RestorePart,
    staffIdOf,
} from './staff-work.ts';
import { readDishContent, writeVersion } from './write-version.ts';

export interface RestoreVersionInput extends CatalogueAct, RestorePart {
    readonly subject: VersionSubject;
}

export interface RestoredVersion extends RestoredParts {
    readonly productId: string;
}

export const RestoreVersionBody = z.strictObject({ version: ReadVersion });
export type RestoreVersionBody =
    | Confirmed
    | z.infer<typeof RestoreVersionBody>;

const RestoreQuestion = z.object({
    earlierVersion: z.string(),
    version: ReadVersion,
});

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
            logAction(
                transform({ input, madeIds, result }, (data) => ({
                    action: StaffAction.CatalogueEdit,
                    channel: data.input.channel,
                    details: {
                        fields: [...data.result.fields],
                        versionId: data.madeIds[0],
                        work: CatalogueWork.RestoreVersion,
                    },
                    key: data.input.key,
                    person: data.input.actor,
                    result: ActionResult.Done,
                    subject: data.input.productId,
                })),
            );
            return new WorkflowResponse(result);
        }),
);

async function readQuestion(
    scope: MedusaContainer,
    person: StaffPerson,
    earlierVersion: string,
    body: RestoreVersionBody,
): Promise<z.infer<typeof RestoreQuestion>> {
    if (!('confirmation' in body)) {
        return { earlierVersion, version: body.version };
    }
    const question = RestoreQuestion.parse(
        await useConfirmation(scope, person, body.confirmation, {
            action: StaffAction.CatalogueEdit,
            channel: Channel.Dashboard,
        }),
    );
    return question.earlierVersion === earlierVersion
        ? question
        : throwProblem(ProblemCode.NotFound, {});
}

export async function startRestoring(
    scope: MedusaContainer,
    person: StaffPerson,
    earlierVersion: string,
    body: RestoreVersionBody,
): Promise<RestoredVersion> {
    const question = await readQuestion(scope, person, earlierVersion, body);
    const { content, productId, subject } = await readEarlierVersion(
        scope,
        earlierVersion,
    );
    return asStaff(
        scope,
        person,
        { action: StaffAction.CatalogueEdit, subject: productId },
        async (act) => {
            await requireSubject(scope, productId, subject);
            if (
                !('confirmation' in body) &&
                content.subject === VersionSubject.Dish &&
                asksAboutAllergens(
                    await readDishContent(scope, productId),
                    withoutGone(
                        content,
                        await findGoneOfDish(scope, content),
                    ),
                )
            ) {
                await askConfirmation(
                    scope,
                    person,
                    StaffAction.CatalogueEdit,
                    question,
                    [UNCHECKED_ALLERGENS],
                    { subject: productId },
                );
            }
            const { result } = await restoreVersion(scope).run({
                input: { ...act, ...question, productId, subject },
            });
            return result;
        },
    );
}
