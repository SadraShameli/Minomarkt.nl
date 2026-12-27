import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { basename, resolve } from 'node:path';
import { promisify } from 'node:util';

import { z } from 'zod';

const worktree = resolve(import.meta.dirname, '../../..');

const RANGE_START = '10.213';
const RANGE_BITS = 28;
const RANGE_SIZE = 16;
const RANGES = 4096;
const BYTE = 256;

const execute = promisify(execFile);

const Network = z.object({
    IPAM: z.object({
        Config: z.array(z.object({ Subnet: z.string() })).nullable(),
    }),
    Name: z.string(),
});

export type Network = z.infer<typeof Network>;

const Interrupted = z.object({ stdout: z.string().startsWith('[') });

export function projectName(): string {
    const chosen = process.env.SHOP_PROJECT;
    if (chosen) {
        return chosen;
    }
    return `shop-${basename(worktree)
        .toLowerCase()
        .replaceAll(/[^a-z0-9_-]+/g, '-')}`;
}

function subnetAt(place: number): string {
    const address = place * RANGE_SIZE;
    return `${RANGE_START}.${Math.floor(address / BYTE)}.${address % BYTE}/${RANGE_BITS}`;
}

function firstPlaceOf(project: string): number {
    return (
        createHash('sha256').update(project).digest().readUInt32BE() % RANGES
    );
}

function bordersOf(subnet: string): readonly [first: number, last: number] {
    const [address = '', bits = ''] = subnet.split('/');
    const size = 2 ** (32 - Number(bits));
    const first = address
        .split('.')
        .reduce((sum, part) => sum * BYTE + Number(part), 0);
    return [first, first + size - 1];
}

function overlaps(one: string, other: string): boolean {
    const [firstOfOne, lastOfOne] = bordersOf(one);
    const [firstOfOther, lastOfOther] = bordersOf(other);
    return firstOfOne <= lastOfOther && firstOfOther <= lastOfOne;
}

export function subnetFor(
    project: string,
    networks: readonly Network[],
): string {
    const subnetsOf = ({ IPAM }: Network) =>
        (IPAM.Config ?? [])
            .map(({ Subnet }) => Subnet)
            .filter((subnet) => subnet.includes('.'));
    const isOwn = ({ Name }: Network) => Name === `${project}_default`;
    const kept = networks
        .filter(isOwn)
        .flatMap(subnetsOf)
        .find(
            (subnet) =>
                subnet.startsWith(`${RANGE_START}.`) &&
                subnet.endsWith(`/${RANGE_BITS}`),
        );
    if (kept !== undefined) {
        return kept;
    }
    const taken = networks
        .filter((network) => !isOwn(network))
        .flatMap(subnetsOf);
    const first = firstPlaceOf(project);
    for (let step = 0; step < RANGES; step += 1) {
        const subnet = subnetAt((first + step) % RANGES);
        if (!taken.some((other) => overlaps(subnet, other))) {
            return subnet;
        }
    }
    throw new Error(
        `Alle netwerken in ${RANGE_START}.0.0/16 zijn bezet. Ruim oude netwerken op met: docker network ls`,
    );
}

async function docker(...parameters: readonly string[]): Promise<string> {
    const { stdout } = await execute('docker', [...parameters]);
    return stdout;
}

async function readNetworks(): Promise<Network[]> {
    const ids = (await docker('network', 'ls', '--quiet'))
        .split('\n')
        .filter(Boolean);
    const found = await docker('network', 'inspect', ...ids).catch(
        (error: unknown) => {
            const interrupted = Interrupted.safeParse(error);
            if (!interrupted.success) {
                throw error;
            }
            return interrupted.data.stdout;
        },
    );
    return z.array(Network).parse(JSON.parse(found));
}

export async function chooseSubnet(project: string): Promise<string> {
    return subnetFor(project, await readNetworks());
}
