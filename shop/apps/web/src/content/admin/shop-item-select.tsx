'use client';

import {
    Banner,
    type ReactSelectOption,
    SelectInput,
    useField,
    withCondition,
} from '@payloadcms/ui';
import type { OptionObject, StaticDescription, StaticLabel } from 'payload';

interface ShopItemSelectProps {
    readonly description?: StaticDescription;
    readonly hasMany: boolean;
    readonly label?: false | StaticLabel;
    readonly name: string;
    readonly options: OptionObject[] | null;
    readonly path: string;
    readonly readOnly?: boolean;
    readonly required?: boolean;
}

const GONE = 'Bestaat niet meer';
const NAME_UNKNOWN = 'Naam nu niet te lezen';

const GONE_NOTE =
    'Een van je keuzes bestaat niet meer in de webshop. Bezoekers zien die niet. Haal de keuze weg of kies iets anders.';
const NO_ANSWER_NOTE =
    'De webshop geeft nu geen antwoord, dus je kunt niets nieuws kiezen. Wat je al koos blijft staan. Laad de pagina zo opnieuw.';

function listOf(value: string | string[] | null | undefined): string[] {
    if (Array.isArray(value)) {
        return value;
    }
    return value ? [value] : [];
}

function idOf({ value }: ReactSelectOption): string {
    return String(value);
}

function ShopItemSelectField({
    description,
    hasMany,
    label,
    name,
    options,
    path: pathOfField,
    readOnly = false,
    required,
}: ShopItemSelectProps) {
    const { disabled, path, setValue, showError, value } = useField<
        string | string[] | null
    >({ potentiallyStalePath: pathOfField });
    const known = options ?? [];
    const unknown = listOf(value).filter(
        (id) => !known.some((option) => option.value === id),
    );
    const change = (chosen: null | ReactSelectOption | ReactSelectOption[]) => {
        if (Array.isArray(chosen)) {
            setValue(chosen.map(idOf));
            return;
        }
        setValue(chosen === null ? null : idOf(chosen));
    };
    return (
        <SelectInput
            AfterInput={
                options === null ? (
                    <Banner>{NO_ANSWER_NOTE}</Banner>
                ) : (
                    unknown.length > 0 && <Banner>{GONE_NOTE}</Banner>
                )
            }
            description={description}
            hasMany={hasMany}
            label={label === false ? undefined : label}
            name={name}
            onChange={change}
            options={[
                ...known,
                ...unknown.map((id) => ({
                    label: options === null ? NAME_UNKNOWN : GONE,
                    value: id,
                })),
            ]}
            path={path}
            readOnly={readOnly || disabled}
            required={required}
            showError={showError}
            value={value ?? undefined}
        />
    );
}

export const ShopItemSelect = withCondition(ShopItemSelectField);
