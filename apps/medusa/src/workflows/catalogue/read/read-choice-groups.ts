import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import { ContainerRegistrationKeys, Modules } from '@medusajs/framework/utils';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { NamedPerson } from '@minomarkt/shared/shapes/staff';
import { type ChoiceKind, TermKind } from '@minomarkt/shared/values/catalogue';
import { z } from 'zod';

import { throwProblem } from '~/lib/problem';
import { CHOICES_MODULE } from '~/modules/choices/index';
import type { Choice } from '~/modules/choices/models/choice';
import type { ChoiceGroup } from '~/modules/choices/models/choice-group';
import type { ChoicesService } from '~/modules/choices/service';
import type { KnownGroup } from '~/workflows/catalogue/choice-group-rules';
import { stateOf } from '~/workflows/catalogue/state-of';
import {
    countedStock,
    readVariantStock,
    type VariantStock,
} from '~/workflows/catalogue/variant-stock';
import {
    type PriceOfVariant,
    readMedusaPrices,
} from '~/workflows/catalogue/write-price-change';

type GroupRow = InferTypeOf<typeof ChoiceGroup>;
type ChoiceRow = InferTypeOf<typeof Choice>;

const ChoiceTerms = z.array(
    z.object({
        dish_terms: z
            .array(
                z.object({ id: z.string(), kind: z.enum(TermKind) }).nullable(),
            )
            .nullish()
            .transform((terms) =>
                (terms ?? []).filter((term) => term !== null),
            ),
        id: z.string(),
    }),
);

export interface StoredChoice {
    readonly allergen_ids: readonly string[];
    readonly available: boolean;
    readonly id: string;
    readonly ingredient_id: string | null;
    readonly label: string;
    readonly off_until: string | null;
    readonly preselected: boolean;
    readonly price_cents: number | null;
    readonly short_text: string | null;
    readonly variant_id: string;
}

export interface StoredGroup {
    readonly choices: readonly StoredChoice[];
    readonly help_text: string | null;
    readonly id: string;
    readonly kind: ChoiceKind;
    readonly maximum: number;
    readonly minimum: number;
    readonly position: number;
    readonly required: boolean;
    readonly shown_when: {
        readonly choice_ids: readonly string[];
        readonly group_id: string;
    } | null;
    readonly staff_name: string;
    readonly title: string;
}

export interface ChoiceGroupForOwner extends Omit<StoredGroup, 'choices'> {
    readonly choices: readonly (StoredChoice & {
        readonly held: number;
        readonly stock: number | null;
    })[];
    readonly dishes: readonly NamedPerson[];
    readonly state: string;
}

export interface ListedGroup {
    readonly dishCount: number;
    readonly id: string;
    readonly labels: readonly string[];
    readonly position: number;
    readonly staffName: string;
    readonly title: string;
}

async function readTermsOfChoices(
    scope: MedusaContainer,
    choiceIds: readonly string[],
): Promise<z.infer<typeof ChoiceTerms>> {
    const { data } = await scope
        .resolve(ContainerRegistrationKeys.QUERY)
        .graph({
            entity: 'choice',
            fields: ['id', 'dish_terms.id', 'dish_terms.kind'],
            filters: { id: [...choiceIds] },
        });
    return ChoiceTerms.parse(data);
}

function toStoredChoice(
    row: ChoiceRow,
    terms: z.infer<typeof ChoiceTerms>,
    prices: ReadonlyMap<string, PriceOfVariant>,
): StoredChoice {
    const linked = terms.find(({ id }) => id === row.id)?.dish_terms ?? [];
    return {
        allergen_ids: linked
            .filter(({ kind }) => kind === TermKind.Allergen)
            .map(({ id }) => id)
            .toSorted(),
        available: row.available,
        id: row.id,
        ingredient_id:
            linked.find(({ kind }) => kind === TermKind.Ingredient)?.id ?? null,
        label: row.label,
        off_until:
            row.off_until === null
                ? null
                : new Date(row.off_until).toISOString(),
        preselected: row.preselected,
        price_cents: prices.get(row.variant_id)?.priceCents ?? null,
        short_text: row.short_text,
        variant_id: row.variant_id,
    };
}

function shownWhenOf(row: GroupRow): StoredGroup['shown_when'] {
    return row.shown_when_group_id === null
        ? null
        : {
              choice_ids: row.shown_when_choice_ids,
              group_id: row.shown_when_group_id,
          };
}

