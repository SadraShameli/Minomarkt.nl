import {
    checkChoices,
    type DishWithChoices,
    type GroupProblem,
} from '@minomarkt/shared/choices/check-choices';
import {
    answersOf,
    visibleGroups,
} from '@minomarkt/shared/choices/visible-groups';
import { ProblemCode } from '@minomarkt/shared/problems';
import type { Id } from '@minomarkt/shared/shapes/basics';
import type {
    Choice,
    ChoiceAnswers,
    ChoiceGroup,
    LineChoices,
    Term,
} from '@minomarkt/shared/shapes/choices';
import { ChoiceKind } from '@minomarkt/shared/values/catalogue';

export interface ChoiceState {
    readonly answers: ChoiceAnswers;
    readonly isLostSeen: boolean;
    readonly lostGroupIds: readonly Id[];
    readonly problems: readonly GroupProblem[];
}

export interface CheckedState {
    readonly state: ChoiceState;
    readonly wrongGroupId: Id | null;
}

type AvoidedIds = readonly Id[];

export function conflictsOfChoice(
    { allergens }: Choice,
    avoidedIds: AvoidedIds,
): Term[] {
    return allergens.filter(({ id }) => avoidedIds.includes(id));
}

function canBeChosen(choice: Choice, avoidedIds: AvoidedIds): boolean {
    return (
        choice.available && conflictsOfChoice(choice, avoidedIds).length === 0
    );
}

function possibleChoices(
    { choices }: ChoiceGroup,
    avoidedIds: AvoidedIds,
): Choice[] {
    return choices.filter((choice) => canBeChosen(choice, avoidedIds));
}

function needsAnswer({ kind, required }: ChoiceGroup): boolean {
    return required && kind === ChoiceKind.Single;
}

function startAnswerOf(group: ChoiceGroup, avoidedIds: AvoidedIds): Id[] {
    const possible = possibleChoices(group, avoidedIds);
    const starting = possible.filter(({ startAnswer }) => startAnswer);
    const chosen =
        starting.length === 0 && needsAnswer(group)
            ? possible.slice(0, 1)
            : starting;
    return chosen.map(({ id }) => id);
}

function settleAnswers(
    { choiceGroups }: DishWithChoices,
    answers: ChoiceAnswers,
    avoidedIds: AvoidedIds,
): ChoiceAnswers {
    let settled = answers;
    let isSettled = false;
    while (!isSettled) {
        const before = settled;
        settled = visibleGroups(choiceGroups, before).map(
            (group) =>
                before.find(({ groupId }) => groupId === group.id) ?? {
                    groupId: group.id,
                    choiceIds: startAnswerOf(group, avoidedIds),
                },
        );
        isSettled =
            settled.length === before.length &&
            settled.every((answer, index) => answer === before[index]);
    }
    return settled;
}

function settle(
    dish: DishWithChoices,
    state: ChoiceState,
    avoidedIds: AvoidedIds,
): ChoiceState {
    const answers = settleAnswers(dish, state.answers, avoidedIds);
    const isShown = (id: Id): boolean =>
        answers.some(({ groupId }) => groupId === id);
    return {
        ...state,
        answers,
        lostGroupIds: state.lostGroupIds.filter(isShown),
        problems: state.problems.filter(({ groupId }) => isShown(groupId)),
    };
}

function problemOf(
    dish: DishWithChoices,
    answers: ChoiceAnswers,
    groupId: Id,
    avoidedIds: AvoidedIds,
): GroupProblem | undefined {
    return checkChoices(dish, answers, avoidedIds).problems.find(
        (problem) => problem.groupId === groupId,
    );
}

function withAnswer(
    answers: ChoiceAnswers,
    groupId: Id,
    choiceIds: Id[],
): ChoiceAnswers {
    return answers.map((answer) =>
        answer.groupId === groupId ? { groupId, choiceIds } : answer,
    );
}

function withProblem(
    { problems }: ChoiceState,
    groupId: Id,
    problem: GroupProblem | undefined,
): GroupProblem[] {
    return [
        ...problems.filter((other) => other.groupId !== groupId),
        ...(problem ? [problem] : []),
    ];
}

function answerGroup(
    dish: DishWithChoices,
    state: ChoiceState,
    groupId: Id,
    choiceIds: Id[],
    avoidedIds: AvoidedIds,
): ChoiceState {
    const settled = settle(
        dish,
        {
            ...state,
            answers: withAnswer(state.answers, groupId, choiceIds),
            lostGroupIds: state.lostGroupIds.filter((id) => id !== groupId),
        },
        avoidedIds,
    );
    return {
        ...settled,
        problems: withProblem(
            settled,
            groupId,
            problemOf(dish, settled.answers, groupId, avoidedIds),
        ),
    };
}

export function withoutChoices<Offered extends DishWithChoices>(
    dish: Offered,
    offIds: readonly Id[],
): Offered {
    return {
        ...dish,
        choiceGroups: dish.choiceGroups.map((group) => ({
            ...group,
            choices: group.choices.filter(({ id }) => !offIds.includes(id)),
        })),
    };
}

export function startChoices(
    dish: DishWithChoices,
    avoidedIds: AvoidedIds,
    startChoiceId: Id | null = null,
): ChoiceState {
    const state = settle(
        dish,
        { answers: [], isLostSeen: true, lostGroupIds: [], problems: [] },
        avoidedIds,
    );
    const group = dish.choiceGroups.find(
        ({ kind, choices }) =>
            kind === ChoiceKind.Single &&
            choices.some(
                (choice) =>
                    choice.id === startChoiceId &&
                    canBeChosen(choice, avoidedIds),
            ),
    );
    return group === undefined || startChoiceId === null
        ? state
        : answerGroup(dish, state, group.id, [startChoiceId], avoidedIds);
}

