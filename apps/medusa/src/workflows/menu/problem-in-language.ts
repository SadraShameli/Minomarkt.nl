import type { MedusaContainer } from '@medusajs/framework/types';
import { Modules } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import { ShopProblem } from '@minomarkt/shared/shapes/problem';
import { DEFAULT_LOCALE, type Locale } from '@minomarkt/shared/values/locale';
import { TotalChangeSubject } from '@minomarkt/shared/values/order';
import { z } from 'zod';

import {
    type Named,
    namesInLanguage,
    readOwnLabelIds,
} from './names-in-language';

const NamedValue = z.object({ id: z.string(), name: z.string() });

const ItemsOfCart = z.array(
    z.object({ id: z.string(), product_id: z.string().nullable() }),
);

type Values = Readonly<Record<string, unknown>>;

function isValues(value: unknown): value is Values {
    return typeof value === 'object' && value !== null;
}

function namedIn(value: unknown): Named[] {
    if (!isValues(value)) {
        return [];
    }
    const named = NamedValue.safeParse(value);
    return [
        ...(named.success ? [named.data] : []),
        ...Object.values(value).flatMap(namedIn),
    ];
}

function renamed(value: unknown, names: ReadonlyMap<string, string>): unknown {
    if (Array.isArray(value)) {
        return value.map((one) => renamed(one, names));
    }
    if (!isValues(value)) {
        return value;
    }
    const named = NamedValue.safeParse(value);
    const name = named.success ? names.get(named.data.id) : undefined;
    return {
        ...Object.fromEntries(
            Object.entries(value).map(([key, inside]) => [
                key,
                renamed(inside, names),
            ]),
        ),
        ...(name !== undefined && { name }),
    };
}

async function readRecordIds(
    scope: MedusaContainer,
    problem: ShopProblem,
): Promise<ReadonlyMap<string, string>> {
    if (problem.code === ProblemCode.TotalChanged) {
        const lineIds = problem.values.changes
            .filter(({ subject }) => subject === TotalChangeSubject.Line)
            .map(({ id }) => id);
        const items = ItemsOfCart.parse(
            lineIds.length === 0
                ? []
                : await scope
                      .resolve(Modules.CART)
                      .listLineItems(
                          { id: lineIds },
                          { select: ['id', 'product_id'], withDeleted: true },
                      ),
        );
        return new Map(
            items.flatMap(({ id, product_id }) =>
                product_id === null ? [] : [[id, product_id] as const],
            ),
        );
    }
    const { choice, dish } = {
        choice: null,
        dish: null,
        ...problem.values,
    };
    if (choice === null) {
        return new Map();
    }
    const labelIdOf = await readOwnLabelIds(scope, [
        { choiceId: choice.id, dishId: dish.id },
    ]);
    return new Map([[choice.id, labelIdOf(dish.id, choice.id)]]);
}

export function restoreProblemNames(
    problem: ShopProblem,
    names: ReadonlyMap<string, string>,
): ShopProblem {
    return ShopProblem.parse({
        code: problem.code,
        values: renamed(problem.values, names),
    });
}

export async function problemInLanguage(
    scope: MedusaContainer,
    language: Locale,
    problem: ShopProblem,
): Promise<ShopProblem> {
    const named = language === DEFAULT_LOCALE ? [] : namedIn(problem.values);
    if (named.length === 0) {
        return problem;
    }
    const recordIds = await readRecordIds(scope, problem);
    const names = await namesInLanguage(
        scope,
        language,
        named.map(({ id, name }) => ({ id: recordIds.get(id) ?? id, name })),
    );
    return restoreProblemNames(
        problem,
        new Map(named.map(({ id, name }, at) => [id, names[at] ?? name])),
    );
}
