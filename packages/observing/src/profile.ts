import { type Profiler, Session } from 'node:inspector/promises';

export type Profile = Profiler.Profile;
type ProfileNode = Profiler.ProfileNode;
type Place = ProfileNode['callFrame'];

export const ProfileClock = {
    Processor: 'processor',
    Real: 'real',
} as const;

export type ProfileClock = (typeof ProfileClock)[keyof typeof ProfileClock];

export interface NamedProfile {
    readonly name: string;
    readonly profile: Profile;
}

export interface FunctionTime {
    readonly name: string;
    readonly ownMilliseconds: number;
    readonly totalMilliseconds: number;
}

export interface PathStep {
    readonly name: string;
    readonly share: number;
}

const MICROSECONDS = 1000;
const LONGEST_GAP_IN_PERIODS = 2;
const SMALLEST_SHARE = 0.1;
const WAITING = '(waiting)';
const ROOT = '(root)';

function placeCalled(functionName: string): Place {
    return {
        columnNumber: 0,
        functionName,
        lineNumber: 0,
        scriptId: '0',
        url: '',
    };
}

export class PieceProfiler {
    readonly #session = new Session();
    #isReady = false;
    #period = 0;

    async start(periodMilliseconds: number): Promise<void> {
        if (!this.#isReady) {
            this.#session.connect();
            await this.#session.post('Profiler.enable');
            this.#isReady = true;
        }
        if (this.#period !== periodMilliseconds) {
            await this.#session.post('Profiler.setSamplingInterval', {
                interval: periodMilliseconds * MICROSECONDS,
            });
            this.#period = periodMilliseconds;
        }
        await this.#session.post('Profiler.start');
    }

    async stop(): Promise<Profile> {
        return (await this.#session.post('Profiler.stop')).profile;
    }
}

class JoinedProfile {
    readonly #children = new Map<string, number>();
    readonly #deltas: number[] = [];
    readonly #nodes: (ProfileNode & { children: number[] })[] = [];
    readonly #samples: number[] = [];

    constructor() {
        this.#nodes.push({
            callFrame: placeCalled(ROOT),
            children: [],
            hitCount: 0,
            id: 1,
        });
    }

    child(parentId: number, place: Place): number {
        const { columnNumber, functionName, lineNumber, url } = place;
        const key = JSON.stringify([
            parentId,
            functionName,
            url,
            lineNumber,
            columnNumber,
        ]);
        const known = this.#children.get(key);
        if (known !== undefined) {
            return known;
        }
        const id = this.#nodes.length + 1;
        this.#nodes.push({ callFrame: place, children: [], hitCount: 0, id });
        this.#nodes[parentId - 1]?.children.push(id);
        this.#children.set(key, id);
        return id;
    }

    spend(id: number, microseconds: number): void {
        const node = this.#nodes[id - 1];
        if (node !== undefined) {
            node.hitCount = (node.hitCount ?? 0) + 1;
        }
        this.#samples.push(id);
        this.#deltas.push(microseconds);
    }

    finish(): Profile {
        return {
            endTime: this.#deltas.reduce((sum, delta) => sum + delta, 0),
            nodes: this.#nodes,
            samples: this.#samples,
            startTime: 0,
            timeDeltas: this.#deltas,
        };
    }
}

function copyInto(
    joined: JoinedProfile,
    { nodes }: Profile,
    parentId: number,
): ReadonlyMap<number, number> {
    const byId = new Map(nodes.map((node) => [node.id, node]));
    const ids = new Map<number, number>();
    const [root] = nodes;
    const waiting: [ProfileNode, number][] = root ? [[root, parentId]] : [];
    for (let next = waiting.pop(); next; next = waiting.pop()) {
        const [node, parent] = next;
        const id =
            node === root ? parent : joined.child(parent, node.callFrame);
        ids.set(node.id, id);
        for (const childId of node.children ?? []) {
            const child = byId.get(childId);
            if (child !== undefined) {
                waiting.push([child, id]);
            }
        }
    }
    return ids;
}

