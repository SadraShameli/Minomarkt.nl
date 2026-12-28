export interface Sample<Values = unknown> {
    name: string;
    values: Values;
}

export type Samples<Kind extends string> = Readonly<
    Partial<Record<Kind, readonly Sample[]>>
>;

export function named<Values>(name: string, values: Values): Sample<Values> {
    return { name, values };
}

export function usual<Values>(values: Values): Sample<Values>[] {
    return [named('Gewoon', values)];
}
