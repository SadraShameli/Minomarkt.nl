import { Badge, Heading, Text } from '@medusajs/ui';
import { momentText } from '@minomarkt/emails/lib/dutch';
import { amountText } from '@minomarkt/shared/amounts';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';

import type {
    DishChoiceForOwner,
    DishGroupForOwner,
} from '../../../workflows/catalogue/read/read-dish-choices.ts';
import {
    ChoiceField,
    NumberField,
    TextField,
    useCatalogueField,
} from './form-fields.tsx';
import { ownName } from './own-choices.ts';

const LONGEST_NAME = 255;

interface AnswerProps {
    readonly choice: DishChoiceForOwner;
    readonly groupId: string;
}

interface ChoiceAnswersProps {
    readonly group: DishGroupForOwner;
    readonly isNew: boolean;
}

function Answer({
    choice: {
        id,
        isAvailableInGroup,
        isStartAnswer,
        labelInGroup,
        own,
        priceCentsInGroup,
    },
    groupId,
}: AnswerProps) {
    const { t } = useTranslation('catalogue');
    const name = ownName(groupId, id);
    const { value: available } = useCatalogueField(`${name}.available`);
    const { value: stock } = useCatalogueField(`${name}.stock`);
    const isOn = available ?? isAvailableInGroup;
    return (
        <li className="flex flex-col gap-y-4 py-4">
            <div className="flex flex-wrap items-center gap-2">
                <Text size="small" weight="plus">
                    {labelInGroup}
                </Text>
                {isStartAnswer && (
                    <Badge color="green" size="2xsmall">
                        {t('dishChoices.startsChosen')}
                    </Badge>
                )}
                {(isOn === false || stock === 0) && (
                    <Badge color="orange" size="2xsmall">
                        {t(
                            isOn === false
                                ? 'dishChoices.isOff'
                                : 'dishChoices.soldOut',
                        )}
                    </Badge>
                )}
            </div>
            <div
                aria-label={labelInGroup}
                className="grid gap-4 md:grid-cols-2"
                role="group"
            >
                <ChoiceField
                    choices={[
                        {
                            label: t(
                                isAvailableInGroup
                                    ? 'dishChoices.asInGroupOn'
                                    : 'dishChoices.asInGroupOff',
                            ),
                            value: null,
                        },
                        { label: t('dishChoices.on'), value: true },
                        { label: t('dishChoices.off'), value: false },
                    ]}
                    hint={
                        available === false && own.offUntil !== null
                            ? t('dishChoices.offUntil', {
                                  moment: momentText(own.offUntil),
                              })
                            : undefined
                    }
                    name={`${name}.available`}
                    textName="dish_choice.available"
                />
                <NumberField
                    hint={
                        priceCentsInGroup === null
                            ? undefined
                            : t('dishChoices.priceInGroup', {
                                  price: amountText(priceCentsInGroup),
                              })
                    }
                    isPrice
                    name={`${name}.price_cents`}
                    textName="dish_choice.price_cents"
                />
                <TextField
                    longest={LONGEST_NAME}
                    name={`${name}.label`}
                    textName="dish_choice.label"
                />
                <NumberField
                    hint={
                        own.held > 0
                            ? t('dishChoices.held', { count: own.held })
                            : undefined
                    }
                    name={`${name}.stock`}
                    textName="dish_choice.stock"
                />
            </div>
        </li>
    );
}

export function ChoiceAnswers({
    group: { choices, id, staffName },
    isNew,
}: ChoiceAnswersProps) {
    const { t } = useTranslation('catalogue');
    const titleId = useId();
    return (
        <section aria-labelledby={titleId}>
            <Heading id={titleId} level="h3">
                {t('dishChoices.answersOf', { name: staffName })}
            </Heading>
            <Text className="text-ui-fg-subtle" size="small">
                {t(
                    isNew
                        ? 'dishChoices.startAfterSaving'
                        : 'dishChoices.emptyIsGroup',
                )}
            </Text>
            <ul className="divide-y">
                {choices.map((choice) => (
                    <Answer choice={choice} groupId={id} key={choice.id} />
                ))}
            </ul>
        </section>
    );
}
