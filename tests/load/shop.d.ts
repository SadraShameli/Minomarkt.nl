interface Asked {
    readonly json: () => unknown;
}

export interface Shop {
    readonly read: (name: string, path: string) => Asked;
    readonly send: (
        name: string,
        path: string,
        question: { readonly body: object },
    ) => Asked;
}

export interface Start {
    readonly startAt: number;
}

export function forEachPerson(
    steps: (shop: Shop, person: number) => void,
): (start: Start) => void;

export function optionsFor(wanted?: {
    readonly longest?: string;
    readonly people?: number;
    readonly rounds?: number;
    readonly thresholds?: Readonly<Record<string, readonly string[]>>;
}): object;

export function setup(): Start;