export function separateWaiting(
    profile: Profile,
    periodMilliseconds: number,
    clock: ProfileClock,
): Profile {
    const joined = new JoinedProfile();
    const ids = copyInto(joined, profile, 1);
    const period = periodMilliseconds * MICROSECONDS;
    const spend = (id: number, delta: number): void => {
        const waited =
            delta > LONGEST_GAP_IN_PERIODS * period ? delta - period : 0;
        if (waited > 0 && clock === ProfileClock.Real) {
            joined.spend(joined.child(1, placeCalled(WAITING)), waited);
        }
        joined.spend(id, delta - waited);
    };
    profile.samples?.forEach((sample, index) => {
        spend(ids.get(sample) ?? 1, profile.timeDeltas?.[index] ?? 0);
    });
    return joined.finish();
}

export function joinProfiles(pieces: readonly NamedProfile[]): Profile {
    const joined = new JoinedProfile();
    for (const { name, profile } of pieces) {
        const ids = copyInto(
            joined,
            profile,
            joined.child(1, placeCalled(name)),
        );
        profile.samples?.forEach((sample, index) => {
            joined.spend(
                ids.get(sample) ?? 1,
                profile.timeDeltas?.[index] ?? 0,
            );
        });
    }
    return joined.finish();
}

function nameOf({ functionName, lineNumber, url }: Place): string {
    const file = url.split('/').slice(-2).join('/');
    const name = functionName || '(anonymous)';
    return file === '' ? name : `${name} ${file}:${lineNumber + 1}`;
}

function readTimes({ nodes, samples = [], timeDeltas = [] }: Profile) {
    const own = new Map<number, number>();
    samples.forEach((id, index) => {
        const spent = (timeDeltas[index] ?? 0) / MICROSECONDS;
        own.set(id, (own.get(id) ?? 0) + spent);
    });
    const total = new Map<number, number>();
    for (const node of nodes.toReversed()) {
        total.set(
            node.id,
            (node.children ?? []).reduce(
                (sum, id) => sum + (total.get(id) ?? 0),
                own.get(node.id) ?? 0,
            ),
        );
    }
    return { own, total };
}

export function readFunctionTimes(
    pieces: readonly NamedProfile[],
): readonly FunctionTime[] {
    const joined = joinProfiles(pieces);
    const { own, total } = readTimes(joined);
    const byId = new Map(joined.nodes.map((node) => [node.id, node]));
    const times = new Map<string, FunctionTime>();
    const [root] = joined.nodes;
    const waiting: [number, ReadonlySet<string>][] = (root?.children ?? [])
        .flatMap((id) => byId.get(id)?.children ?? [])
        .map((id) => [id, new Set()]);
    for (let next = waiting.pop(); next; next = waiting.pop()) {
        const [id, callers] = next;
        const node = byId.get(id);
        if (node === undefined) {
            continue;
        }
        const name = nameOf(node.callFrame);
        const before = times.get(name);
        times.set(name, {
            name,
            ownMilliseconds:
                (before?.ownMilliseconds ?? 0) + (own.get(id) ?? 0),
            totalMilliseconds:
                (before?.totalMilliseconds ?? 0) +
                (callers.has(name) ? 0 : (total.get(id) ?? 0)),
        });
        const inside = new Set([...callers, name]);
        for (const child of node.children ?? []) {
            waiting.push([child, inside]);
        }
    }
    return [...times.values()];
}

export function readHottestPath(profile: Profile): readonly PathStep[] {
    const { nodes } = profile;
    const { total } = readTimes(profile);
    const byId = new Map(nodes.map((node) => [node.id, node]));
    const whole = total.get(nodes[0]?.id ?? 0) ?? 0;
    const steps: PathStep[] = [];
    let current = nodes[0];
    while (current?.children?.length && whole > 0) {
        const [hottest] = current.children
            .flatMap((id) => byId.get(id) ?? [])
            .toSorted((one, two) => totalOf(two) - totalOf(one));
        if (
            hottest === undefined ||
            totalOf(hottest) / whole < SMALLEST_SHARE
        ) {
            break;
        }
        steps.push({
            name: nameOf(hottest.callFrame),
            share: totalOf(hottest) / whole,
        });
        current = hottest;
    }
    return steps;

    function totalOf({ id }: ProfileNode): number {
        return total.get(id) ?? 0;
    }
}
