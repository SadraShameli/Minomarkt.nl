import { Combobox } from '@medusajs/dashboard/components';
import { Button, Label, Select, Text } from '@medusajs/ui';
import { ChoiceKind } from '@minomarkt/shared/values/catalogue';
import { useState } from 'react';
import {
    type FieldErrors,
    useFieldArray,
    useFormContext,
    useFormState,
    useWatch,
} from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import type { ChoiceGroupForOwner } from '../../../workflows/catalogue/read/read-choice-groups.ts';
import type { ControlProps } from '../settings/field-frame.tsx';
import { type SaveOutcome, useCatalogueSave } from './catalogue-client.ts';
import { ChoiceForm, ChoiceLine } from './choice-form.tsx';
import {
    CHOICE_GROUPS,
    groupAddress,
    SavedGroup,
    useChoiceGroup,
    useChoiceGroups,
} from './choice-group-client.ts';
import {
    type ChoiceGroupValues,
    EMPTY_GROUP,
    LONGEST_LINE,
    newChoice,
    toInput,
    toValues,
} from './choice-group-values.ts';
import {
    ChoiceField,
    CustomField,
    NumberField,
    SwitchField,
    TextField,
} from './form-fields.tsx';
import { FormSection } from './form-section.tsx';
import { OrderList } from './order-list.tsx';

const ALWAYS = 'always';

interface ConditionProps {
    readonly control: ControlProps;
    readonly groupId: string | null;
    readonly onChange: (condition: ChoiceGroupValues['shown_when']) => void;
}

function Condition({ control, groupId, onChange }: ConditionProps) {
    const { t } = useTranslation('catalogue');
    const condition = useWatch<ChoiceGroupValues, 'shown_when'>({
        name: 'shown_when',
    });
    const groups = useChoiceGroups();
    const source = useChoiceGroup(condition?.group_id ?? null);
    return (
        <div className="flex flex-col gap-y-2">
            <Select
                disabled={groups.data === undefined}
                onValueChange={(id) =>
                    onChange(
                        id === ALWAYS ? null : { choice_ids: [], group_id: id },
                    )
                }
                value={condition?.group_id ?? ALWAYS}
            >
                <Select.Trigger {...control}>
                    <Select.Value />
                </Select.Trigger>
                <Select.Content>
                    <Select.Item value={ALWAYS}>
                        {t('groups.condition.always')}
                    </Select.Item>
                    {groups.data
                        ?.filter(({ id }) => id !== groupId)
                        .map(({ id, staffName }) => (
                            <Select.Item key={id} value={id}>
                                {staffName}
                            </Select.Item>
                        ))}
                </Select.Content>
            </Select>
            {condition !== null && (
                <>
                    <Label htmlFor={`${control.id}-choices`} size="small">
                        {t('groups.condition.choices')}
                    </Label>
                    <Combobox<string[]>
                        disabled={source.data === undefined}
                        displayMode="chips"
                        id={`${control.id}-choices`}
                        onChange={(choiceIds) =>
                            onChange({
                                ...condition,
                                choice_ids: choiceIds ?? [],
                            })
                        }
                        options={(source.data?.choices ?? []).map(
                            ({ id, label }) => ({ label, value: id }),
                        )}
                        value={condition.choice_ids}
                    />
                </>
            )}
            {(groups.isError || source.isError) && (
                <Text role="alert" size="small">
                    {t('form.failed')}
                </Text>
            )}
        </div>
    );
}

function faultOf(
    choices: FieldErrors<ChoiceGroupValues>['choices'],
): string | null {
    if (choices === undefined) {
        return null;
    }
    if ('preselected' in choices) {
        return 'fields.choices.preselected.fault';
    }
    return choices.type === 'required' ? 'fields.choices.fault' : null;
}

