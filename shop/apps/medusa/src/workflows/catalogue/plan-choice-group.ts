import type { MedusaContainer } from '@medusajs/framework/types';
import { generateEntityId, Modules } from '@medusajs/framework/utils';
import { toEuros } from '@minomarkt/money';
import { ProblemCode } from '@minomarkt/shared/problems';
import { TermKind } from '@minomarkt/shared/values/catalogue';

import { HiddenProduct } from '../../lib/hidden-products.ts';
import { throwProblem } from '../../lib/problem.ts';
import { CHOICES_MODULE } from '../../modules/choices/index.ts';
import type { ChoicesService } from '../../modules/choices/service.ts';
import { DISH_MODULE } from '../../modules/dish/index.ts';
import type { DishService } from '../../modules/dish/service.ts';
import {
    checkAmounts,
    checkCondition,
    checkRemovedChoices,
    withFixedMaximum,
} from './choice-group-rules.ts';
import { refuseField } from './product-fields.ts';
import {
    readKnownGroups,
    readStoredGroup,
    type StoredChoice,
    type StoredGroup,
} from './read/read-choice-groups.ts';
import type { ChoiceGroupInput, ChoiceInput } from './schemas.ts';
import { requireSameState } from './state-of.ts';

export const CHOICE_OPTION = 'Keuze';

const CURRENCY = 'eur';

interface TermLink {
    readonly [CHOICES_MODULE]: { choice_id: string };
    readonly [DISH_MODULE]: { dish_term_id: string };
}

export interface GroupRow {
    readonly help_text: string | null;
    readonly id: string;
    readonly kind: ChoiceGroupInput['kind'];
    readonly maximum: number;
    readonly minimum: number;
    readonly position: number;
    readonly required: boolean;
    readonly shown_when_choice_ids: string[];
    readonly shown_when_group_id: string | null;
    readonly staff_name: string;
    readonly title: string;
}

export interface ChoiceRowPlan {
    readonly id: string;
    readonly isNew: boolean;
    readonly label: string;
    readonly position: number;
    readonly preselected: boolean;
    readonly short_text: string | null;
    readonly state: {
        readonly available: boolean;
        readonly off_by: string | null;
        readonly off_until: null;
    } | null;
    readonly variant_id: string | null;
}

interface NewVariant {
    readonly manage_inventory: false;
    readonly options: Record<string, string>;
    readonly prices: { amount: number; currency_code: string }[];
    readonly product_id: string;
    readonly title: string;
}

interface VariantUpdate {
    readonly id: string;
    readonly prices?: NewVariant['prices'];
    readonly title: string;
}

export interface ChoiceGroupPlan {
    readonly addedTerms: TermLink[];
    readonly choices: readonly ChoiceRowPlan[];
    readonly droppedVariantIds: readonly string[];
    readonly fields: readonly string[];
    readonly group: GroupRow;
    readonly isNew: boolean;
    readonly newChoiceIds: readonly string[];
    readonly newVariants: NewVariant[];
    readonly optionId: string;
    readonly productId: string;
    readonly removedIds: readonly string[];
    readonly removedTerms: TermLink[];
    readonly stock: readonly {
        readonly choiceId: string;
        readonly name: string;
        readonly seen: number | null;
        readonly stock: number | null;
        readonly variantId: string | null;
    }[];
    readonly variantUpdates: VariantUpdate[];
}

interface ChoiceTerms {
    readonly allergen_ids: readonly string[];
    readonly ingredient_id: string | null;
}

function priceOf(cents: number): NewVariant['prices'] {
    return [{ amount: Number(toEuros(cents)), currency_code: CURRENCY }];
}

function termIdsOf({
    allergen_ids,
    ingredient_id,
}: ChoiceTerms): string[] {
    return ingredient_id === null
        ? [...allergen_ids]
        : [...allergen_ids, ingredient_id];
}

function linksOf(choiceId: string, termIds: readonly string[]): TermLink[] {
    return termIds.map((termId) => ({
        [CHOICES_MODULE]: { choice_id: choiceId },
        [DISH_MODULE]: { dish_term_id: termId },
    }));
}