function choicesOf(scope: MedusaContainer): ChoicesService {
    return scope.resolve<ChoicesService>(CHOICES_MODULE);
}

export async function readStoredGroup(
    scope: MedusaContainer,
    groupId: string,
): Promise<StoredGroup> {
    const service = choicesOf(scope);
    const [row] = await service.listChoiceGroups({ id: groupId });
    if (!row) {
        return throwProblem(ProblemCode.NotFound, {});
    }
    const rows = await service.listChoices(
        { group_id: groupId },
        { order: { position: 'ASC', id: 'ASC' } },
    );
    const [terms, prices] = await Promise.all([
        readTermsOfChoices(
            scope,
            rows.map(({ id }) => id),
        ),
        readMedusaPrices(
            scope,
            rows.map(({ variant_id }) => variant_id),
            new Date(),
        ),
    ]);
    return {
        choices: rows.map((choice) => toStoredChoice(choice, terms, prices)),
        help_text: row.help_text,
        id: row.id,
        kind: row.kind,
        maximum: row.maximum,
        minimum: row.minimum,
        position: row.position,
        required: row.required,
        shown_when: shownWhenOf(row),
        staff_name: row.staff_name,
        title: row.title,
    };
}

export async function readKnownGroups(
    scope: MedusaContainer,
): Promise<KnownGroup[]> {
    const service = choicesOf(scope);
    const [groups, choices] = await Promise.all([
        service.listChoiceGroups({}),
        service.listChoices({}, { select: ['id', 'group_id'] }),
    ]);
    return groups.map((row) => ({
        choiceIds: choices
            .filter(({ group_id }) => group_id === row.id)
            .map(({ id }) => id),
        id: row.id,
        name: row.staff_name,
        shownWhen:
            row.shown_when_group_id === null
                ? null
                : {
                      choiceIds: row.shown_when_choice_ids,
                      groupId: row.shown_when_group_id,
                  },
    }));
}

export async function readDishesOfGroup(
    scope: MedusaContainer,
    groupId: string,
): Promise<NamedPerson[]> {
    const rows = await choicesOf(scope).listDishChoiceGroups({
        group_id: groupId,
    });
    if (rows.length === 0) {
        return [];
    }
    const dishes = await scope
        .resolve(Modules.PRODUCT)
        .listProducts(
            { id: rows.map(({ product_id }) => product_id) },
            { select: ['id', 'title'], take: null },
        );
    return dishes
        .map(({ id, title }) => ({ id, name: title }))
        .toSorted((one, other) => one.name.localeCompare(other.name, 'nl'));
}

function withStock(
    choice: StoredChoice,
    stock: ReadonlyMap<string, VariantStock>,
) {
    const counted = stock.get(choice.variant_id);
    return {
        ...choice,
        held: counted?.held ?? 0,
        stock: countedStock(counted),
    };
}

export async function readChoiceGroup(
    scope: MedusaContainer,
    groupId: string,
): Promise<ChoiceGroupForOwner> {
    const group = await readStoredGroup(scope, groupId);
    const [dishes, stock] = await Promise.all([
        readDishesOfGroup(scope, groupId),
        readVariantStock(
            scope,
            group.choices.map(({ variant_id }) => variant_id),
        ),
    ]);
    return {
        ...group,
        choices: group.choices.map((choice) => withStock(choice, stock)),
        dishes,
        state: stateOf(group),
    };
}

export async function readChoiceGroupList(
    scope: MedusaContainer,
): Promise<ListedGroup[]> {
    const service = choicesOf(scope);
    const [groups, choices, links] = await Promise.all([
        service.listChoiceGroups(
            {},
            { order: { position: 'ASC', staff_name: 'ASC' } },
        ),
        service.listChoices({}, { order: { position: 'ASC', id: 'ASC' } }),
        service.listDishChoiceGroups({}),
    ]);
    const dishIds = [...new Set(links.map(({ product_id }) => product_id))];
    const dishes = await scope
        .resolve(Modules.PRODUCT)
        .listProducts({ id: dishIds }, { select: ['id'], take: null });
    const known = new Set(dishes.map(({ id }) => id));
    return groups.map(({ id, position, staff_name, title }) => ({
        dishCount: links.filter(
            ({ group_id, product_id }) =>
                group_id === id && known.has(product_id),
        ).length,
        id,
        labels: choices
            .filter(({ group_id }) => group_id === id)
            .map(({ label }) => label),
        position,
        staffName: staff_name,
        title,
    }));
}
