import { Checkbox, Label, RadioGroup, Text } from '@medusajs/ui';
import { amountText } from '@minomarkt/shared/amounts';
import { checkChoices } from '@minomarkt/shared/choices/check-choices';
import {
    answersOf,
    visibleGroups,
} from '@minomarkt/shared/choices/visible-groups';
import type { Dish } from '@minomarkt/shared/shapes/catalogue';
import type {
    Choice,
    ChoiceAnswers,
    ChoiceGroup,
} from '@minomarkt/shared/shapes/choices';
import { ChoiceKind } from '@minomarkt/shared/values/catalogue';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import { orderProblemText } from '~/admin/components/problem-text/orders';

const NO_CHOICE = 'none';

interface ChoicesProps {
    readonly allergenIdsToAvoid: readonly string[];
    readonly answers: ChoiceAnswers;
    readonly dish: Pick<Dish, 'choiceGroups' | 'id' | 'name'>;
    readonly onChange: (answers: ChoiceAnswers) => void;
}

interface GroupProps {
    readonly chosen: readonly string[];
    readonly group: ChoiceGroup;
    readonly onChoose: (choiceIds: string[]) => void;
}

function choiceLabel({ label, priceCents }: Choice): string {
    return priceCents === 0 ? label : `${label} (+${amountText(priceCents)})`;
}

function OneOf({ chosen, group, onChoose }: GroupProps) {
    const id = useId();
    const { t } = useTranslation('orders');
    return (
        <RadioGroup
            aria-label={group.title}
            onValueChange={(value) =>
                onChoose(value === NO_CHOICE ? [] : [value])
            }
            value={chosen[0] ?? (group.required ? '' : NO_CHOICE)}
        >
            {!group.required && (
                <div className="flex items-center gap-x-3">
                    <RadioGroup.Item id={`${id}-none`} value={NO_CHOICE} />
                    <Label htmlFor={`${id}-none`} size="small">
                        {t('entry.noChoice')}
                    </Label>
                </div>
            )}
            {group.choices.map((choice) => (
                <div className="flex items-center gap-x-3" key={choice.id}>
                    <RadioGroup.Item
                        disabled={!choice.available}
                        id={`${id}-${choice.id}`}
                        value={choice.id}
                    />
                    <Label htmlFor={`${id}-${choice.id}`} size="small">
                        {choiceLabel(choice)}
                    </Label>
                </div>
            ))}
        </RadioGroup>
    );
}

function ManyOf({ chosen, group, onChoose }: GroupProps) {
    const id = useId();
    return (
        <div
            aria-label={group.title}
            className="flex flex-col gap-y-2"
            role="group"
        >
            {group.choices.map((choice) => {
                const isChosen = chosen.includes(choice.id);
                return (
                    <div className="flex items-center gap-x-3" key={choice.id}>
                        <Checkbox
                            checked={isChosen}
                            disabled={!choice.available && !isChosen}
                            id={`${id}-${choice.id}`}
                            onCheckedChange={() =>
                                onChoose(
                                    isChosen
                                        ? chosen.filter(
                                              (other) => other !== choice.id,
                                          )
                                        : [...chosen, choice.id],
                                )
                            }
                        />
                        <Label htmlFor={`${id}-${choice.id}`} size="small">
                            {choiceLabel(choice)}
                        </Label>
                    </div>
                );
            })}
        </div>
    );
}

export function Choices({
    allergenIdsToAvoid,
    answers,
    dish,
    onChange,
}: ChoicesProps) {
    const { t } = useTranslation('orders');
    const { problems } = checkChoices(dish, answers, allergenIdsToAvoid);
    return (
        <div className="flex flex-col gap-y-4">
            {visibleGroups(dish.choiceGroups, answers).map((group) => {
                const Group =
                    group.kind === ChoiceKind.Single ? OneOf : ManyOf;
                return (
                    <div className="flex flex-col gap-y-2" key={group.id}>
                        <Text size="small" weight="plus">
                            {group.title}
                        </Text>
                        <Group
                            chosen={answersOf(answers, group.id)}
                            group={group}
                            onChoose={(choiceIds) =>
                                onChange([
                                    ...answers.filter(
                                        ({ groupId }) => groupId !== group.id,
                                    ),
                                    ...(choiceIds.length === 0
                                        ? []
                                        : [{ choiceIds, groupId: group.id }]),
                                ])
                            }
                        />
                        {problems
                            .filter(({ groupId }) => groupId === group.id)
                            .map(({ problem }, place) => (
                                <Text
                                    key={`${problem.code}-${place}`}
                                    role="alert"
                                    size="small"
                                    weight="plus"
                                >
                                    {orderProblemText(problem, t)}
                                </Text>
                            ))}
                    </div>
                );
            })}
        </div>
    );
}