export function fillChoices(
    dish: DishWithChoices,
    chosen: LineChoices,
    avoidedIds: AvoidedIds,
): ChoiceState {
    const filled = dish.choiceGroups.map((group) => {
        const possible = possibleChoices(group, avoidedIds);
        const given = chosen
            .filter(({ groupId }) => groupId === group.id)
            .map(({ choiceId }) => choiceId);
        const choiceIds = given.filter((choiceId) =>
            possible.some(({ id }) => id === choiceId),
        );
        return {
            answer: { groupId: group.id, choiceIds },
            isLost: choiceIds.length < given.length,
            startsAgain: given.length === 0 && needsAnswer(group),
        };
    });
    return settle(
        dish,
        {
            answers: filled
                .filter(({ startsAgain }) => !startsAgain)
                .map(({ answer }) => answer),
            isLostSeen: false,
            lostGroupIds: filled
                .filter(({ isLost }) => isLost)
                .map(({ answer }) => answer.groupId),
            problems: [],
        },
        avoidedIds,
    );
}

export function avoidAllergens(
    dish: DishWithChoices,
    state: ChoiceState,
    avoidedIds: AvoidedIds,
): ChoiceState {
    const lostGroupIds: Id[] = [];
    let hasChanged = false;
    const answers = state.answers.flatMap((answer) => {
        const group = dish.choiceGroups.find(
            ({ id }) => id === answer.groupId,
        );
        const dropped = (group?.choices ?? []).filter(
            (choice) =>
                answer.choiceIds.includes(choice.id) &&
                !canBeChosen(choice, avoidedIds),
        );
        if (group === undefined || dropped.length === 0) {
            return [answer];
        }
        hasChanged = true;
        const isOwnChoice = dropped.some(({ startAnswer }) => !startAnswer);
        if (isOwnChoice) {
            lostGroupIds.push(group.id);
        }
        return needsAnswer(group) && !isOwnChoice
            ? []
            : [
                  {
                      groupId: group.id,
                      choiceIds: answer.choiceIds.filter(
                          (id) => !dropped.some((choice) => choice.id === id),
                      ),
                  },
              ];
    });
    return hasChanged
        ? settle(
              dish,
              {
                  ...state,
                  answers,
                  lostGroupIds: [...state.lostGroupIds, ...lostGroupIds],
              },
              avoidedIds,
          )
        : state;
}

export function loseChoice(
    dish: DishWithChoices,
    state: ChoiceState,
    lost: { readonly choiceId: Id; readonly groupId: Id },
    avoidedIds: AvoidedIds,
): ChoiceState {
    const left = answersOf(state.answers, lost.groupId).filter(
        (id) => id !== lost.choiceId,
    );
    return settle(
        dish,
        {
            ...state,
            answers: withAnswer(state.answers, lost.groupId, left),
            lostGroupIds: [...state.lostGroupIds, lost.groupId],
            problems: withProblem(state, lost.groupId, undefined),
        },
        avoidedIds,
    );
}

export function pressChoice(
    dish: DishWithChoices,
    state: ChoiceState,
    group: ChoiceGroup,
    choiceId: Id,
    avoidedIds: AvoidedIds,
): ChoiceState {
    const chosen = answersOf(state.answers, group.id);
    const isChosen = chosen.includes(choiceId);
    if (isChosen) {
        return needsAnswer(group)
            ? state
            : answerGroup(
                  dish,
                  state,
                  group.id,
                  chosen.filter((id) => id !== choiceId),
                  avoidedIds,
              );
    }
    const wanted =
        group.kind === ChoiceKind.Single ? [choiceId] : [...chosen, choiceId];
    const problem = problemOf(
        dish,
        withAnswer(state.answers, group.id, wanted),
        group.id,
        avoidedIds,
    );
    return problem?.problem.code === ProblemCode.ChoiceTooMany
        ? { ...state, problems: withProblem(state, group.id, problem) }
        : answerGroup(dish, state, group.id, wanted, avoidedIds);
}

export function firstLostGroup(
    { choiceGroups }: DishWithChoices,
    { isLostSeen, lostGroupIds }: ChoiceState,
): Id | null {
    const lost = choiceGroups.find(
        ({ id, required }) =>
            lostGroupIds.includes(id) && (required || !isLostSeen),
    );
    return lost?.id ?? null;
}

export function checkState(
    dish: DishWithChoices,
    state: ChoiceState,
    avoidedIds: AvoidedIds,
): CheckedState {
    const { problems } = checkChoices(dish, state.answers, avoidedIds);
    const lostId = firstLostGroup(dish, state);
    const wrong = dish.choiceGroups.find(
        ({ id }) =>
            id === lostId || problems.some(({ groupId }) => groupId === id),
    );
    return { state: { ...state, problems }, wrongGroupId: wrong?.id ?? null };
}

export function seeLostChoices(state: ChoiceState): ChoiceState {
    return state.isLostSeen ? state : { ...state, isLostSeen: true };
}

export function chosenAnswers(
    { choiceGroups }: DishWithChoices,
    { answers }: ChoiceState,
): LineChoices {
    return choiceGroups.flatMap((group) => {
        const chosen = answersOf(answers, group.id);
        return group.choices
            .filter(({ id }) => chosen.includes(id))
            .map((choice) => ({
                groupId: group.id,
                groupTitle: group.title,
                choiceId: choice.id,
                label: choice.label,
                priceCents: choice.priceCents,
            }));
    });
}
