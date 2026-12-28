'use client';

import type { ClockTime } from '@minomarkt/shared/shapes/basics';
import type { PickupTime } from '@minomarkt/shared/shapes/pickup';
import { PickupTimeState } from '@minomarkt/shared/values/order';
import { useLocale, useTranslations } from 'next-intl';

import { FormField } from '~/components/form-fields';
import { CheckoutField } from '~/components/problem-text/checkout';
import {
    NativeSelect,
    NativeSelectOption,
} from '~/components/ui/native-select';
import { pickupClockText } from '~/lib/dutch';

import { fieldId } from './schema';

const ID = fieldId(CheckoutField.Time);

export function TimeSelect({
    chosen,
    fault,
    onChoose,
    times,
}: {
    readonly chosen: ClockTime | null;
    readonly fault: string | null;
    readonly onChoose: (start: ClockTime) => void;
    readonly times: readonly PickupTime[];
}) {
    const t = useTranslations('checkout.pickup');
    const locale = useLocale();

    return (
        <FormField
            className="mb-space-16-20"
            error={fault}
            isRequired
            label={t('time')}
        >
            <NativeSelect
                aria-required
                id={ID}
                onChange={({ currentTarget }) => onChoose(currentTarget.value)}
                value={chosen ?? ''}
            >
                <NativeSelectOption disabled value="">
                    {t('timeChoice')}
                </NativeSelectOption>
                {times
                    .filter(({ state }) => state !== PickupTimeState.NotOffered)
                    .map(({ end, start, state }) => {
                        const isFull = state === PickupTimeState.Full;
                        const time = pickupClockText({ end, start }, locale);
                        return (
                            <NativeSelectOption
                                disabled={isFull}
                                key={start}
                                value={start}
                            >
                                {isFull ? t('full', { time }) : time}
                            </NativeSelectOption>
                        );
                    })}
            </NativeSelect>
        </FormField>
    );
}
