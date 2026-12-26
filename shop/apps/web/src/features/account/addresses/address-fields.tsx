'use client';

import { LONGEST_NAME } from '@minomarkt/shared/shapes/basics';
import { useFormContext, useWatch } from 'react-hook-form';

import { TextField } from '../frame/text-field';
import { AddressLabel, type PlaceEntry } from './schema';
import { isTyped, splitStreet } from './street-number';
import { useAddressSearch } from './use-address-search';

const FIELDS = [
    { autoComplete: 'tel', name: 'phone', type: 'tel' },
    { autoComplete: 'organization', name: 'company', type: 'text' },
    { autoComplete: 'postal-code', name: 'postcode', type: 'text' },
    { autoComplete: 'address-line2', name: 'number', type: 'text' },
    { autoComplete: 'address-line1', name: 'street', type: 'text' },
    { autoComplete: 'address-level2', name: 'city', type: 'text' },
] as const;

const NEEDED: readonly (keyof PlaceEntry)[] = [
    'city',
    'number',
    'postcode',
    'street',
];

interface AddressFieldsProps {
    readonly id: string;
    readonly isNeeded: boolean;
}

export function AddressFields({ id, isNeeded }: AddressFieldsProps) {
    const { control, formState, getValues, register, setValue } =
        useFormContext<PlaceEntry>();
    const { dirtyFields, errors } = formState;
    const [postcode, number] = useWatch({
        control,
        name: ['postcode', 'number'],
    });
    const searchNote = `${id}-search`;

    const fill = (name: 'city' | 'number' | 'street', value: string): void => {
        setValue(name, value, { shouldDirty: true, shouldValidate: true });
    };

    const problem = useAddressSearch({
        isChanged: Boolean(dirtyFields.number ?? dirtyFields.postcode),
        number,
        onFound: ({ city, street }) => {
            fill('street', street);
            fill('city', city);
        },
        postcode,
    });

    const splitFilledStreet = (): void => {
        const parts = splitStreet(getValues());
        if (parts !== null) {
            fill('street', parts.street);
            fill('number', parts.number);
        }
    };

    return (
        <>
            {FIELDS.map(({ autoComplete, name, type }) => (
                <TextField
                    {...register(name)}
                    autoComplete={autoComplete}
                    error={errors[name]?.message}
                    id={`${id}-${name}`}
                    key={name}
                    label={AddressLabel[name]}
                    maxLength={LONGEST_NAME}
                    note={
                        name === 'postcode' || name === 'number'
                            ? searchNote
                            : undefined
                    }
                    onInput={
                        name === 'street'
                            ? ({ nativeEvent }) => {
                                  if (!isTyped(nativeEvent)) {
                                      window.setTimeout(splitFilledStreet);
                                  }
                              }
                            : undefined
                    }
                    required={isNeeded && NEEDED.includes(name)}
                    type={type}
                />
            ))}
            <p
                className="col-span-full text-16 font-bold text-primary-700 empty:hidden"
                id={searchNote}
                role="status"
            >
                {problem}
            </p>
        </>
    );
}
