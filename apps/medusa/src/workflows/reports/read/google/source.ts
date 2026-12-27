import type { Day } from '@minomarkt/shared/shapes/basics';
import type { ReportBlock } from '@minomarkt/shared/shapes/report';
import * as z from 'zod';

import { GoogleFault, readGoogleFault } from '~/lib/google/errors';
import type { Period } from '~/workflows/reports/read/period';
import { textBlock } from '~/workflows/reports/read/view';

const FAULT_NAME = 'GoogleSourceFault';
const CONNECT_AGAIN = 'Verbind Google opnieuw.';
const LATER = 'Probeer het later opnieuw.';

export const LONGEST_ANSWER_MS = 10_000;

export const SourceFault = {
    Incomplete: 'incomplete',
    NoFigures: 'no_figures',
    NotSetUp: 'not_set_up',
} as const;

export type SourceFault = (typeof SourceFault)[keyof typeof SourceFault];

export const SourceFigures = z.object({
    figures: z.array(z.object({ label: z.string(), value: z.number() })),
    words: z.array(z.object({ clicks: z.number(), word: z.string() })),
});

export type SourceFigures = z.infer<typeof SourceFigures>;

export interface GoogleSource {
    readonly name: string;
    readonly readFigures: (period: Period) => Promise<SourceFigures>;
    readonly readLastDay: (today: Day) => Promise<Day>;
    readonly title: string;
}

const ThrownSourceFault = z.object({
    fault: z.enum(SourceFault),
    name: z.literal(FAULT_NAME),
});

const SOURCE_REASONS: Readonly<Record<SourceFault, string>> = {
    [SourceFault.Incomplete]: 'Nog niet volledig.',
    [SourceFault.NoFigures]: 'Google heeft nog geen cijfers.',
    [SourceFault.NotSetUp]:
        'Vul de gegevens van Google in bij de instellingen.',
};

const CONNECTION_FAULTS: ReadonlySet<GoogleFault> = new Set([
    GoogleFault.ClientChanged,
    GoogleFault.ClientMissing,
    GoogleFault.ClientRefused,
    GoogleFault.Ended,
    GoogleFault.NotConnected,
    GoogleFault.PermissionMissing,
    GoogleFault.Refused,
    GoogleFault.Unreadable,
]);

class GoogleSourceFault extends Error {
    override readonly name = FAULT_NAME;

    constructor(readonly fault: SourceFault) {
        super(`Google has no figures: ${fault}`);
    }
}

export function throwSourceFault(fault: SourceFault): never {
    throw new GoogleSourceFault(fault);
}

export function readSourceFault(error: unknown): SourceFault | null {
    const thrown = ThrownSourceFault.safeParse(error);
    return thrown.success ? thrown.data.fault : null;
}

function reasonOf(error: unknown): string {
    const own = readSourceFault(error);
    if (own !== null) {
        return SOURCE_REASONS[own];
    }
    const fault = readGoogleFault(error)?.fault;
    if (fault === GoogleFault.HeldBack) {
        return 'Alleen de echte winkel vraagt cijfers bij Google op.';
    }
    return fault !== undefined && CONNECTION_FAULTS.has(fault)
        ? CONNECT_AGAIN
        : LATER;
}

export function unavailableBlock(
    { title }: Pick<GoogleSource, 'title'>,
    error: unknown,
): ReportBlock {
    return textBlock(title, `Niet beschikbaar. ${reasonOf(error)}`);
}
