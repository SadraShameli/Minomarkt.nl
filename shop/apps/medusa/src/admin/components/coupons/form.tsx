import {
    Button,
    Drawer,
    Input,
    Label,
    Select,
    Switch,
    Text,
    Textarea,
    toast,
} from '@medusajs/ui';
import { DiscountKind } from '@minomarkt/money';
import { ProblemCode } from '@minomarkt/shared/problems';
import { LONGEST_NOTE } from '@minomarkt/shared/shapes/basics';
import { useQueryClient } from '@tanstack/react-query';
import { type FormEvent, type ReactNode, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';

import {
    couponAddress,
    COUPONS,
    COUPONS_KEY,
    type OpenedCoupon,
    useCouponChoices,
} from '../../lib/coupons/api.ts';
import { useConfirmedAction } from '../access/use-confirmed-action.tsx';
import { Fault, Line } from '../customers/block.tsx';
import { ChoiceList } from './choice-list.tsx';
import {
    type CouponField,
    couponOf,
    type CouponValues,
    EMPTY_COUPON,
    fieldOfFault,
    valuesOf,
    wrongFields,
} from './form-values.ts';

type TextField =
    | 'amount'
    | 'code'
    | 'endsOn'
    | 'maximum'
    | 'maximumPieces'
    | 'minimum'
    | 'startsOn'
    | 'timesInTotal'
    | 'timesPerPerson';

type SwitchField = 'isWelcome' | 'notWithOffers' | 'standsAlone';

const Saved = z.object({ id: z.string() });

interface CouponFormProps {
    readonly coupon: OpenedCoupon | null;
    readonly onDone: (id: string) => void;
}

interface CouponDrawerProps {
    readonly children: ReactNode;
    readonly coupon?: OpenedCoupon;
    readonly onSaved?: (id: string) => void;
}

function CouponForm({ coupon, onDone }: CouponFormProps) {
    const { t } = useTranslation('customers');
    const client = useQueryClient();
    const form = useId();
    const choices = useCouponChoices();
    const { isRunning, run } = useConfirmedAction();
    const [values, setValues] = useState<CouponValues>(
        coupon === null ? EMPTY_COUPON : valuesOf(coupon.coupon),
    );
    const [faults, setFaults] = useState<readonly CouponField[]>([]);
    const isLocked = coupon?.isUsed ?? false;

    function change(changes: Partial<CouponValues>): void {
        setValues((before) => ({ ...before, ...changes }));
    }

    async function save(event: FormEvent): Promise<void> {
        event.preventDefault();
        const wrong = wrongFields(values);
        setFaults(wrong);
        if (wrong.length > 0) {
            return;
        }
        const input = couponOf(values);
        const outcome = await run({
            address: coupon === null ? COUPONS : couponAddress(coupon.id),
            body: coupon === null ? input : { coupon: input },
            confirmText: t('coupons.form.confirm'),
            title: t(
                coupon === null
                    ? 'coupons.form.makeQuestion'
                    : 'coupons.form.changeQuestion',
            ),
        });
        if (outcome.isDone) {
            const { id } = Saved.parse(outcome.answer);
            toast.success(t('coupons.form.saved'));
            await client.invalidateQueries({ queryKey: COUPONS_KEY });
            onDone(id);
            return;
        }
        if (
            'problem' in outcome &&
            outcome.problem?.code === ProblemCode.DetailsMissing
        ) {
            setFaults(
                outcome.problem.values.fields.flatMap(
                    ({ field }) => fieldOfFault(field) ?? [],
                ),
            );
        }
    }

    function faultText(name: CouponField) {
        return (
            faults.includes(name) && (
                <Text id={`${form}-${name}-fault`} role="alert" size="small">
                    {t(`coupons.faults.${name}`)}
                </Text>
            )
        );
    }

    function input(
        name: TextField,
        props: Readonly<Record<string, unknown>> = {},
    ) {
        const id = `${form}-${name}`;
        const isWrong = faults.includes(name);
        return (
            <div className="flex flex-col gap-y-2">
                <Label htmlFor={id} size="small">
                    {t(`coupons.fields.${name}`)}
                </Label>
                <Input
                    aria-describedby={isWrong ? `${id}-fault` : undefined}
                    aria-invalid={isWrong}
                    id={id}
                    onChange={({ target }) => change({ [name]: target.value })}
                    value={values[name]}
                    {...props}
                />
                {faultText(name)}
            </div>
        );
    }

    function toggle(name: SwitchField, isDisabled = false) {
        const id = `${form}-${name}`;
        return (
            <div className="flex items-center gap-x-3">
                <Switch
                    checked={values[name]}
                    disabled={isDisabled}
                    id={id}
                    onCheckedChange={(checked) => change({ [name]: checked })}
                />
                <Label htmlFor={id} size="small">
                    {t(`coupons.fields.${name}`)}
                </Label>
            </div>
        );
    }

    return (
        <form
            className="flex flex-1 flex-col overflow-hidden"
            onSubmit={(event) => void save(event)}
        >
            <Drawer.Body className="flex flex-1 flex-col gap-y-6 overflow-auto">
                {isLocked && (
                    <Text size="small">{t('coupons.form.locked')}</Text>
                )}
                {input('code', { autoComplete: 'off', disabled: isLocked })}
                <div className="flex flex-col gap-y-2">
                    <Label htmlFor={`${form}-kind`} size="small">
                        {t('coupons.fields.kind')}
                    </Label>
                    <Select
                        disabled={isLocked}
                        onValueChange={(next) => {
                            const kind = Object.values(DiscountKind).find(
                                (one) => one === next,
                            );
                            if (kind) {
                                change({ kind });
                            }
                        }}
                        value={values.kind}
                    >
                        <Select.Trigger id={`${form}-kind`}>
                            <Select.Value />
                        </Select.Trigger>
                        <Select.Content>
                            {Object.values(DiscountKind).map((kind) => (
                                <Select.Item key={kind} value={kind}>
                                    {t(`coupons.kinds.${kind}`)}
                                </Select.Item>
                            ))}
                        </Select.Content>
                    </Select>
                </div>
                {input('amount', {
                    disabled: isLocked,
                    inputMode: 'decimal',
                })}
                {input('minimum', { inputMode: 'decimal' })}
                {input('maximum', { inputMode: 'decimal' })}
                {input('timesPerPerson', { inputMode: 'numeric' })}
                {input('timesInTotal', { inputMode: 'numeric' })}
                {input('startsOn', { type: 'date' })}
                {input('endsOn', { type: 'date' })}
                {values.kind !== DiscountKind.Fixed &&
                    input('maximumPieces', { inputMode: 'numeric' })}
                {toggle('notWithOffers')}
                {toggle('standsAlone')}
                {choices.isPending && <Line>{t('loading')}</Line>}
                {choices.isError && (
                    <Fault onRetry={() => void choices.refetch()} />
                )}
                {choices.data && (
                    <>
                        <ChoiceList
                            choices={choices.data.dishes}
                            label={t('coupons.fields.onlyDishIds')}
                            onChange={(onlyDishIds) => change({ onlyDishIds })}
                            value={values.onlyDishIds}
                        />
                        <ChoiceList
                            choices={choices.data.categories}
                            label={t('coupons.fields.onlyCategoryIds')}
                            onChange={(onlyCategoryIds) =>
                                change({ onlyCategoryIds })
                            }
                            value={values.onlyCategoryIds}
                        />
                        {faultText('onlyChoices')}
                        <ChoiceList
                            choices={choices.data.dishes}
                            label={t('coupons.fields.notDishIds')}
                            onChange={(notDishIds) => change({ notDishIds })}
                            value={values.notDishIds}
                        />
                        <ChoiceList
                            choices={choices.data.categories}
                            label={t('coupons.fields.notCategoryIds')}
                            onChange={(notCategoryIds) =>
                                change({ notCategoryIds })
                            }
                            value={values.notCategoryIds}
                        />
                        {faultText('notChoices')}
                    </>
                )}
                <div className="flex flex-col gap-y-2">
                    <Label htmlFor={`${form}-emails`} size="small">
                        {t('coupons.fields.emails')}
                    </Label>
                    <Textarea
                        id={`${form}-emails`}
                        onChange={({ target }) =>
                            change({ emails: target.value })
                        }
                        rows={3}
                        value={values.emails}
                    />
                    <Text className="text-ui-fg-subtle" size="small">
                        {t('coupons.form.emailsHint')}
                    </Text>
                    {values.erasedEmails.length > 0 && (
                        <div className="flex items-center gap-x-3">
                            <Text size="small">
                                {t('coupons.form.erased', {
                                    count: values.erasedEmails.length,
                                })}
                            </Text>
                            <Button
                                onClick={() => change({ erasedEmails: [] })}
                                size="small"
                                type="button"
                                variant="secondary"
                            >
                                {t('coupons.form.removeErased')}
                            </Button>
                        </div>
                    )}
                    {faultText('emails')}
                </div>
                {toggle('isWelcome', coupon?.isWelcomeNow)}
                {faultText('isWelcome')}
                <div className="flex flex-col gap-y-2">
                    <Label htmlFor={`${form}-note`} size="small">
                        {t('coupons.fields.note')}
                    </Label>
                    <Textarea
                        id={`${form}-note`}
                        maxLength={LONGEST_NOTE}
                        onChange={({ target }) =>
                            change({ note: target.value })
                        }
                        rows={2}
                        value={values.note}
                    />
                </div>
            </Drawer.Body>
            <Drawer.Footer>
                <Drawer.Close asChild>
                    <Button type="button" variant="secondary">
                        {t('coupons.form.cancel')}
                    </Button>
                </Drawer.Close>
                <Button isLoading={isRunning} type="submit">
                    {t('coupons.form.next')}
                </Button>
            </Drawer.Footer>
        </form>
    );
}

export function CouponDrawer({ children, coupon, onSaved }: CouponDrawerProps) {
    const { t } = useTranslation('customers');
    const [isOpen, setIsOpen] = useState(false);
    return (
        <Drawer onOpenChange={setIsOpen} open={isOpen}>
            <Drawer.Trigger asChild>{children}</Drawer.Trigger>
            <Drawer.Content>
                <Drawer.Header>
                    <Drawer.Title>
                        {t(
                            coupon === undefined
                                ? 'coupons.make'
                                : 'coupons.change',
                        )}
                    </Drawer.Title>
                    <Drawer.Description>
                        {coupon?.coupon.code ?? t('coupons.form.explanation')}
                    </Drawer.Description>
                </Drawer.Header>
                <CouponForm
                    coupon={coupon ?? null}
                    onDone={(id) => {
                        setIsOpen(false);
                        onSaved?.(id);
                    }}
                />
            </Drawer.Content>
        </Drawer>
    );
}