async function requireTerms(
    scope: MedusaContainer,
    { choices }: ChoiceGroupInput,
): Promise<void> {
    const wanted = [...new Set(choices.flatMap(termIdsOf))];
    if (wanted.length === 0) {
        return;
    }
    const terms = await scope
        .resolve<DishService>(DISH_MODULE)
        .listDishTerms({ id: wanted }, { select: ['id', 'kind'] });
    const isKind = (id: string, kind: TermKind): boolean =>
        terms.some((term) => term.id === id && term.kind === kind);
    for (const { allergen_ids, ingredient_id } of choices) {
        if (!allergen_ids.every((id) => isKind(id, TermKind.Allergen))) {
            refuseField('choices.allergen_ids');
        }
        if (
            ingredient_id !== null &&
            !isKind(ingredient_id, TermKind.Ingredient)
        ) {
            refuseField('choices.ingredient_id');
        }
    }
}

export async function readChoiceProduct(
    scope: MedusaContainer,
): Promise<Pick<ChoiceGroupPlan, 'optionId' | 'productId'>> {
    const [product] = await scope
        .resolve(Modules.PRODUCT)
        .listProducts(
            { handle: HiddenProduct.Choices },
            { relations: ['options'], take: 1 },
        );
    const option = product?.options.find(({ title }) => title === CHOICE_OPTION);
    if (!product || !option) {
        throw new Error('The shop has no product for the prices of choices.');
    }
    return { optionId: option.id, productId: product.id };
}

export async function ownVariantsOfChoices(
    scope: MedusaContainer,
    choiceIds: readonly string[],
): Promise<string[]> {
    if (choiceIds.length === 0) {
        return [];
    }
    const rows = await scope
        .resolve<ChoicesService>(CHOICES_MODULE)
        .listDishChoices({ choice_id: [...choiceIds] });
    return rows.flatMap(({ variant_id }) => variant_id ?? []);
}

function newState(
    { available }: ChoiceInput,
    stored: StoredChoice | undefined,
    person: string | null,
): ChoiceRowPlan['state'] {
    return available === (stored?.available ?? true)
        ? null
        : {
              available,
              off_by: available ? null : person,
              off_until: null,
          };
}

function toGroupRow(
    id: string,
    position: number,
    group: Omit<StoredGroup, 'choices' | 'id' | 'position'>,
): GroupRow {
    return {
        help_text: group.help_text,
        id,
        kind: group.kind,
        maximum: group.maximum,
        minimum: group.minimum,
        position,
        required: group.required,
        shown_when_choice_ids: [...(group.shown_when?.choice_ids ?? [])],
        shown_when_group_id: group.shown_when?.group_id ?? null,
        staff_name: group.staff_name,
        title: group.title,
    };
}

function changedParts(
    before: StoredGroup | null,
    group: GroupRow,
    plan: Pick<
        ChoiceGroupPlan,
        | 'addedTerms'
        | 'choices'
        | 'newChoiceIds'
        | 'removedIds'
        | 'removedTerms'
        | 'stock'
        | 'variantUpdates'
    >,
): string[] {
    const old = before && toGroupRow(before.id, before.position, before);
    const fields = Object.entries(group)
        .filter(
            ([field, value]) =>
                JSON.stringify(value) !==
                JSON.stringify(old?.[field as keyof GroupRow]),
        )
        .map(([field]) => field);
    const hasNewRows = plan.choices.some(
        ({ id, label, position, preselected, short_text, state }) => {
            const place =
                before?.choices.findIndex((choice) => choice.id === id) ?? -1;
            const known = before?.choices[place];
            return (
                known === undefined ||
                state !== null ||
                place !== position ||
                known.label !== label ||
                known.preselected !== preselected ||
                known.short_text !== short_text
            );
        },
    );
    const hasNewChoices =
        hasNewRows ||
        plan.addedTerms.length > 0 ||
        plan.removedIds.length > 0 ||
        plan.removedTerms.length > 0 ||
        plan.stock.length > 0 ||
        plan.variantUpdates.some(({ prices }) => prices !== undefined);
    return hasNewChoices ? [...fields, 'choices'] : fields;
}

