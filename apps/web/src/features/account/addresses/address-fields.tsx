'use client';

import { ProblemCode } from '@minomarkt/shared/problems';
import type { PostcodeQuestion } from '@minomarkt/shared/shapes/addresses';
import { isProblem, type Refusal } from '@minomarkt/shared/shapes/answers';
import { useTranslations } from 'next-intl';
import { type ComponentProps, useEffect, useRef, useState } from 'react';
import { useFormContext, useFormState } from 'react-hook-form';

import { FormTextField } from '~/components/form-fields';
import { FieldDescription } from '~/components/ui/field';

import { searchAddress } from './actions';
import { cleanPostcode, isPostcode } from './postcode';
import {
    type AddressEntry,
    type AddressText,
    isTyped,
    splitNumber,
    splitStreet,
} from './schema';

const TYPING_PAUSE = 350;

const LEFT_TO_RIGHT = { dir: 'ltr' } as const;

const INPUTS: Readonly<
    Record<
        AddressText,
        Pick<
            ComponentProps<'input'>,
            'autoComplete' | 'className' | 'dir' | 'type'
        >
    >
> = {
    address_1: { autoComplete: 'address-line1' },
    address_2: { autoComplete: 'address-line2' },
    address_name: { autoComplete: 'off' },
    city: { autoComplete: 'address-level2' },
    company: { autoComplete: 'organization' },
    first_name: { autoComplete: 'given-name' },
    last_name: { autoComplete: 'family-name' },
    phone: { ...LEFT_TO_RIGHT, autoComplete: 'tel', type: 'tel' },
    postal_code: { ...LEFT_TO_RIGHT, autoComplete: 'postal-code' },
};

const SEARCHED_BY: ReadonlySet<AddressText> = new Set([
    'address_2',
    'postal_code',
]);

function useSearchFault(): (problem: Refusal | null) => string {
    const problems = useTranslations('problems.account');
    const t = useTranslations('account.addresses.errors');

    return (problem) => {
        switch (problem?.code) {
            case ProblemCode.PostcodeInvalid: {
                return problems('postcodeInvalid');
            }
            case ProblemCode.DetailsMissing: {
                return t('noNumber');
            }
            case ProblemCode.PostcodeUnknown: {
                return problems('postcodeUnknown');
            }
            default: {
                return problems('postcodeUnavailable');
            }
        }
    };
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
    const searchFault = useSearchFault();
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
            setFault(searchFault(answer));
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
    readonly hasSearch: boolean;
    readonly names: readonly AddressText[];
    readonly requiredNames?: readonly AddressText[];
}

export function AddressFields({
    hasSearch,
    names,
    requiredNames = [],
}: AddressFieldsProps) {
    const t = useTranslations('account.addresses.labels');
    const { control, getValues, register, setValue } =
        useFormContext<AddressEntry>();
    const { defaultValues, errors, isSubmitted } = useFormState({ control });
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
                shouldValidate: isSubmitted,
            });
            searchSoon();
        }
    }

    return names.map((name) => {
        const note = name === 'postal_code' ? searchText : null;
        const field = register(name);
        return (
            <FormTextField
                {...field}
                {...INPUTS[name]}
                defaultValue={defaultValues?.[name]}
                error={errors[name]?.message}
                isRequired={requiredNames.includes(name)}
                key={name}
                label={t(name)}
                note={
                    hasSearch &&
                    name === 'postal_code' && (
                        <div role="status">
                            {note && (
                                <FieldDescription>{note}</FieldDescription>
                            )}
                        </div>
                    )
                }
                onChange={(event) => {
                    void field.onChange(event);
                    if (SEARCHED_BY.has(name)) {
                        searchSoon();
                    }
                    if (name === 'address_1' && !isTyped(event.nativeEvent)) {
                        window.setTimeout(moveNumber, 0);
                    }
                }}
                width={name === 'address_name' ? 'wide' : 'half'}
            />
        );
    });
}
