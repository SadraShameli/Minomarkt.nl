import type { Profiler } from 'node:inspector';
import { setTimeout as wait } from 'node:timers/promises';

import { captureError } from './logger.ts';

const SAMPLE_EVERY_MICROSECONDS = 10_000;
const LONGEST_SAMPLE_MICROSECONDS = 2 * SAMPLE_EVERY_MICROSECONDS;
const PARTS_PER_SECOND = 1000;
const PROFILE_MS = 30_000;
const PAUSE_MS = 30_000;
const LONGEST_SENDING_MS = 5000;
const PAUSE_AFTER_FAULT_MS = 5 * 60_000;
const NOT_WORKING: ReadonlySet<string> = new Set([
    '(garbage collector)',
    '(idle)',
    '(program)',
    '(root)',
]);
const REPORTED = { tag: 'profiles' } as const;
const WITHOUT_NAME = 'anonymous';

function nameOf({ callFrame }: Profiler.ProfileNode): string {
    const { functionName, lineNumber, url } = callFrame;
    const file = url.split('/').at(-1) ?? '';
    const name = functionName === '' ? WITHOUT_NAME : functionName;
    const place = file === '' ? '' : ` ${file}:${String(lineNumber + 1)}`;
    return `${name}${place}`.replaceAll(/[;\s]+/g, ' ');
}

export function foldProfile({
    nodes,
    samples = [],
    timeDeltas = [],
}: Profiler.Profile): string {
    const byId = new Map(nodes.map((node) => [node.id, node]));
    const parents = new Map(
        nodes.flatMap(({ children = [], id }) =>
            children.map((child) => [child, id] as const),
        ),
    );
    const stackOf = (id: number): string => {
        const names: string[] = [];
        let next: number | undefined = id;
        while (next !== undefined) {
            const node = byId.get(next);
            if (node && !NOT_WORKING.has(node.callFrame.functionName)) {
                names.unshift(nameOf(node));
            }
            next = parents.get(next);
        }
        return names.join(';');
    };
    const spent = new Map<number, number>();
    for (const [index, id] of samples.entries()) {
        const sample = Math.min(
            timeDeltas[index] ?? SAMPLE_EVERY_MICROSECONDS,
            LONGEST_SAMPLE_MICROSECONDS,
        );
        spent.set(id, (spent.get(id) ?? 0) + sample / PARTS_PER_SECOND);
    }
    return [...spent]
        .filter(([id, time]) => {
            const name = byId.get(id)?.callFrame.functionName;
            return name !== undefined && !NOT_WORKING.has(name) && time >= 1;
        })
        .map(([id, time]) => `${stackOf(id)} ${String(Math.round(time))}`)
        .join('\n');
}

function addressOf(
    server: string,
    program: string,
    from: number,
    until: number,
): URL {
    const address = new URL('/ingest', server);
    address.search = new URLSearchParams({
        format: 'folded',
        from: String(Math.floor(from / 1000)),
        name: `${program}.cpu`,
        sampleRate: String(PARTS_PER_SECOND),
        spyName: 'gospy',
        until: String(Math.ceil(until / 1000)),
    }).toString();
    return address;
}

function rest(milliseconds: number): Promise<void> {
    return wait(milliseconds, undefined, { ref: false });
}

async function send(address: URL, body: string): Promise<void> {
    const answer = await fetch(address, {
        body,
        method: 'POST',
        signal: AbortSignal.timeout(LONGEST_SENDING_MS),
    });
    await answer.arrayBuffer();
    if (!answer.ok) {
        captureError(
            new Error(`A profile was refused: ${String(answer.status)}`),
            REPORTED,
        );
    }
}

async function profileForEver(server: string, program: string): Promise<void> {
    const { Session } = await import('node:inspector/promises');
    const session = new Session();
    session.connect();
    await session.post('Profiler.enable');
    await session.post('Profiler.setSamplingInterval', {
        interval: SAMPLE_EVERY_MICROSECONDS,
    });
    for (;;) {
        const from = Date.now();
        await session.post('Profiler.start');
        await rest(PROFILE_MS);
        const { profile } = await session.post('Profiler.stop');
        const body = foldProfile(profile);
        try {
            if (body !== '') {
                await send(addressOf(server, program, from, Date.now()), body);
            }
            await rest(PAUSE_MS);
        } catch {
            await rest(PAUSE_AFTER_FAULT_MS);
        }
    }
}

export function startProfiles(program: string): void {
    const { PROFILES_URL: server } = process.env;
    if (server) {
        profileForEver(server, program).catch((error: unknown) =>
            captureError(error, REPORTED),
        );
    }
}
