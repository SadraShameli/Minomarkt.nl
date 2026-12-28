import { Button, Container, Heading, Text, toast } from '@medusajs/ui';
import { type ReactNode, useEffect, useEffectEvent, useState } from 'react';
import {
    type DefaultValues,
    type FieldValues,
    FormProvider,
    type Path,
    useForm,
} from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { useLeaveQuestion } from '~/admin/components/access/use-leave-question';
import {
    type FieldPlace,
    FieldPlaceContext,
} from '~/admin/components/field-place';

import { fieldKeyOf, type SaveOutcome } from './catalogue-client';
import { type ChangedValues, changedValues } from './changed-values';

const CATALOGUE_FIELDS: FieldPlace = {
    emptyText: null,
    nameOf: (name) => name,
    onlyWholeNumbers: true,
    textKeyOf: (name) => `catalogue:${fieldKeyOf(name)}`,
};

const FROM_THE_START = { keepDirty: false, keepDirtyValues: false } as const;

interface SaveBarProps {
    readonly isDirty: boolean;
    readonly isSaving: boolean;
    readonly onReset: () => void;
}

export function SaveBar({ isDirty, isSaving, onReset }: SaveBarProps) {
    const { t } = useTranslation('catalogue');
    return isDirty ? (
        <div className="flex flex-wrap items-center justify-between gap-2 px-6 py-4">
            <Text className="text-ui-fg-subtle" role="status" size="small">
                {t('form.notSaved')}
            </Text>
            <div className="flex gap-x-2">
                <Button
                    disabled={isSaving}
                    onClick={onReset}
                    size="small"
                    type="button"
                    variant="secondary"
                >
                    {t('form.reset')}
                </Button>
                <Button isLoading={isSaving} size="small" type="submit">
                    {t('form.save')}
                </Button>
            </div>
        </div>
    ) : null;
}

interface FormSectionProps<Values extends FieldValues> {
    readonly children: ReactNode;
    readonly explanation?: string;
    readonly isSaving: boolean;
    readonly onSave: (
        typed: Values,
        changed: ChangedValues<Values>,
    ) => Promise<SaveOutcome>;
    readonly onSaved?: (answer: unknown) => void;
    readonly title: string;
    readonly values: Values;
}

export function FormSection<Values extends FieldValues>({
    children,
    explanation,
    isSaving,
    onSave,
    onSaved,
    title,
    values,
}: FormSectionProps<Values>) {
    const { t } = useTranslation('catalogue');
    const form = useForm<Values>({
        defaultValues: values as DefaultValues<Values>,
        resetOptions: { keepDirty: true, keepDirtyValues: true },
        values,
    });
    const [timesSaved, setTimesSaved] = useState(0);
    const { defaultValues, isDirty } = form.formState;
    const letGo = useLeaveQuestion(isDirty);
    const startAgain = useEffectEvent(() => form.reset(values, FROM_THE_START));

    useEffect(() => {
        if (timesSaved > 0) {
            startAgain();
        }
    }, [timesSaved]);

    async function save(typed: Values): Promise<void> {
        const outcome = await onSave(
            typed,
            changedValues(defaultValues, typed),
        );
        if (outcome.isSaved) {
            setTimesSaved((times) => times + 1);
            toast.success(t('form.saved'));
            letGo();
            onSaved?.(outcome.answer);
            return;
        }
        for (const [index, { isEmpty, name }] of outcome.wrong.entries()) {
            form.setError(
                name as Path<Values>,
                { type: isEmpty ? 'required' : 'validate' },
                { shouldFocus: index === 0 },
            );
        }
    }

    return (
        <Container className="divide-y p-0">
            <div className="px-6 py-4">
                <Heading level="h2">{title}</Heading>
                {explanation !== undefined && (
                    <Text className="text-ui-fg-subtle" size="small">
                        {explanation}
                    </Text>
                )}
            </div>
            <FormProvider {...form}>
                <form
                    noValidate
                    onSubmit={(event) => {
                        form.clearErrors();
                        void form.handleSubmit(save)(event);
                    }}
                >
                    <div className="flex flex-col gap-y-6 px-6 py-4">
                        <FieldPlaceContext value={CATALOGUE_FIELDS}>
                            {children}
                        </FieldPlaceContext>
                    </div>
                    <SaveBar
                        isDirty={isDirty}
                        isSaving={isSaving}
                        onReset={() => form.reset(values, FROM_THE_START)}
                    />
                </form>
            </FormProvider>
        </Container>
    );
}
