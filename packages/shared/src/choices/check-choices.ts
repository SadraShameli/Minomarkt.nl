import { ProblemCode } from '../problems.ts';
import type { Dish } from '../shapes/catalogue.ts';
import type {
    Choice,
    ChoiceAnswers,
    ChoiceGroup,
    LineChoices,
} from '../shapes/choices.ts';
import type { ShopProblem } from '../shapes/problem.ts';
import { ChoiceKind } from '../values/catalogue.ts';
import { answersOf, visibleGroups } from './visible-groups.ts';

export type DishWithChoices = Pick<Dish, 'id' | 'name' | 'choiceGroups'>;

export type GroupProblem = { groupId: string; problem: ShopProblem };

export type CheckedChoices = {
    choices: LineChoices;
    problems: GroupProblem[];
};

type CheckedGroup = {
    group: ChoiceGroup;
    accepted: Choice[];
    problems: ShopProblem[];
};

export function choicePriceCents(
    groupPriceCents: number,
    dishPriceCents: number | null,
): number {
    return dishPriceCents ?? groupPriceCents;
}

function amountProblem(
    dish: DishWithChoices,
    group: ChoiceGroup,
    count: number,
): ShopProblem | null {
    const values = {
        dish: { id: dish.id, name: dish.name },
        group: { id: group.id, name: group.title },
    };

    if (count === 0) {
        return group.required
            ? { code: ProblemCode.ChoiceRequired, values }
            : null;
    }
    if (count < group.minimum) {
        return {
            code: ProblemCode.ChoiceTooFew,
            values: { ...values, minimum: group.minimum },
        };
    }
    if (group.maximum > 0 && count > group.maximum) {
        return {
            code: ProblemCode.ChoiceTooMany,
            values: { ...values, maximum: group.maximum },
        };
    }

    return null;
}

function choiceProblem(
    dish: DishWithChoices,
    group: ChoiceGroup,
    choiceId: string,
    allergenIdsToAvoid: readonly string[],
): ShopProblem | null {
    const choice = group.choices.find(({ id }) => id === choiceId);
    const namedDish = { id: dish.id, name: dish.name };

    if (!choice?.available) {
        return {
            code: ProblemCode.ChoiceOff,
            values: {
                dish: namedDish,
                group: { id: group.id, name: group.title },
                choice: { id: choiceId, name: choice?.label ?? '' },
            },
        };
    }

    const allergens = choice.allergens
        .filter(({ id }) => allergenIdsToAvoid.includes(id))
        .map(({ id, name }) => ({ id, name }));

    return allergens.length > 0
        ? {
              code: ProblemCode.HasYourAllergen,
              values: {
                  dish: namedDish,
                  choice: { id: choice.id, name: choice.label },
                  allergens,
              },
          }
        : null;
}

function checkGroup(
    dish: DishWithChoices,
    group: ChoiceGroup,
    answers: ChoiceAnswers,
    allergenIdsToAvoid: readonly string[],
): CheckedGroup {
    const given = answersOf(answers, group.id);
    const choiceIds =
        group.kind === ChoiceKind.Single ? given.slice(0, 1) : given;

    const wrongAmount = amountProblem(dish, group, choiceIds.length);
    if (wrongAmount !== null) {
        return { group, accepted: [], problems: [wrongAmount] };
    }

    const problems: ShopProblem[] = [];
    const acceptedIds = new Set<string>();
    for (const choiceId of choiceIds) {
        const problem = choiceProblem(
            dish,
            group,
            choiceId,
            allergenIdsToAvoid,
        );
        if (problem === null) {
            acceptedIds.add(choiceId);
        } else {
            problems.push(problem);
        }
    }

    return {
        group,
        accepted: group.choices.filter(({ id }) => acceptedIds.has(id)),
        problems,
    };
}

export function checkChoices(
    dish: DishWithChoices,
    answers: ChoiceAnswers,
    allergenIdsToAvoid: readonly string[],
): CheckedChoices {
    const checked = dish.choiceGroups.map((group) =>
        checkGroup(dish, group, answers, allergenIdsToAvoid),
    );
    const visible = new Set(
        visibleGroups(
            dish.choiceGroups,
            checked.map(({ group, accepted }) => ({
                groupId: group.id,
                choiceIds: accepted.map(({ id }) => id),
            })),
        ),
    );
    const shown = checked.filter(({ group }) => visible.has(group));

    return {
        choices: shown.flatMap(({ group, accepted }) =>
            accepted.map((choice) => ({
                groupId: group.id,
                groupTitle: group.title,
                choiceId: choice.id,
                label: choice.label,
                priceCents: choice.priceCents,
            })),
        ),
        problems: shown.flatMap(({ group, problems }) =>
            problems.map((problem) => ({ groupId: group.id, problem })),
        ),
    };
}
