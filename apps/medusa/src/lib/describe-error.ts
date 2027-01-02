import { z } from 'zod';

const MOST_FAULTS = 5;
const UNKNOWN = 'Unknown error';
const NAME = /^[A-Za-z]\w{0,59}$/;
const MARK = /^(?:shop:)?\w{2,40}$/;
const PROBLEM_FILE = 'src/lib/problem.ts';
const OWN_FILE = /(?:apps|packages)\/([^\s()]+\.[jt]sx?:\d+)/;

const mark = z.string().regex(MARK).optional().catch(undefined);

const Thrown = z.object({
    code: mark,
    error_code: z.number().optional().catch(undefined),
    message: z.string(),
    name: z.string().regex(NAME).catch('Error'),
    stack: z.string().catch(''),
    status: z.number().optional().catch(undefined),
    type: mark,
});

function placeOf(stack: string): string {
    const place = stack
        .split('\n')
        .filter((line) => /^\s*at\s/.test(line))
        .filter(
            (line) =>
                !line.includes('node_modules') && !line.includes(PROBLEM_FILE),
        )
        .map((line) => OWN_FILE.exec(line)?.[1])
        .find((found) => found !== undefined);
    return place === undefined ? '' : ` at ${place}`;
}

function describeFault(fault: unknown, withPlace: boolean): string {
    const thrown = Thrown.safeParse(fault);
    if (!thrown.success) {
        return UNKNOWN;
    }
    const { code, error_code, name, stack, status, type } = thrown.data;
    const detail = status ?? error_code ?? code ?? type;
    const kind = detail === undefined ? name : `${name} ${detail}`;
    return withPlace ? `${kind}${placeOf(stack)}` : kind;
}

function faultsIn(error: unknown): unknown[] {
    return error instanceof AggregateError
        ? error.errors.flatMap(faultsIn)
        : [error];
}

export function describeError(error: unknown): string {
    if (!(error instanceof AggregateError)) {
        return describeFault(error, false);
    }
    const faults = [
        ...new Set(faultsIn(error).map((fault) => describeFault(fault, true))),
    ];
    const more = faults.length - MOST_FAULTS;
    return `${error.name}: ${faults.slice(0, MOST_FAULTS).join('; ')}${
        more > 0 ? `; ${more} more` : ''
    }`;
}
