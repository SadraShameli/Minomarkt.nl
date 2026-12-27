import { isDeepStrictEqual } from 'node:util';

import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { NamedPerson } from '@minomarkt/shared/shapes/staff';
import type { VersionSubject } from '@minomarkt/shared/values/catalogue';

import { throwProblem } from '~/lib/problem';
import { DISH_MODULE } from '~/modules/dish/index';
import type { DishService } from '~/modules/dish/service';
import { readPeople } from '~/workflows/settings/read/owner-settings';

import { VersionContent } from './write-version';

export const KEPT_VERSIONS = 50;

const NEWEST_FIRST = { number: 'DESC' } as const;

export interface CatalogueVersionForOwner {
    readonly fields: readonly string[];
    readonly id: string;
    readonly number: number;
    readonly person: NamedPerson | null;
    readonly time: string;
}

export interface EarlierVersion {
    readonly content: VersionContent;
    readonly productId: string;
    readonly subject: VersionSubject;
}

function flatten({
    details,
    ...content
}: VersionContent): Map<string, unknown> {
    return new Map([
        ...Object.entries(content),
        ...Object.entries(details ?? {}).map(
            ([field, value]): [string, unknown] => [`details.${field}`, value],
        ),
    ]);
}

export function changedFields(
    before: VersionContent,
    after: VersionContent,
): string[] {
    const old = flatten(before);
    const now = flatten(after);
    return [...new Set([...old.keys(), ...now.keys()])].filter(
        (field) => !isDeepStrictEqual(old.get(field), now.get(field)),
    );
}

export async function readLastVersionId(
    scope: MedusaContainer,
    productId: string,
): Promise<string | null> {
    const [last] = await scope
        .resolve<DishService>(DISH_MODULE)
        .listCatalogueVersions(
            { product_id: productId },
            { order: NEWEST_FIRST, select: ['id'], take: 1 },
        );
    return last?.id ?? null;
}

export async function requireSameVersion(
    scope: MedusaContainer,
    productId: string,
    seen: string | null,
): Promise<void> {
    const [last] = await scope
        .resolve<DishService>(DISH_MODULE)
        .listCatalogueVersions(
            { product_id: productId },
            {
                order: NEWEST_FIRST,
                select: ['id', 'person', 'saved_at'],
                take: 1,
            },
        );
    if ((last?.id ?? null) === seen) {
        return;
    }
    const people = await readPeople(scope, [last?.person ?? null]);
    throwProblem(ProblemCode.ChangedMeanwhile, {
        at: last ? new Date(last.saved_at).toISOString() : null,
        person: people.get(last?.person ?? '')?.name ?? null,
        start: null,
        state: null,
    });
}

export async function readEarlierVersion(
    scope: MedusaContainer,
    id: string,
): Promise<EarlierVersion> {
    const [row] = await scope
        .resolve<DishService>(DISH_MODULE)
        .listCatalogueVersions({ id }, { take: 1 });
    return row
        ? {
              content: VersionContent.parse(row.content),
              productId: row.product_id,
              subject: row.subject,
          }
        : throwProblem(ProblemCode.NotFound, {});
}

export async function readVersions(
    scope: MedusaContainer,
    productId: string,
): Promise<CatalogueVersionForOwner[]> {
    const rows = await scope
        .resolve<DishService>(DISH_MODULE)
        .listCatalogueVersions(
            { product_id: productId },
            { order: NEWEST_FIRST, take: KEPT_VERSIONS },
        );
    const people = await readPeople(
        scope,
        rows.map(({ person }) => person),
    );
    const contents = rows.map(({ content }) => VersionContent.parse(content));
    return rows.map(({ id, number, person, saved_at }, place) => {
        const content = contents[place];
        const before = contents[place + 1];
        return {
            fields: content && before ? changedFields(before, content) : [],
            id,
            number,
            person: people.get(person ?? '') ?? null,
            time: new Date(saved_at).toISOString(),
        };
    });
}
