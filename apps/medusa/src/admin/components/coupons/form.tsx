import { Combobox } from '@medusajs/dashboard/components';
import { Button, Drawer, Text, toast, usePrompt } from '@medusajs/ui';
import { DiscountKind } from '@minomarkt/money';
import { ProblemCode } from '@minomarkt/shared/problems';
import { LONGEST_NOTE } from '@minomarkt/shared/values/lengths';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import {
    FormProvider,
    useForm,
    useFormContext,
    useWatch,
} from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import { useConfirmedAction } from '~/admin/components/access/use-confirmed-action';
import { useDishes } from '~/admin/components/catalogue/catalogue-client';
import {
    type FieldPlace,
    FieldPlaceContext,
    useField,
} from '~/admin/components/field-place';
import {
    ChoiceField,
    LongTextField,
    SwitchField,
    TextField,
} from '~/admin/components/fields';
import { NotRead } from '~/admin/components/not-read';
import { FieldFrame } from '~/admin/components/settings/field-frame';
import {
    CouponWork,
    isErasedAddress,
} from '~/workflows/customers/coupon-input';
import { erasedText } from '~/workflows/customers/coupon-lines';

import {
    type CouponField,
    type CouponFormValues,
    fieldOf,
    readForm,
    valuesOf,
} from './form-values';
import {
    addressOf,
    type CouponChoice,
    COUPONS,
    COUPONS_KEY,
    type OpenedCoupon,
    readCategories,
    SavedCoupon,
} from './read-coupons';

const Ids = z.array(z.string());

const COUPON_FIELDS: FieldPlace = {
    emptyText: '',
    nameOf: (name) => name,
    onlyWholeNumbers: false,
    textKeyOf: (name) => `coupons:fields.${name}`,
};

interface CouponFormProps {
    readonly coupon: OpenedCoupon | null;
    readonly onClose: () => void;
    readonly onEdited: (isEdited: boolean) => void;
    readonly onSaved: (id: string) => void;
}

function ListField({
    choices,
    name,
}: {
    readonly choices: CouponChoice[];
    readonly name: string;
}) {
    const { frame, onBlur, onChange, ref, value } = useField(name);
    return (
        <FieldFrame {...frame}>
            {(control) => (
                <Combobox<string[]>
                    {...control}
                    displayMode="chips"
                    onBlur={onBlur}
                    onChange={(chosen) => {
                        onChange(chosen ?? []);
                    }}
                    options={choices}
                    ref={ref}
                    value={Ids.safeParse(value).data ?? []}
                />
            )}
        </FieldFrame>
    );
}

function PiecesField() {
    const { control } = useFormContext<CouponFormValues>();
    const kind = useWatch({ control, name: 'kind' });
    return kind === DiscountKind.Fixed ? null : (
        <TextField inputMode="numeric" name="maximumPieces" />
    );
}

function DishFields() {
    const { t } = useTranslation('coupons');
    const asked = {
        categories: useQuery({
            queryFn: readCategories,
            queryKey: [...COUPONS_KEY, 'categories'],
        }),
        dishes: useDishes(),
    };
    if (asked.categories.isError || asked.dishes.isError) {
        return (
            <NotRead
                failed={t('form.choicesFailed')}
                query={{
                    isError: true,
                    refetch: () =>
                        Promise.all([
                            asked.categories.refetch(),
                            asked.dishes.refetch(),
                        ]),
                }}
            />
        );
    }
    const { data: categories = [] } = asked.categories;
    const dishes = (asked.dishes.data ?? [])
        .map(({ id, name }) => ({ label: name, value: id }))
        .toSorted((one, other) => one.label.localeCompare(other.label, 'nl'));
    return (
        <>
            <ListField choices={dishes} name="onlyDishIds" />
            <ListField choices={categories} name="onlyCategoryIds" />
            <ListField choices={dishes} name="notDishIds" />
            <ListField choices={categories} name="notCategoryIds" />
        </>
    );
}

