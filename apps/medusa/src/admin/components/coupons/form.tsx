import { Combobox } from '@medusajs/dashboard/components';
import {
    Button,
    Drawer,
    Input,
    Select,
    Switch,
    Text,
    Textarea,
    toast,
    usePrompt,
} from '@medusajs/ui';
import { DiscountKind } from '@minomarkt/money';
import { ProblemCode } from '@minomarkt/shared/problems';
import { LONGEST_NOTE } from '@minomarkt/shared/shapes/basics';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import {
    FormProvider,
    useController,
    useForm,
    useFormContext,
    useWatch,
} from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { isErasedAddress } from '~/workflows/customers/coupon-input';
import { erasedText } from '~/workflows/customers/coupon-lines';

import { useConfirmedAction } from '../access/use-confirmed-action.tsx';
import { useDishes } from '../catalogue/catalogue-client.ts';
import { CALM_WHEN_WRONG, FieldFrame } from '../settings/field-frame.tsx';
import {
    type CouponField,
    type CouponFormValues,
    fieldOf,
    readForm,
    valuesOf,
} from './form-values.ts';
import {
    addressOf,
    type CouponChoice,
    COUPONS,
    COUPONS_KEY,
    type OpenedCoupon,
    readCategories,
    SavedCoupon,
} from './read-coupons.ts';

type NameOf<Value> = {
    [Name in CouponField]: CouponFormValues[Name] extends Value ? Name : never;
}[CouponField];

type TextName = Exclude<NameOf<string>, 'kind'>;

interface CouponFormProps {
    readonly coupon: OpenedCoupon | null;
    readonly onClose: () => void;
    readonly onEdited: (isEdited: boolean) => void;
    readonly onSaved: (id: string) => void;
}

interface TextFieldProps {
    readonly inputMode?: 'decimal' | 'numeric';
    readonly isLocked?: boolean;
    readonly name: TextName;
    readonly type?: 'date' | 'text';
}

function useField(name: CouponField) {
    const { control } = useFormContext<CouponFormValues>();
    const { field, fieldState } = useController({ control, name });
    return {
        field,
        frame: {
            isEmpty: field.value === '',
            isWrong: fieldState.invalid,
            textKey: `coupons:fields.${name}`,
        },
    };
}

function TextField({
    inputMode,
    isLocked = false,
    name,
    type = 'text',
}: TextFieldProps) {
    const { field, frame } = useField(name);
    return (
        <FieldFrame {...frame}>
            {(control) => (
                <Input
                    {...control}
                    className={CALM_WHEN_WRONG}
                    disabled={isLocked}
                    inputMode={inputMode}
                    onBlur={field.onBlur}
                    onChange={field.onChange}
                    ref={field.ref}
                    type={type}
                    value={String(field.value)}
                />
            )}
        </FieldFrame>
    );
}

function LongTextField({
    maxLength,
    name,
}: {
    readonly maxLength?: number;
    readonly name: TextName;
}) {
    const { field, frame } = useField(name);
    return (
        <FieldFrame {...frame}>
            {(control) => (
                <Textarea
                    {...control}
                    className={CALM_WHEN_WRONG}
                    maxLength={maxLength}
                    onBlur={field.onBlur}
                    onChange={field.onChange}
                    ref={field.ref}
                    value={String(field.value)}
                />
            )}
        </FieldFrame>
    );
}

function SwitchField({
    isLocked = false,
    name,
}: {
    readonly isLocked?: boolean;
    readonly name: NameOf<boolean>;
}) {
    const { field, frame } = useField(name);
    return (
        <FieldFrame {...frame} isBeside>
            {(control) => (
                <Switch
                    {...control}
                    checked={field.value === true}
                    disabled={isLocked}
                    onBlur={field.onBlur}
                    onCheckedChange={field.onChange}
                    ref={field.ref}
                />
            )}
        </FieldFrame>
    );
}

function KindField({ isLocked }: { readonly isLocked: boolean }) {
    const { field, frame } = useField('kind');
    const { t } = useTranslation('coupons');
    return (
        <FieldFrame {...frame}>
            {(control) => (
                <Select
                    disabled={isLocked}
                    onValueChange={field.onChange}
                    value={String(field.value)}
                >
                    <Select.Trigger
                        {...control}
                        onBlur={field.onBlur}
                        ref={field.ref}
                    >
                        <Select.Value />
                    </Select.Trigger>
                    <Select.Content>
                        {Object.values(DiscountKind).map((kind) => (
                            <Select.Item key={kind} value={kind}>
                                {t(`kinds.${kind}`)}
                            </Select.Item>
                        ))}
                    </Select.Content>
                </Select>
            )}
        </FieldFrame>
    );
}

function ListField({
    choices,
    name,
}: {
    readonly choices: CouponChoice[];
    readonly name: NameOf<string[]>;
}) {
    const { field, frame } = useField(name);
    return (
        <FieldFrame {...frame}>
            {(control) => (
                <Combobox<string[]>
                    {...control}
                    displayMode="chips"
                    onBlur={field.onBlur}
                    onChange={(chosen) => {
                        field.onChange(chosen ?? []);
                    }}
                    options={choices}
                    ref={field.ref}
                    value={Array.isArray(field.value) ? field.value : []}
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
            <div className="flex flex-col items-start gap-y-2">
                <Text role="alert" size="small">
                    {t('form.choicesFailed')}
                </Text>
                <Button
                    onClick={() => {
                        void asked.categories.refetch();
                        void asked.dishes.refetch();
                    }}
                    size="small"
                    type="button"
                    variant="secondary"
                >
                    {t('retry')}
                </Button>
            </div>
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
        faults.forEach((name, index) => {
            form.setError(
                name,
                { type: 'validate' },
                { shouldFocus: index === 0 },
            );
        });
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
                      body: { coupon: read.coupon, seen, switchOn: false },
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
                    <KindField isLocked={isLocked} />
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
                    <LongTextField maxLength={LONGEST_NOTE} name="note" />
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

    async function leave(): Promise<void> {
        const mayLeave =
            !isEdited ||
            (await prompt({
                cancelText: t('form.stay'),
                confirmText: t('form.leave'),
                description: t('form.leaveText'),
                title: t('form.leaveTitle'),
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
                <CouponForm
                    coupon={coupon}
                    onClose={() => void leave()}
                    onEdited={setIsEdited}
                    onSaved={onSaved}
                />
            </Drawer.Content>
        </Drawer>
    );
}
