import { readFile } from 'node:fs/promises';
import { totalmem } from 'node:os';

import { $ } from 'bun';

export const GIBIBYTE = 1024 ** 3;
export const LEAST_FREE = 0.25;

const KIBIBYTE = 1024;
const MAC_ANSWER = /free percentage:\s*(\d+)%/;

export interface ProcessRow {
    readonly bytes: number;
    readonly parent: number;
    readonly pid: number;
}

export function readFreeShare(platform: string, answer: string): number {
    if (platform === 'darwin') {
        const percentage = MAC_ANSWER.exec(answer)?.[1];
        if (percentage === undefined) {
            throw new Error('This Mac does not say how much memory is free.');
        }
        return Number(percentage) / 100;
    }
    const numberOf = (name: string): number =>
        Number(new RegExp(`^${name}:\\s+(\\d+) kB$`, 'm').exec(answer)?.[1]);
    const share = numberOf('MemAvailable') / numberOf('MemTotal');
    if (Number.isNaN(share)) {
        throw new Error('This computer does not say how much memory is free.');
    }
    return share;
}

export async function askFreeShare(): Promise<number> {
    const answer =
        process.platform === 'darwin'
            ? await $`memory_pressure -Q`.quiet().text()
            : await readFile('/proc/meminfo', 'utf8');
    return readFreeShare(process.platform, answer);
}

export function roomIn(totalBytes: number, freeShare: number): number {
    return Math.max(0, ((freeShare - LEAST_FREE) * totalBytes) / GIBIBYTE);
}

export async function askRoom(): Promise<number> {
    return roomIn(totalmem(), await askFreeShare());
}

export function readRoomOfPc(answer: string): number {
    const kibibytes = /^MemTotal:\s+(\d+) kB$/m.exec(answer)?.[1];
    return roomIn(
        Number(kibibytes) * KIBIBYTE,
        readFreeShare('linux', answer),
    );
}

export function limitsFor(
    gigabytes: number,
): Readonly<Record<string, string>> {
    const bytes = gigabytes * GIBIBYTE;
    return {
        BUN_JSC_forceRAMSize: String(Math.floor(bytes / 2)),
        GOMEMLIMIT: `${Math.floor(bytes * 0.75)}B`,
    };
}

export function readProcesses(list: string): readonly ProcessRow[] {
    return list
        .trim()
        .split('\n')
        .map((line) => line.trim().split(/\s+/).map(Number))
        .map(([pid = 0, parent = 0, kibibytes = 0]) => ({
            bytes: kibibytes * KIBIBYTE,
            parent,
            pid,
        }));
}

export async function askProcesses(): Promise<readonly ProcessRow[]> {
    return readProcesses(
        await $`ps -axo pid=,ppid=,rss=`.quiet().text(),
    );
}

export function treeOf(
    root: number,
    rows: readonly ProcessRow[],
): readonly ProcessRow[] {
    const children = Map.groupBy(rows, ({ parent }) => parent);
    const found = rows.filter(({ pid }) => pid === root);
    for (const { pid } of found) {
        found.push(...(children.get(pid) ?? []));
    }
    return found;
}

export function bytesOf(rows: readonly ProcessRow[]): number {
    return rows.reduce((sum, { bytes }) => sum + bytes, 0);
}
