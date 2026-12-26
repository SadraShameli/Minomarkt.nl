import { Container, Heading, Text, toast } from '@medusajs/ui';
import type { ReactNode } from 'react';
import {
    type DefaultValues,
    type FieldValues,
    FormProvider,
    type Path,
    useForm,
} from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import type { SaveOutcome } from './catalogue-client.ts';
import { SaveBar } from './save-bar.tsx';

interface FormSectionProps<Values extends FieldValues> {
    readonly children: ReactNode;
    readonly explanation?: string;
    readonly isSaving: boolean;
    readonly onSave: (values: Values) => Promise<SaveOutcome>;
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
        resetOptions: { keepDirtyValues: true },
        values,
    });
    const { isDirty } = form.formState;

    async function save(typed: Values): Promise<void> {
        const outcome = await onSave(typed);
        if (outcome.isSaved) {
            form.reset(typed);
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
                    onSubmit={(event) => {
                        form.clearErrors();
                        void form.handleSubmit(save)(event);
                    }}
                >
                    <div className="flex flex-col gap-y-6 px-6 py-4">
                        {children}
                    </div>
                    <SaveBar
                        isDirty={isDirty}
                        isSaving={isSaving}
                        onReset={() => form.reset(values)}
                    />
                </form>
            </FormProvider>
        </Container>
    );
}
