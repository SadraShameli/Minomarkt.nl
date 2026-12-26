import { Combobox } from '@medusajs/dashboard/components';
import { Button, Text, toast } from '@medusajs/ui';
import { ChoiceKind } from '@minomarkt/shared/values/catalogue';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import type { DishGroupForOwner } from '../../../workflows/catalogue/read/read-dish-choices.ts';
import type { DishForStaff } from '../../../workflows/catalogue/read/read-dishes.ts';
import {
    CATALOGUE_KEY,
    dishAddress,
    readFromShop,
    type SaveOutcome,
    useCatalogueSave,
} from './catalogue-client.ts';
import { ChoiceAnswers } from './choice-answers.tsx';
import { useCatalogueField } from './form-fields.tsx';
import { FormSection } from './form-section.tsx';
import { OrderList } from './order-list.tsx';
import {
    AS_IN_GROUP,
    type DishChoiceValues,
    toBody,
    toFormField,
    valuesOf,
} from './own-choices.ts';

const GROUPS_ADDRESS = '/admin/shop/choice-groups';

const GroupList = z.object({
    groups: z.array(z.object({ id: z.string(), staffName: z.string() })),
});

const GroupToAdd = z
    .object({
        choices: z.array(
            z.object({
                available: z.boolean(),
                id: z.string(),
                label: z.string(),
                price_cents: z.number().int().nullable(),
            }),
        ),
        id: z.string(),
        kind: z.enum(ChoiceKind),
        staff_name: z.string(),
        title: z.string(),
    })
    .transform(
        ({ choices, staff_name, ...group }): DishGroupForOwner => ({
            ...group,
            choices: choices.map(({ available, id, label, price_cents }) => ({
                id,
                isAvailableInGroup: available,
                isStartAnswer: false,
                labelInGroup: label,
                own: {
                    available: null,
                    held: 0,
                    label: null,
                    offUntil: null,
                    priceCents: null,
                    stock: null,
                },
                priceCentsInGroup: price_cents,
            })),
            staffName: staff_name,
        }),
    );

const GroupIds = z.array(z.string());

function useGroupList() {
    return useQuery({
        queryFn: async () =>
            (await readFromShop(GROUPS_ADDRESS, GroupList)).groups,
        queryKey: [...CATALOGUE_KEY, 'choice-groups', 'names'],
    });
}

function ChoiceGroups({
    stored,
}: {
    readonly stored: readonly DishGroupForOwner[];
}) {
    const { t } = useTranslation('catalogue');
    const { setValue } = useFormContext();
    const { onChange, value } = useCatalogueField('group_ids');
    const [added, setAdded] = useState<readonly DishGroupForOwner[]>([]);
    const [openId, setOpenId] = useState<string | null>(null);
    const [isAdding, setIsAdding] = useState(false);
    const { data: listed = [], isError } = useGroupList();
    const groupIds = GroupIds.parse(value);
    const known = [...stored, ...added];
    const groups = groupIds.flatMap(
        (id) => known.find((group) => group.id === id) ?? [],
    );
    const opened = groups.find(({ id }) => id === openId);

    async function readGroup(id: string): Promise<DishGroupForOwner> {
        const group = await readFromShop(
            `${GROUPS_ADDRESS}/${id}`,
            GroupToAdd,
        );
        setAdded((before) => [...before, group]);
        return group;
    }

    async function add(id: string): Promise<void> {
        setIsAdding(true);
        try {
            const group =
                known.find((one) => one.id === id) ?? (await readGroup(id));
            if (!stored.some((one) => one.id === id)) {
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
                            onClick={() =>
                                setOpenId(id === openId ? null : id)
                            }
                            size="small"
                            type="button"
                            variant="secondary"
                        >
                            {t('dishChoices.answers')}
                        </Button>
                    </div>
                )}
            </OrderList>
            <Combobox<string>
                aria-label={t('dishChoices.add')}
                disabled={isAdding}
                onChange={(id) => {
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
            {isError && (
                <Text role="alert" size="small">
                    {t('dishChoices.failed')}
                </Text>
            )}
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
