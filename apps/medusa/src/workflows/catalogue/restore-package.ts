import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import { VersionSubject } from '@minomarkt/shared/values/catalogue';

import { allInOrder } from '~/lib/do-each';
import { throwProblem } from '~/lib/problem';

import { findGoneDishes } from './gone-parts';
import { photosOfNow, squarePhotoOfNow } from './photos-of-now';
import { onlyLater } from './product-fields';
import { readEarlierVersion, requireSameVersion } from './read-version';
import type { RestoredParts, RestorePart } from './staff-work';
import { type PackagePlan, planPackage, writePackage } from './write-package';
import { readPackageContent } from './write-version';

const planPackageRestore = createStep(
    'plan-package-restore',
    async (
        { earlierVersion, productId, version }: RestorePart,
        { container },
    ) => {
        await requireSameVersion(container, productId, version);
        const [{ content: earlier }, before] = await allInOrder([
            readEarlierVersion(container, earlierVersion),
            readPackageContent(container, productId),
        ]);
        if (earlier.subject !== VersionSubject.Package) {
            throwProblem(ProblemCode.NotFound, {});
        }
        const details = earlier.details ?? before.details;
        const [gone, now, square] = await Promise.all([
            findGoneDishes(
                container,
                earlier.items.map(({ product_id }) => product_id),
            ),
            photosOfNow(earlier.photos, before.photos),
            squarePhotoOfNow(details.square_photo, before.details.square_photo),
        ]);
        const goneIds = new Set(gone.map(({ id }) => id));
        const plan: PackagePlan = await planPackage(
            container,
            productId,
            before,
            {
                ...earlier,
                details: {
                    ...details,
                    publish_at: onlyLater(details.publish_at),
                    square_photo: square.photo,
                },
                items: earlier.items.filter(
                    ({ product_id }) => !goneIds.has(product_id),
                ),
                photos: now.photos,
            },
        );
        return new StepResponse({
            gone: [...gone, ...now.gone, ...square.gone],
            plan,
        });
    },
);

export const restorePackage = createWorkflow(
    'restore-package-version',
    (input: RestorePart) => {
        const planned = planPackageRestore(input);
        writePackage(planned.plan);
        return new WorkflowResponse(
            transform({ planned }, (data): RestoredParts => ({
                fields: data.planned.plan.fields,
                gone: data.planned.gone,
            })),
        );
    },
);