export async function planChoiceGroup(
    scope: MedusaContainer,
    {
        groupId,
        person,
        state,
        wanted,
    }: {
        readonly groupId: string | null;
        readonly person: string | null;
        readonly state: string | null;
        readonly wanted: ChoiceGroupInput;
    },
): Promise<ChoiceGroupPlan> {
    const before =
        groupId === null ? null : await readStoredGroup(scope, groupId);
    if (before) {
        requireSameState(before, state);
    }
    const input = withFixedMaximum(wanted);
    const known = await readKnownGroups(scope);
    const id = groupId ?? generateEntityId(undefined, 'chgroup');
    checkAmounts(input);
    checkCondition({ id, name: input.staff_name }, input.shown_when, known);
    await requireTerms(scope, input);

    const stored = new Map(
        before?.choices.map((choice) => [choice.id, choice]),
    );
    const keptIds = input.choices.flatMap((choice) => choice.id ?? []);
    if (
        new Set(keptIds).size !== keptIds.length ||
        keptIds.some((choiceId) => !stored.has(choiceId))
    ) {
        throwProblem(ProblemCode.NotFound, {});
    }
    const removedIds = [...stored.keys()].filter(
        (choiceId) => !keptIds.includes(choiceId),
    );
    checkRemovedChoices(
        id,
        removedIds,
        known.filter((group) => group.id !== id),
    );

    const product = await readChoiceProduct(scope);
    const choices = input.choices.map((choice, position) => ({
        choice,
        id: choice.id ?? generateEntityId(undefined, 'choice'),
        position,
        stored: stored.get(choice.id ?? ''),
    }));
    const added = choices.filter((one) => one.stored === undefined);
    const rows = choices.map((one): ChoiceRowPlan => ({
        id: one.id,
        isNew: one.stored === undefined,
        label: one.choice.label,
        position: one.position,
        preselected: one.choice.preselected,
        short_text: one.choice.short_text,
        state: newState(one.choice, one.stored, person),
        variant_id: one.stored?.variant_id ?? null,
    }));
    const group = toGroupRow(
        id,
        input.position ?? before?.position ?? known.length,
        input,
    );
    const changes = {
        addedTerms: choices.flatMap((one) => {
            const old = one.stored ? termIdsOf(one.stored) : [];
            return linksOf(
                one.id,
                termIdsOf(one.choice).filter((termId) => !old.includes(termId)),
            );
        }),
        choices: rows,
        newChoiceIds: added.map((one) => one.id),
        removedIds,
        removedTerms: choices.flatMap((one) => {
            const now = termIdsOf(one.choice);
            const old = one.stored ? termIdsOf(one.stored) : [];
            return linksOf(
                one.id,
                old.filter((termId) => !now.includes(termId)),
            );
        }),
        stock: choices.flatMap(({ choice, id: choiceId, stored: old }) =>
            choice.stock === undefined
                ? []
                : [
                      {
                          choiceId,
                          name: choice.label,
                          seen: choice.seen_stock ?? null,
                          stock: choice.stock,
                          variantId: old?.variant_id ?? null,
                      },
                  ],
        ),
        variantUpdates: choices.flatMap(
            ({ choice, stored: old }): VariantUpdate[] => {
                const isPriced = old?.price_cents === choice.price_cents;
                return old === undefined ||
                    (isPriced && old.label === choice.label)
                    ? []
                    : [
                          {
                              id: old.variant_id,
                              ...(isPriced
                                  ? {}
                                  : { prices: priceOf(choice.price_cents) }),
                              title: choice.label,
                          },
                      ];
            },
        ),
    };
    return {
        ...changes,
        ...product,
        droppedVariantIds: [
            ...removedIds.flatMap(
                (choiceId) => stored.get(choiceId)?.variant_id ?? [],
            ),
            ...(await ownVariantsOfChoices(scope, removedIds)),
        ],
        fields: changedParts(before, group, changes),
        group,
        isNew: before === null,
        newVariants: added.map(({ choice, id: choiceId }) => ({
            manage_inventory: false,
            options: { [CHOICE_OPTION]: choiceId },
            prices: priceOf(choice.price_cents),
            product_id: product.productId,
            title: choice.label,
        })),
    };
}
