import type { FieldValues } from 'react-hook-form';

const DETAILS = 'details';

export type ChangedValues<Values> = {
    [Name in keyof Values]?: Name extends typeof DETAILS
        ? Partial<Values[Name]>
        : Values[Name];
};

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function recordOf(value: unknown): Record<string, unknown> {
    return isRecord(value) ? value : {};
}

function isSame(one: unknown, other: unknown): boolean {
    if (Array.isArray(one) && Array.isArray(other)) {
        return (
            one.length === other.length &&
            one.every((item, index) => isSame(item, other[index]))
        );
    }
    if (isRecord(one) && isRecord(other)) {
        return [...new Set([...Object.keys(one), ...Object.keys(other)])].every(
            (name) => isSame(one[name], other[name]),
        );
    }
    return Object.is(one, other);
}

function differing(
    before: Record<string, unknown>,
    typed: Record<string, unknown>,
): [string, unknown][] {
    return Object.entries(typed).filter(
        ([name, value]) => !isSame(before[name], value),
    );
}

export function changedValues<Values extends FieldValues>(
    before: unknown,
    typed: Values,
): ChangedValues<Values> {
    const known = recordOf(before);
    return Object.fromEntries(
        differing(known, typed).map(([name, value]) => [
            name,
            name === DETAILS && isRecord(value)
                ? Object.fromEntries(differing(recordOf(known[DETAILS]), value))
                : value,
        ]),
    ) as ChangedValues<Values>;
}
