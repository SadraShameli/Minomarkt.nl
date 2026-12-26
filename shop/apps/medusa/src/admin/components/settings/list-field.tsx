import { ArrowDownMini, ArrowUpMini, Trash } from '@medusajs/icons';
import { Button, IconButton, Text } from '@medusajs/ui';
import type { ReactNode } from 'react';
import { useFormContext, useFormState, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import {
    type SettingsFormValues,
    textKeyOf,
    useSettingsPlace,
} from './settings-context.ts';

interface ListFieldProps {
    readonly children: (itemName: string, index: number) => ReactNode;
    readonly makeItem: () => unknown;
    readonly name: string;
}

export function ListField({ children, makeItem, name }: ListFieldProps) {
    const { group } = useSettingsPlace();
    const { t } = useTranslation('settings');
    const { clearErrors, control, getFieldState, setValue } =
        useFormContext<SettingsFormValues>();
    const watched: unknown = useWatch({ control, name: `content.${name}` });
    const items: readonly unknown[] = Array.isArray(watched) ? watched : [];
    const textKey = textKeyOf(group, name);
    const formState = useFormState({ control });
    const { error } = getFieldState(`content.${name}`, formState);
    const isWrong = Boolean(error?.message ?? error?.root?.message);

    function change(next: readonly unknown[]): void {
        clearErrors(`content.${name}`);
        setValue(`content.${name}`, [...next], { shouldDirty: true });
    }

    function swap(one: number, other: number): void {
        change(
            items.map((item, index) => {
                if (index === one) {
                    return items[other];
                }
                return index === other ? items[one] : item;
            }),
        );
    }

    return (
        <fieldset className="flex flex-col gap-y-3">
            <Text asChild size="small" weight="plus">
                <legend className="mb-2">{t(`${textKey}.label`)}</legend>
            </Text>
            {items.map((_, index) => (
                <div
                    className="flex items-end gap-x-2"
                    key={`${items.length}-${index}`}
                >
                    <div className="flex flex-1 flex-col gap-y-3">
                        {children(`${name}.${index}`, index)}
                    </div>
                    <IconButton
                        aria-label={t('form.up')}
                        disabled={index === 0}
                        onClick={() => swap(index, index - 1)}
                        type="button"
                        variant="transparent"
                    >
                        <ArrowUpMini />
                    </IconButton>
                    <IconButton
                        aria-label={t('form.down')}
                        disabled={index === items.length - 1}
                        onClick={() => swap(index, index + 1)}
                        type="button"
                        variant="transparent"
                    >
                        <ArrowDownMini />
                    </IconButton>
                    <IconButton
                        aria-label={t('form.remove')}
                        onClick={() =>
                            change(items.filter((__, other) => other !== index))
                        }
                        type="button"
                        variant="transparent"
                    >
                        <Trash />
                    </IconButton>
                </div>
            ))}
            {isWrong && (
                <Text role="alert" size="small" weight="plus">
                    {t([`${textKey}.fault`, 'faults.invalid'])}
                </Text>
            )}
            <div>
                <Button
                    onClick={() => change([...items, makeItem()])}
                    size="small"
                    type="button"
                    variant="secondary"
                >
                    {t([`${textKey}.add`, 'form.add'])}
                </Button>
            </div>
        </fieldset>
    );
}
