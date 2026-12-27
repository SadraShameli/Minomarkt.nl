import { Badge, Button, Text } from '@medusajs/ui';
import { amountText } from '@minomarkt/shared/amounts';
import { TermKind } from '@minomarkt/shared/values/catalogue';
import { useTranslation } from 'react-i18next';

import {
    CustomField,
    NumberField,
    SwitchField,
    TextField,
} from '~/admin/components/fields';

import { type ChoiceValues, LONGEST_LINE } from './choice-group-values';
import { TermChoice } from './term-choice';

interface ChoiceLineProps {
    readonly choice: ChoiceValues;
    readonly isOpen: boolean;
    readonly onToggle: () => void;
}

interface ChoiceFormProps {
    readonly choice: ChoiceValues;
    readonly index: number;
}

export function ChoiceLine({ choice, isOpen, onToggle }: ChoiceLineProps) {
    const { t } = useTranslation('catalogue');
    const name = choice.label ?? t('groups.newChoice');
    return (
        <div className="flex flex-wrap items-center gap-2">
            <Text className="flex-1" size="small" weight="plus">
                {name}
            </Text>
            {choice.preselected && (
                <Badge size="2xsmall">{t('dishChoices.startsChosen')}</Badge>
            )}
            {!choice.available && (
                <Badge color="orange" size="2xsmall">
                    {t('dishChoices.isOff')}
                </Badge>
            )}
            {choice.price_cents !== null && choice.price_cents > 0 && (
                <Text size="small">{amountText(choice.price_cents)}</Text>
            )}
            <Button
                aria-expanded={isOpen}
                aria-label={t(isOpen ? 'groups.close' : 'groups.open', {
                    name,
                })}
                onClick={onToggle}
                size="small"
                type="button"
                variant="transparent"
            >
                {t(isOpen ? 'groups.closeShort' : 'groups.openShort')}
            </Button>
        </div>
    );
}

export function ChoiceForm({ choice, index }: ChoiceFormProps) {
    const { t } = useTranslation('catalogue');
    const field = `choices.${index}` as const;
    return (
        <div className="flex w-full flex-col gap-y-4 border-l pb-4 pl-4">
            <TextField longest={LONGEST_LINE} name={`${field}.label`} />
            <TextField longest={LONGEST_LINE} name={`${field}.short_text`} />
            <NumberField isPrice name={`${field}.price_cents`} />
            <SwitchField name={`${field}.preselected`} />
            <SwitchField name={`${field}.available`} />
            <NumberField
                hint={
                    choice.held > 0
                        ? t('dishChoices.held', { count: choice.held })
                        : undefined
                }
                name={`${field}.stock`}
            />
            <CustomField name={`${field}.allergen_ids`}>
                {(control, _, onChange) => (
                    <TermChoice
                        control={control}
                        kind={TermKind.Allergen}
                        onChange={onChange}
                        termIds={choice.allergen_ids}
                    />
                )}
            </CustomField>
            <CustomField name={`${field}.ingredient_id`}>
                {(control, _, onChange) => (
                    <TermChoice
                        control={control}
                        kind={TermKind.Ingredient}
                        onChange={(ids) => onChange(ids.at(-1) ?? null)}
                        termIds={
                            choice.ingredient_id === null
                                ? []
                                : [choice.ingredient_id]
                        }
                    />
                )}
            </CustomField>
        </div>
    );
}
