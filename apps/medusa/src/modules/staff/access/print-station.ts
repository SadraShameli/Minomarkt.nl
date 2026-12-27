import { createHash } from 'node:crypto';

import type { InferTypeOf, MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';

import { throwProblem } from '~/lib/problem';
import { isSameSecret } from '~/lib/same-secret';
import { throwUnauthorized } from '~/lib/session';
import { PRINTING_MODULE } from '~/modules/printing/index';
import type { PrintStation } from '~/modules/printing/models/print-station';
import type { PrintingService } from '~/modules/printing/service';

export type KnownStation = Pick<
    InferTypeOf<typeof PrintStation>,
    'id' | 'name' | 'paper'
>;

function hashOf(key: string): string {
    return createHash('sha256').update(key).digest('hex');
}

function printingOf(scope: MedusaContainer): PrintingService {
    return scope.resolve<PrintingService>(PRINTING_MODULE);
}

export async function requireStation(
    scope: MedusaContainer,
    id: string | undefined,
    key: string | undefined,
): Promise<KnownStation> {
    const [station] = await printingOf(scope).listPrintStations(
        { id: id ?? '', on: true },
        { take: 1 },
    );
    const isKnown = isSameSecret(
        key ? hashOf(key) : undefined,
        station?.key_hash ?? null,
    );
    if (!station || !isKnown) {
        throwUnauthorized();
    }
    return { id: station.id, name: station.name, paper: station.paper };
}

export async function requireOwnJob(
    scope: MedusaContainer,
    stationId: string,
    jobId: string,
): Promise<void> {
    const [job] = await printingOf(scope).listPrintJobs(
        { id: jobId, station_id: stationId },
        { select: ['id'], take: 1 },
    );
    if (!job) {
        throwProblem(ProblemCode.NotPossibleNow, {
            at: null,
            person: null,
            state: null,
        });
    }
}
