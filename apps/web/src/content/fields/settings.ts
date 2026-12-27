import type { Condition } from 'payload';

export interface FieldSettings {
    readonly condition?: Condition;
    readonly description?: string;
    readonly label: string;
    readonly name: string;
    readonly required?: boolean;
}

export function adminOf({
    condition,
    description,
}: Pick<FieldSettings, 'condition' | 'description'>) {
    return {
        ...(condition === undefined ? {} : { condition }),
        ...(description === undefined ? {} : { description }),
    };
}
