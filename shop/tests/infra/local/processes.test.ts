import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { afterAll, afterEach, expect, it, vi } from 'vitest';

import {
    CommandProblem,
    handOver,
    runToEnd,
    takeOver,
    tellLastLines,
} from '../../../infra/local/processes.ts';

const { folder } = await vi.hoisted(async () => {
    const { mkdtempSync } = await import('node:fs');
    const { tmpdir } = await import('node:os');
    const path = await import('node:path');
    return { folder: mkdtempSync(path.join(tmpdir(), 'shop-processes-')) };
});

vi.mock('../../../infra/local/kept.ts', async () => {
    const { mkdirSync } = await import('node:fs');
    const path = await import('node:path');
    return {
        KEPT_FOLDER: folder,
        keptFolder: (name: string) => {
            const kept = path.join(folder, name);
            mkdirSync(kept, { recursive: true });
            return kept;
        },
    };
});

function work(script: string) {
    return {
        command: ['sh', '-c', script] as const,
        folder,
        name: 'databases',
        settings: {},
    };
}

async function problemOf(script: string): Promise<CommandProblem> {
    const error = await runToEnd(work(script)).catch(
        (reason: unknown) => reason,
    );
    if (!(error instanceof CommandProblem)) {
        throw new Error('This work should have failed');
    }
    return error;
}

afterEach(() => {
    vi.restoreAllMocks();
});

afterAll(() => rmSync(folder, { force: true, recursive: true }));

it('keeps the log of a failure when the next step has the same name', async () => {
    const first = await problemOf('echo "geen netwerk meer vrij"; exit 1');
    await runToEnd(work('echo gestopt'));
    const second = await problemOf('echo "stoppen lukt niet"; exit 1');

    expect(readFileSync(first.log, 'utf8')).toContain('geen netwerk meer vrij');
    expect(readFileSync(second.log, 'utf8')).toContain('stoppen lukt niet');

    const told = vi.spyOn(console, 'error').mockReturnValue();
    tellLastLines(first.message, first.log);
    expect(told).toHaveBeenCalledExactlyOnceWith(
        expect.stringContaining('    geen netwerk meer vrij'),
    );
});

it('keeps the log of a program that does not exist', async () => {
    const error = await runToEnd({
        ...work(''),
        command: ['dit-programma-bestaat-niet'],
    }).catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(CommandProblem);
    expect(error instanceof CommandProblem && existsSync(error.log)).toBe(true);
});

it('clears old failures at the next start, and no other log', async () => {
    const { log } = await problemOf('exit 1');
    const other = join(folder, 'logs', 'site.log');
    writeFileSync(other, 'site');

    expect(await takeOver()).toBe(true);
    await handOver();

    expect(existsSync(log)).toBe(false);
    expect(existsSync(other)).toBe(true);
});
