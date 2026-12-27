import {
    type Application,
    type Place,
    swarmFields,
} from './applications.ts';
import type { DokployApplication, DokploySchedule } from './dokploy.ts';
import { type Given, wantedDomains } from './wanted-domains.ts';

export interface Described {
    readonly application: Application;
    readonly found: DokployApplication;
    readonly given: Given;
    readonly place: Place;
    readonly schedules: readonly DokploySchedule[];
}

function plain(value: unknown): unknown {
    return JSON.parse(
        JSON.stringify(value ?? null, (_, part: unknown) =>
            typeof part === 'number' ? String(part) : part,
        ),
    );
}

function sameDomains({ application, found, given }: Described): boolean {
    const wanted = wantedDomains(given, application);
    const known = found.domains.filter(({ enabled }) => enabled);
    return (
        wanted.length === known.length &&
        wanted.every((domain) =>
            known.some((other) =>
                Bun.deepMatch(domain, { ...other, path: other.path ?? '/' }),
            ),
        )
    );
}

function sameSchedules({ application, schedules }: Described): boolean {
    return application.schedules.every(({ command, cron, isOn, name }) =>
        schedules.some((known) =>
            Bun.deepMatch(
                { command, cronExpression: cron, enabled: isOn, name },
                known,
            ),
        ),
    );
}

export function findDifferences(described: Described): readonly string[] {
    const { application, found, place } = described;
    const fields = Object.entries(swarmFields(place, application))
        .filter(
            ([name, wanted]) =>
                !Bun.deepEquals(plain(Reflect.get(found, name)), plain(wanted)),
        )
        .map(([name]) => name);
    return [
        ...fields,
        ...(sameDomains(described) ? [] : ['domains']),
        ...(sameSchedules(described) ? [] : ['schedules']),
    ];
}
