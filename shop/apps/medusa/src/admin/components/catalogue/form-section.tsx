import { Container, Heading, Text, toast } from '@medusajs/ui';
import { type ReactNode, useEffect, useEffectEvent, useState } from 'react';
import {
    type DefaultValues,
    type FieldValues,
    FormProvider,
    type Path,
    useForm,
} from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import type { SaveOutcome } from './catalogue-client.ts';
import { type ChangedValues, changedValues } from './changed-values.ts';
import { SaveBar } from './save-bar.tsx';

const FORGET_TYPED = { keepDirty: false, keepDirtyValues: false } as const;

interface FormSectionProps<Values extends FieldValues> {
    readonly children: ReactNode;
    readonly explanation?: string;
    readonly isSaving: boolean;
    readonly onSave: (
        typed: Values,
        changed: ChangedValues<Values>,
    ) => Promise<SaveOutcome>;
    readonly title: string;
    readonly values: Values;
}

export function FormSection<Values extends FieldValues>({
    children,
    explanation,
    isSaving,
    onSave,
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
    const startAgain = (): void => form.reset(values, FORGET_TYPED);
    const startAfterSave = useEffectEvent(startAgain);

    useEffect(() => {
        if (timesSaved > 0) {
            startAfterSave();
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
            return;
        }
        outcome.wrong.forEach(({ isEmpty, name }, index) => {
            form.setError(
                name as Path<Values>,
                { type: isEmpty ? 'required' : 'validate' },
                { shouldFocus: index === 0 },
            );
        });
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
                    onSubmit={(event) => void form.handleSubmit(save)(event)}
                >
                    <div className="flex flex-col gap-y-6 px-6 py-4">
                        {children}
                    </div>
                    <SaveBar
                        isDirty={isDirty}
                        isSaving={isSaving}
                        onReset={startAgain}
                    />
                </form>
            </FormProvider>
        </Container>
    );
}
