'use client';

import type { ClockTime } from '@minomarkt/shared/shapes/basics';
import type { PickupTime } from '@minomarkt/shared/shapes/pickup';
import { PickupTimeState } from '@minomarkt/shared/values/order';

import { CheckoutField } from '~/components/problem-text/checkout';
import { Field, FieldError, FieldLabel } from '~/components/ui/field';
import {
    NativeSelect,
    NativeSelectOption,
} from '~/components/ui/native-select';

import { fieldId } from './field-id';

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
    return (
        <Field className="mb-space-16-20" invalid={fault !== null}>
            <FieldLabel>
                Tijdstip <span aria-hidden>*</span>
            </FieldLabel>
            <NativeSelect
                aria-required
                id={ID}
                onChange={({ currentTarget }) => onChoose(currentTarget.value)}
                value={chosen ?? ''}
            >
                <NativeSelectOption disabled value="">
                    Kies een tijdstip
                </NativeSelectOption>
                {times
                    .filter(({ state }) => state !== PickupTimeState.NotOffered)
                    .map(({ end, start, state }) => {
                        const isFull = state === PickupTimeState.Full;
                        return (
                            <NativeSelectOption
                                disabled={isFull}
                                key={start}
                                value={start}
                            >
                                {`${start}–${end}${isFull ? ' (vol)' : ''}`}
                            </NativeSelectOption>
                        );
                    })}
            </NativeSelect>
            <FieldError>{fault}</FieldError>
        </Field>
    );
}
