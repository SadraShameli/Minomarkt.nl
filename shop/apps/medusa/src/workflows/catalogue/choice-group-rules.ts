import { ProblemCode } from '@minomarkt/shared/problems';
import { ChoiceKind } from '@minomarkt/shared/values/catalogue';

import { throwProblem } from '../../lib/problem.ts';
import { refuseField } from './product-fields.ts';
import type { ChoiceGroupInput } from './schemas.ts';

export interface KnownGroup {
    readonly choiceIds: readonly string[];
    readonly id: string;
    readonly name: string;
    readonly shownWhen: {
        readonly choiceIds: readonly string[];
        readonly groupId: string;
    } | null;
}

export function withFixedMaximum(group: ChoiceGroupInput): ChoiceGroupInput {
    return group.kind === ChoiceKind.Single ? { ...group, maximum: 1 } : group;
}

export function checkAmounts(group: ChoiceGroupInput): void {
    const { choices, maximum, minimum } = group;
    const isAboveMaximum = maximum > 0 && minimum > maximum;
    if (isAboveMaximum || minimum > choices.length) {
        refuseField('minimum');
    }
    const preselected = choices.filter((choice) => choice.preselected).length;
    if (maximum > 0 && preselected > maximum) {
        refuseField('choices.preselected');
    }
}

function named({ id, name }: KnownGroup): { id: string; name: string } {
    return { id, name };
}

export function checkCondition(
    group: Pick<KnownGroup, 'id' | 'name'>,
    shownWhen: ChoiceGroupInput['shown_when'],
    others: readonly KnownGroup[],
): void {
    if (shownWhen === null) {
        return;
    }
    const source = others.find(({ id }) => id === shownWhen.group_id);
    if (shownWhen.group_id === group.id) {
        throwProblem(ProblemCode.ConditionCircle, { groups: [{ ...group }] });
    }
    if (
        !source ||
        shownWhen.choice_ids.some((id) => !source.choiceIds.includes(id))
    ) {
        refuseField('shown_when');
    }
    const passed: KnownGroup[] = [];
    let next: KnownGroup | undefined = source;
    while (next && !passed.includes(next)) {
        passed.push(next);
        const wantedId: string | undefined = next.shownWhen?.groupId;
        if (wantedId === group.id) {
            throwProblem(ProblemCode.ConditionCircle, {
                groups: [{ ...group }, ...passed.map(named)],
            });
        }
        next = others.find(({ id }) => id === wantedId);
    }
}

export function checkRemovedChoices(
    groupId: string,
    removedIds: readonly string[],
    others: readonly KnownGroup[],
): void {
    const users = others.filter(
        ({ shownWhen }) =>
            shownWhen?.groupId === groupId &&
            shownWhen.choiceIds.some((id) => removedIds.includes(id)),
    );
    if (users.length > 0) {
        throwProblem(ProblemCode.StillUsed, { by: users.map(named) });
    }
}