function CouponForm({ coupon, onClose, onEdited, onSaved }: CouponFormProps) {
    const { t } = useTranslation('coupons');
    const queryClient = useQueryClient();
    const { isRunning, run } = useConfirmedAction();
    const form = useForm<CouponFormValues>({
        defaultValues: valuesOf(coupon?.coupon ?? null),
    });
    const { isDirty } = form.formState;
    const [seen] = useState(coupon?.savedState);
    const isLocked = coupon?.isUsed ?? false;
    const erasedAddresses = (
        coupon?.coupon.conditions.allowedEmails ?? []
    ).filter(isErasedAddress);
    const erased = erasedText(erasedAddresses);

    useEffect(() => {
        onEdited(isDirty);
        return () => onEdited(false);
    }, [isDirty, onEdited]);

    function showFaults(faults: readonly CouponField[]): void {
        for (const [index, name] of faults.entries()) {
            form.setError(
                name,
                { type: 'validate' },
                { shouldFocus: index === 0 },
            );
        }
    }

    async function save(values: CouponFormValues): Promise<void> {
        const read = readForm(values, erasedAddresses);
        if ('faults' in read) {
            showFaults(read.faults);
            return;
        }
        const saved = await run(
            coupon === null
                ? {
                      address: COUPONS,
                      body: read.coupon,
                      title: t('questions.make'),
                  }
                : {
                      address: addressOf(coupon.id),
                      body: {
                          coupon: read.coupon,
                          seen,
                          work: CouponWork.Change,
                      },
                      title: t('questions.change'),
                  },
        );
        if (saved.isDone) {
            await queryClient.invalidateQueries({ queryKey: COUPONS_KEY });
            toast.success(t(coupon === null ? 'done.made' : 'done.changed'));
            onSaved(SavedCoupon.parse(saved.answer).id);
            return;
        }
        if (
            'problem' in saved &&
            saved.problem?.code === ProblemCode.ChangedMeanwhile
        ) {
            await queryClient.invalidateQueries({ queryKey: COUPONS_KEY });
        }
        if (
            'problem' in saved &&
            saved.problem?.code === ProblemCode.DetailsMissing
        ) {
            showFaults(
                saved.problem.values.fields.flatMap(
                    ({ field }) => fieldOf(field.split('.')) ?? [],
                ),
            );
        }
    }

    return (
        <FormProvider {...form}>
            <form
                className="flex min-h-0 flex-1 flex-col"
                noValidate
                onSubmit={(event) => void form.handleSubmit(save)(event)}
            >
                <Drawer.Body className="flex flex-1 flex-col gap-y-6 overflow-y-auto">
                    {isLocked && <Text size="small">{t('form.locked')}</Text>}
                    <TextField isLocked={isLocked} name="code" />
                    <ChoiceField
                        choices={Object.values(DiscountKind).map((kind) => ({
                            label: t(`kinds.${kind}`),
                            value: kind,
                        }))}
                        isLocked={isLocked}
                        name="kind"
                    />
                    <TextField
                        inputMode="decimal"
                        isLocked={isLocked}
                        name="amount"
                    />
                    <Text className="text-ui-fg-subtle" size="small">
                        {t('form.empty')}
                    </Text>
                    <TextField inputMode="decimal" name="minimum" />
                    <TextField inputMode="decimal" name="maximum" />
                    <SwitchField name="notWithOffers" />
                    <DishFields />
                    <LongTextField name="allowedEmails" />
                    {erased !== null && (
                        <Text className="text-ui-fg-subtle" size="small">
                            {t('form.erased', { addresses: erased })}
                        </Text>
                    )}
                    <PiecesField />
                    <TextField inputMode="numeric" name="timesPerPerson" />
                    <TextField inputMode="numeric" name="timesInTotal" />
                    <TextField name="startsOn" type="date" />
                    <TextField name="endsOn" type="date" />
                    <SwitchField name="standsAlone" />
                    <SwitchField
                        isLocked={coupon?.isWelcomeNow}
                        name="isWelcome"
                    />
                    <LongTextField longest={LONGEST_NOTE} name="note" />
                </Drawer.Body>
                <Drawer.Footer>
                    <Button onClick={onClose} type="button" variant="secondary">
                        {t('form.cancel')}
                    </Button>
                    <Button isLoading={isRunning} type="submit">
                        {t('form.save')}
                    </Button>
                </Drawer.Footer>
            </form>
        </FormProvider>
    );
}

function isListOpen({ target }: KeyboardEvent): boolean {
    return (
        target instanceof Element &&
        target.matches('[role="combobox"][aria-expanded="true"]')
    );
}

export function CouponDrawer({
    coupon,
    isOpen,
    onClose,
    onSaved,
}: Omit<CouponFormProps, 'onEdited'> & { readonly isOpen: boolean }) {
    const [isEdited, setIsEdited] = useState(false);
    const prompt = usePrompt();
    const { t } = useTranslation('coupons');
    const { t: access } = useTranslation('access');

    async function leave(): Promise<void> {
        const mayLeave =
            !isEdited ||
            (await prompt({
                cancelText: access('leave.stay'),
                confirmText: access('leave.leave'),
                description: access('leave.text'),
                title: access('leave.title'),
                variant: 'confirmation',
            }));
        if (mayLeave) {
            onClose();
        }
    }

    return (
        <Drawer
            onOpenChange={(opens) => {
                if (!opens) {
                    void leave();
                }
            }}
            open={isOpen}
        >
            <Drawer.Content
                aria-describedby={undefined}
                onEscapeKeyDown={(event) => {
                    if (isListOpen(event)) {
                        event.preventDefault();
                    } else if (isEdited) {
                        event.preventDefault();
                        setTimeout(() => void leave(), 0);
                    }
                }}
            >
                <Drawer.Header>
                    <Drawer.Title>
                        {t(
                            coupon === null
                                ? 'form.makeTitle'
                                : 'form.changeTitle',
                        )}
                    </Drawer.Title>
                </Drawer.Header>
                <FieldPlaceContext value={COUPON_FIELDS}>
                    <CouponForm
                        coupon={coupon}
                        onClose={() => void leave()}
                        onEdited={setIsEdited}
                        onSaved={onSaved}
                    />
                </FieldPlaceContext>
            </Drawer.Content>
        </Drawer>
    );
}
