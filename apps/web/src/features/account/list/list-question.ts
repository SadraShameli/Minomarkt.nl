import { Parameter } from '~/lib/parameters';

const PARAMETERS = [Parameter.Word, Parameter.Kind, Parameter.Page] as const;

export function ownListQuestion(
    read: (name: string) => string | null | undefined,
): string {
    const question = new URLSearchParams(
        PARAMETERS.flatMap((name) => {
            const value = read(name) ?? '';
            return value === '' ? [] : [[name, value]];
        }),
    ).toString();
    return question === '' ? '' : `?${question}`;
}
