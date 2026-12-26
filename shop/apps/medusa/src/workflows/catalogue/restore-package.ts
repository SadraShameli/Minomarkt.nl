import {
    createStep,
    createWorkflow,
    StepResponse,
    transform,
    WorkflowResponse,
} from '@medusajs/framework/workflows-sdk';
import { ProblemCode } from '@minomarkt/shared/problems';
import { VersionSubject } from '@minomarkt/shared/values/catalogue';

import { throwProblem } from '../../lib/problem.ts';
import { findGoneDishes } from './gone-parts.ts';
import { readEarlierVersion, requireSameVersion } from './read-version.ts';
import type { RestoredParts, RestorePart } from './staff-work.ts';
import {
    ensurePackageDetails,
    type PackagePlan,
    planPackage,
    writePackage,
} from './write-package.ts';
import { readPackageContent } from './write-version.ts';

const planPackageRestore = createStep(
    'plan-package-restore',
    async (
        { earlierVersion, productId, version }: RestorePart,
        { container },
    ) => {
        await requireSameVersion(container, productId, version);
        const { content: earlier } = await readEarlierVersion(
            container,
            earlierVersion,
        );
        if (earlier.subject !== VersionSubject.Package) {
            throwProblem(ProblemCode.NotFound, {});
        }
        const before = await readPackageContent(container, productId);
        const gone = await findGoneDishes(
            container,
            earlier.items.map(({ product_id }) => product_id),
        );
        const goneIds = new Set(gone.map(({ id }) => id));
        const plan: PackagePlan = await planPackage(
            container,
            productId,
            before,
            {
                ...earlier,
                details: earlier.details ?? before.details,
                items: earlier.items.filter(
                    ({ product_id }) => !goneIds.has(product_id),
                ),
            },
        );
        return new StepResponse({ gone, plan });
    },
);

export const restorePackage = createWorkflow(
    'restore-package-version',
    (input: RestorePart) => {
        ensurePackageDetails({ productId: input.productId });
        const planned = planPackageRestore(input);
        writePackage(planned.plan);
        return new WorkflowResponse(
            transform(
                { planned },
                (data): RestoredParts => ({
                    fields: data.planned.plan.fields,
                    gone: data.planned.gone,
                }),
            ),
        );
    },
);
