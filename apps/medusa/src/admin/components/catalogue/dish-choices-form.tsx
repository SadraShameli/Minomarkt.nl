import { Combobox } from '@medusajs/dashboard/components';
import { Button, Text, toast } from '@medusajs/ui';
import { useState } from 'react';
import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { useField } from '~/admin/components/field-place';
import { NotRead } from '~/admin/components/not-read';
import { hasFailed } from '~/admin/lib/fresh';
import type { ChoiceGroupForOwner } from '~/workflows/catalogue/read/read-choice-groups';
import type { DishGroupForOwner } from '~/workflows/catalogue/read/read-dish-choices';
import type { DishForStaff } from '~/workflows/catalogue/read/read-dishes';

import {
    dishAddress,
    type SaveOutcome,
    useCatalogueSave,
} from './catalogue-client';
import { ChoiceAnswers } from './choice-answers';
import { readChoiceGroup, useChoiceGroups } from './choice-group-client';
import { FormSection } from './form-section';
import { OrderList } from './order-list';
import {
    AS_IN_GROUP,
    type DishChoiceValues,
    toBody,
    toFormField,
    valuesOf,
} from './own-choices';

const GroupIds = z.array(z.string());

function toDishGroup({
    choices,
    id,
    kind,
    staff_name,
    title,
}: ChoiceGroupForOwner): DishGroupForOwner {
    return {
        choices: choices.map((choice) => ({
            id: choice.id,
            isAvailableInGroup: choice.available,
            isStartAnswer: false,
            labelInGroup: choice.label,
            own: {
                available: null,
                held: 0,
                label: null,
                offUntil: null,
                priceCents: null,
                stock: null,
            },
            priceCentsInGroup: choice.price_cents,
        })),
        id,
        kind,
        staffName: staff_name,
        title,
    };
}

function ChoiceGroups({
    stored,
}: {
    readonly stored: readonly DishGroupForOwner[];
}) {
    const { t } = useTranslation('catalogue');
    const { setValue } = useFormContext();
    const { onChange, value } = useField('group_ids');
    const [added, setAdded] = useState<readonly DishGroupForOwner[]>([]);
    const [openId, setOpenId] = useState<string | null>(null);
    const [isAdding, setIsAdding] = useState(false);
    const choiceGroups = useChoiceGroups();
    const { data: listed = [] } = choiceGroups;
    const groupIds = GroupIds.parse(value);
    const known = [...stored, ...added];
    const groups = groupIds.flatMap(
        (id) => known.find((group) => group.id === id) ?? [],
    );
    const opened = groups.find(({ id }) => id === openId);

    async function readGroup(id: string): Promise<DishGroupForOwner> {
        const group = toDishGroup(await readChoiceGroup(id));
        setAdded((before) => [...before, group]);
        return group;
    }

    async function add(id: string): Promise<void> {
        setIsAdding(true);
        try {
            const group =
                known.find((one) => one.id === id) ?? (await readGroup(id));
            if (stored.every((one) => one.id !== id)) {
                setValue(
                    `own.${id}`,
                    Object.fromEntries(
                        group.choices.map((choice) => [choice.id, AS_IN_GROUP]),
                    ),
                    { shouldDirty: true },
                );
            }
            onChange([...groupIds, id]);
        } catch {
            toast.warning(t('dishChoices.failed'));
        } finally {
            setIsAdding(false);
        }
    }

    return (
        <>
            {groups.length === 0 && (
                <Text className="text-ui-fg-subtle" size="small">
                    {t('dishChoices.none')}
                </Text>
            )}
            <OrderList
                items={groups}
                keyOf={({ id }) => id}
                label={t('dishChoices.order')}
                mayRemove
                nameOf={({ staffName }) => staffName}
                onChange={(next) => onChange(next.map(({ id }) => id))}
            >
                {({ id, staffName, title }) => (
                    <div className="flex flex-wrap items-center gap-2">
                        <div className="min-w-32 flex-1">
                            <Text size="small" weight="plus">
                                {staffName}
                            </Text>
                            <Text className="text-ui-fg-subtle" size="small">
                                {title}
                            </Text>
                        </div>
                        <Button
                            aria-expanded={id === openId}
                            aria-label={t('dishChoices.answersOf', {
                                name: staffName,
                            })}
                            onClick={() => setOpenId(id === openId ? null : id)}
                            size="small"
                            type="button"
                            variant="secondary"
                        >
                            {t('dishChoices.answers')}
                        </Button>
                    </div>
                )}
            </OrderList>
            <Combobox
                aria-label={t('dishChoices.add')}
                disabled={isAdding}
                onChange={(id?: string) => {
                    if (id) {
                        void add(id);
                    }
                }}
                options={listed
                    .filter(({ id }) => !groupIds.includes(id))
                    .map(({ id, staffName }) => ({
                        label: staffName,
                        value: id,
                    }))}
                placeholder={t('dishChoices.add')}
                value=""
            />
            {hasFailed(choiceGroups) && <NotRead query={choiceGroups} />}
            {opened && (
                <ChoiceAnswers
                    group={opened}
                    isNew={!stored.includes(opened)}
                    key={opened.id}
                />
            )}
        </>
    );
}

export function DishChoicesForm({
    dish: { choices, id },
}: {
    readonly dish: DishForStaff;
}) {
    const { t } = useTranslation('catalogue');
    const { isSaving, save } = useCatalogueSave();
    const [saves, setSaves] = useState(0);

    async function saveChoices(typed: DishChoiceValues): Promise<SaveOutcome> {
        const body = toBody(choices, typed);
        const outcome = await save({
            address: `${dishAddress(id)}/choices`,
            body: { ...body },
            title: t('form.sure'),
        });
        if (outcome.isSaved) {
            setSaves((before) => before + 1);
            return outcome;
        }
        return {
            isSaved: false,
            wrong: outcome.wrong.map((field) =>
                toFormField(field, body, typed),
            ),
        };
    }

    return (
        <FormSection
            explanation={t('dishChoices.explanation')}
            isSaving={isSaving}
            key={saves}
            onSave={saveChoices}
            title={t('dishChoices.title')}
            values={valuesOf(choices)}
        >
            <ChoiceGroups stored={choices.groups} />
        </FormSection>
    );
}
