import { randomUUID } from 'node:crypto';

import type { MedusaContainer } from '@medusajs/framework/types';
import { ProductStatus } from '@medusajs/framework/utils';
import { ProblemCode, type ShopProblem } from '@minomarkt/shared/problems';
import { VersionSubject } from '@minomarkt/shared/values/catalogue';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';
import { ActorKind, Channel } from '@minomarkt/shared/values/people';

import { readProblem } from '../../lib/problem.ts';
import { DISH_MODULE } from '../../modules/dish/index.ts';
import type { DishService } from '../../modules/dish/service.ts';
import { PACKAGES_MODULE } from '../../modules/packages/index.ts';
import type { PackagesService } from '../../modules/packages/service.ts';
import { raiseAlertAlone } from '../messages/raise-alert.ts';
import { sentenceOf } from './product-guard.ts';
import { readLastVersionId } from './read-version.ts';
import { saveDish } from './save-dish.ts';
import { savePackage } from './save-package.ts';
import type { CatalogueAct } from './staff-work.ts';
import { readSubjects, type Subject } from './subjects.ts';
import {
    readDishContent,
    readPackageContent,
    type VersionContent,
} from './write-version.ts';

export const PUBLISH_JOB = 'publish-planned';

const TRIES_LATER: readonly ProblemCode[] = [
    ProblemCode.Busy,
    ProblemCode.ChangedMeanwhile,
];

const PublishResult = {
    Published: 'published',
    Refused: 'refused',
    Waiting: 'waiting',
} as const;

type PublishResult = (typeof PublishResult)[keyof typeof PublishResult];

export type PublishedPlanned = Readonly<Record<PublishResult, number>>;

async function readDue(
    scope: MedusaContainer,
    now: Date,
): Promise<Subject[]> {
    const due = { publish_at: { $lte: now } };
    const [dishes, packages] = await Promise.all([
        scope
            .resolve<DishService>(DISH_MODULE)
            .listDishDetails(due, { order: { publish_at: 'ASC' } }),
        scope
            .resolve<PackagesService>(PACKAGES_MODULE)
            .listPackageDetails(due, { order: { publish_at: 'ASC' } }),
    ]);
    const subjects = await readSubjects(
        scope,
        [...dishes, ...packages].map(({ product_id }) => product_id),
    );
    return subjects.toSorted(
        (one, other) =>
            Number(one.subject === VersionSubject.Package) -
            Number(other.subject === VersionSubject.Package),
    );
}

function readContent(
    scope: MedusaContainer,
    { productId, subject }: Subject,
): Promise<VersionContent> {
    return subject === VersionSubject.Package
        ? readPackageContent(scope, productId)
        : readDishContent(scope, productId);
}

async function publish(
    scope: MedusaContainer,
    { productId, subject }: Subject,
    version: string | null,
): Promise<void> {
    const act: CatalogueAct = {
        actor: { kind: ActorKind.System },
        channel: Channel.System,
        key: randomUUID(),
    };
    const input = {
        ...act,
        change: { status: ProductStatus.PUBLISHED } as const,
        productId,
        version,
    };
    if (subject === VersionSubject.Package) {
        await savePackage(scope).run({ input });
    } else {
        await saveDish(scope).run({ input });
    }
}

async function tellRefused(
    scope: MedusaContainer,
    { productId, subject }: Subject,
    { name, plannedAt }: { name: string; plannedAt: string },
    problem: ShopProblem,
    now: Date,
): Promise<void> {
    await raiseAlertAlone(scope).run({
        input: {
            kind: AlertKind.JobFailed,
            subject: { event: plannedAt, id: productId, type: subject },
            values: {
                failedAt: now.toISOString(),
                job: PUBLISH_JOB,
                part: `${name}. ${sentenceOf(problem)}`,
            },
        },
    });
}

async function publishOne(
    scope: MedusaContainer,
    subject: Subject,
    now: Date,
): Promise<PublishResult> {
    const version = await readLastVersionId(scope, subject.productId);
    const { details, title: name } = await readContent(scope, subject);
    const plannedAt = details?.publish_at ?? null;
    if (plannedAt === null || new Date(plannedAt) > now) {
        return PublishResult.Waiting;
    }
    try {
        await publish(scope, subject, version);
        return PublishResult.Published;
    } catch (error) {
        const problem = readProblem(error);
        if (problem === null) {
            throw error;
        }
        if (TRIES_LATER.includes(problem.code)) {
            return PublishResult.Waiting;
        }
        await tellRefused(scope, subject, { name, plannedAt }, problem, now);
        return PublishResult.Refused;
    }
}

export async function publishPlanned(
    scope: MedusaContainer,
    now: Date = new Date(),
): Promise<PublishedPlanned> {
    const counts = {
        [PublishResult.Published]: 0,
        [PublishResult.Refused]: 0,
        [PublishResult.Waiting]: 0,
    };
    const faults: unknown[] = [];
    for (const subject of await readDue(scope, now)) {
        try {
            counts[await publishOne(scope, subject, now)] += 1;
        } catch (fault) {
            faults.push(fault);
        }
    }
    if (faults.length > 0) {
        throw new AggregateError(faults, 'Not every plan was carried out');
    }
    return counts;
}
