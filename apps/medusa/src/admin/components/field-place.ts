import { createContext, type ReactNode, useContext } from 'react';
import { useController, useFormContext } from 'react-hook-form';

export interface FieldPlace {
    readonly emptyText: '' | null;
    readonly nameOf: (name: string) => string;
    readonly onlyWholeNumbers: boolean;
    readonly textKeyOf: (name: string) => string;
}

export interface OwnTexts {
    readonly hint?: ReactNode;
    readonly textName?: string;
}

export const FieldPlaceContext = createContext<FieldPlace | null>(null);

function useFieldPlace(): FieldPlace {
    const place = useContext(FieldPlaceContext);
    if (place === null) {
        throw new Error('A field stands outside its form');
    }
    return place;
}

export function useField(
    name: string,
    { hint, textName = name }: OwnTexts = {},
) {
    const { emptyText, nameOf, onlyWholeNumbers, textKeyOf } = useFieldPlace();
    const { control } = useFormContext();
    const { field, fieldState } = useController({
        control,
        name: nameOf(name),
    });
    const value: unknown = field.value;
    return {
        emptyText,
        frame: {
            hint,
            isEmpty: value === '' || value === null || value === undefined,
            isWrong: fieldState.invalid,
            textKey: textKeyOf(textName),
        },
        onBlur: field.onBlur,
        onChange: field.onChange,
        onlyWholeNumbers,
        ref: field.ref,
        value,
    };
}