function Choices() {
    const { t } = useTranslation('catalogue');
    const { clearErrors, control } = useFormContext<ChoiceGroupValues>();
    const { replace } = useFieldArray({ control, name: 'choices' });
    const choices = useWatch({ control, name: 'choices' });
    const { errors } = useFormState({ control });
    const [openKeys, setOpenKeys] = useState<readonly string[]>([]);
    const fault = faultOf(errors.choices);

    function isOpen(key: string, index: number): boolean {
        return (
            openKeys.includes(key) || errors.choices?.[index] !== undefined
        );
    }

    function toggle(key: string): void {
        setOpenKeys((keys) =>
            keys.includes(key)
                ? keys.filter((one) => one !== key)
                : [...keys, key],
        );
    }

    function change(next: ChoiceGroupValues['choices']): void {
        clearErrors('choices');
        replace(next);
    }

    function add(): void {
        const choice = newChoice();
        change([...choices, choice]);
        toggle(choice.key);
    }

    return (
        <section className="flex flex-col gap-y-3">
            <div>
                <Text size="small" weight="plus">
                    {t('fields.choices.label')}
                </Text>
                <Text className="text-ui-fg-subtle" size="small">
                    {t('groups.order')}
                </Text>
            </div>
            <OrderList
                below={(choice, index) =>
                    isOpen(choice.key, index) && (
                        <ChoiceForm choice={choice} index={index} />
                    )
                }
                items={choices}
                keyOf={({ key }) => key}
                label={t('fields.choices.label')}
                mayRemove
                nameOf={({ label }) => label ?? t('groups.newChoice')}
                onChange={change}
            >
                {(choice, index) => (
                    <ChoiceLine
                        choice={choice}
                        isOpen={isOpen(choice.key, index)}
                        onToggle={() => toggle(choice.key)}
                    />
                )}
            </OrderList>
            {fault !== null && (
                <Text role="alert" size="small" weight="plus">
                    {t(fault)}
                </Text>
            )}
            <Button
                className="self-start"
                onClick={add}
                size="small"
                type="button"
                variant="secondary"
            >
                {t('groups.addChoice')}
            </Button>
        </section>
    );
}

function Maximum() {
    const kind = useWatch<ChoiceGroupValues, 'kind'>({ name: 'kind' });
    return kind === ChoiceKind.Multiple ? <NumberField name="maximum" /> : null;
}

interface ChoiceGroupFormProps {
    readonly group: ChoiceGroupForOwner | null;
    readonly onSaved?: (groupId: string) => void;
}

export function ChoiceGroupForm({ group, onSaved }: ChoiceGroupFormProps) {
    const { t } = useTranslation('catalogue');
    const { isSaving, save } = useCatalogueSave();

    async function send(values: ChoiceGroupValues): Promise<SaveOutcome> {
        const wanted = toInput(values, group);
        const outcome = await save({
            address: group === null ? CHOICE_GROUPS : groupAddress(group.id),
            body:
                group === null ? wanted : { group: wanted, state: group.state },
            title: t('form.sure'),
        });
        if (outcome.isSaved) {
            onSaved?.(SavedGroup.parse(outcome.answer).groupId);
        }
        return outcome;
    }

    return (
        <FormSection
            explanation={t('groups.explanation')}
            isSaving={isSaving}
            onSave={send}
            title={t('groups.form')}
            values={group === null ? EMPTY_GROUP : toValues(group)}
        >
            <TextField longest={LONGEST_LINE} name="staff_name" />
            <TextField
                hint={t('groups.titleHint')}
                longest={LONGEST_LINE}
                name="title"
            />
            <TextField longest={LONGEST_LINE} name="help_text" />
            <ChoiceField
                choices={Object.values(ChoiceKind).map((kind) => ({
                    label: t(`groups.kinds.${kind}`),
                    value: kind,
                }))}
                name="kind"
            />
            <SwitchField name="required" />
            <NumberField name="minimum" />
            <Maximum />
            <CustomField name="shown_when">
                {(control, _, onChange) => (
                    <Condition
                        control={control}
                        groupId={group?.id ?? null}
                        onChange={onChange}
                    />
                )}
            </CustomField>
            <Choices />
        </FormSection>
    );
}
