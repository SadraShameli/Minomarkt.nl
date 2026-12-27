'use client';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { PostcodeQuestion } from '@minomarkt/shared/shapes/addresses';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import { type ComponentProps, useEffect, useId, useRef, useState } from 'react';
import { useFormContext } from 'react-hook-form';

import {
    Field,
    FieldDescription,
    FieldError,
    FieldLabel,
} from '~/components/ui/field';
import { Input } from '~/components/ui/input';

import { searchAddress } from './actions';
import {
    ADDRESS_LABELS,
    type AddressEntry,
    type AddressText,
    cleanPostcode,
    type FaultTexts,
    isPostcode,
} from './schema';
import { isTyped, splitNumber, splitStreet } from './street-number';

const TYPING_PAUSE = 350;

const NO_SEARCH =
    'Adressen zoeken werkt nu niet. Vul je straat en plaats zelf in.';

const INPUTS: Readonly<
    Record<AddressText, Pick<ComponentProps<'input'>, 'autoComplete' | 'type'>>
> = {
    address_1: { autoComplete: 'address-line1' },
    address_2: { autoComplete: 'address-line2' },
    address_name: { autoComplete: 'off' },
    city: { autoComplete: 'address-level2' },
    company: { autoComplete: 'organization' },
    first_name: { autoComplete: 'given-name' },
    last_name: { autoComplete: 'family-name' },
    phone: { autoComplete: 'tel', type: 'tel' },
    postal_code: { autoComplete: 'postal-code' },
};

const SEARCHED_BY: ReadonlySet<AddressText> = new Set([
    'address_2',
    'postal_code',
]);

function searchFault({ code }: Refusal): string {
    switch (code) {
        case ProblemCode.PostcodeInvalid: {
            return 'Ongeldige postcode.';
        }
        case ProblemCode.DetailsMissing: {
            return 'Huisnummer ontbreekt.';
        }
        case ProblemCode.PostcodeUnknown: {
            return 'Adres niet gevonden.';
        }
        default: {
            return NO_SEARCH;
        }
    }
}

function questionOf(
    postcode: string,
    typedNumber: string,
): PostcodeQuestion | null {
    const parts = splitNumber(typedNumber);
    return isPostcode(postcode) && parts !== null
        ? { ...parts, postcode: cleanPostcode(postcode) }
        : null;
}

function useAddressSearch(isOn: boolean) {
    const { getValues, setValue } = useFormContext<AddressEntry>();
    const [fault, setFault] = useState<string | null>(null);
    const clock = useRef(0);
    const latest = useRef('');

    useEffect(() => () => window.clearTimeout(clock.current), []);

    async function search(): Promise<void> {
        const question = questionOf(
            getValues('postal_code'),
            getValues('address_2'),
        );
        const key = question === null ? '' : Object.values(question).join('|');
        if (key === latest.current) {
            return;
        }
        latest.current = key;
        if (question === null) {
            setFault(null);
            return;
        }
        const answer = await searchAddress(question).catch(() => null);
        if (latest.current !== key) {
            return;
        }
        if (answer === null || isProblem(answer)) {
            setFault(answer === null ? NO_SEARCH : searchFault(answer));
            return;
        }
        setFault(null);
        for (const [name, text] of [
            ['address_1', answer.street],
            ['city', answer.city],
        ] as const) {
            setValue(name, text, { shouldDirty: true, shouldValidate: true });
        }
    }

    return {
        fault,
        searchSoon: () => {
            if (!isOn) {
                return;
            }
            window.clearTimeout(clock.current);
            clock.current = window.setTimeout(() => {
                void search();
            }, TYPING_PAUSE);
        },
    };
}

interface AddressFieldsProps {
    readonly faults?: FaultTexts;
    readonly hasSearch: boolean;
    readonly names: readonly AddressText[];
    readonly requiredNames?: readonly AddressText[];
}

export function AddressFields({
    faults = {},
    hasSearch,
    names,
    requiredNames = [],
}: AddressFieldsProps) {
    const id = useId();
    const { formState, getValues, register, setValue } =
        useFormContext<AddressEntry>();
    const { fault: searchText, searchSoon } = useAddressSearch(hasSearch);

    function moveNumber(): void {
        const split = splitStreet({
            number: getValues('address_2'),
            street: getValues('address_1'),
        });
        if (split !== null) {
            setValue('address_1', split.street, { shouldDirty: true });
            setValue('address_2', split.number, {
                shouldDirty: true,
                shouldValidate: formState.isSubmitted,
            });
            searchSoon();
        }
    }

    return names.map((name) => {
        const error = formState.errors[name]?.message ?? faults[name];
        const isRequired = requiredNames.includes(name);
        const note = name === 'postal_code' ? searchText : null;
        const field = register(name);
        const describedBy = [
            ...(error ? [`${id}-${name}-error`] : []),
            ...(note ? [`${id}-${name}-note`] : []),
        ].join(' ');
        return (
            <Field
                data-invalid={error !== undefined}
                key={name}
                width={name === 'address_name' ? 'wide' : 'half'}
            >
                <FieldLabel>
                    {ADDRESS_LABELS[name]}
                    {isRequired && <span aria-hidden> *</span>}
                </FieldLabel>
                <Input
                    {...field}
                    {...INPUTS[name]}
                    aria-describedby={describedBy || undefined}
                    aria-invalid={error !== undefined}
                    aria-required={isRequired}
                    defaultValue={formState.defaultValues?.[name]}
                    id={`${id}-${name}`}
                    onChange={(event) => {
                        void field.onChange(event);
                        if (SEARCHED_BY.has(name)) {
                            searchSoon();
                        }
                        if (
                            name === 'address_1' &&
                            !isTyped(event.nativeEvent)
                        ) {
                            window.setTimeout(moveNumber, 0);
                        }
                    }}
                />
                <FieldError id={`${id}-${name}-error`}>{error}</FieldError>
                {hasSearch && name === 'postal_code' && (
                    <div role="status">
                        {note && (
                            <FieldDescription id={`${id}-${name}-note`}>
                                {note}
                            </FieldDescription>
                        )}
                    </div>
                )}
            </Field>
        );
    });
}
