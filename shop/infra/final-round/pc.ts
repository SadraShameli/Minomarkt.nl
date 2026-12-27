import { mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';

import { $ } from 'bun';

import { RoundProblem } from './lock.ts';
import { readRoomOfPc } from './memory.ts';
import { SHOP_FOLDER } from './missing.ts';
import { folderOf, RESULTS } from './parts.ts';

const REPOSITORY = path.resolve(SHOP_FOLDER, '..');
const SENT = ['shop', 'specs', 'content/qr-codes'];
const SSH = [
    'ssh',
    '-T',
    '-o',
    'BatchMode=yes',
    '-o',
    'ConnectTimeout=15',
    '-o',
    'ServerAliveInterval=15',
] as const;

export const PC_RESULTS = `${RESULTS}/pc`;
export const LOST_CONNECTION = 255;

export function receiveCode(folder: string): string {
    return [
        'set -e',
        'export PATH="$HOME/.bun/bin:$PATH"',
        `if [ -e "$HOME/${folder}" ] && [ ! -e "$HOME/${folder}/.claude/final-round" ]; then echo "~/${folder} is not a folder of the final round." >&2; exit 1; fi`,
        `mkdir -p "$HOME/${folder}/.claude" "$HOME/${folder}/shop"`,
        `cd "$HOME/${folder}"`,
        'touch .claude/final-round',
        'rm -rf specs content',
        'find shop -mindepth 1 -maxdepth 1 ! -name node_modules ! -name .local ! -name .env.local -exec rm -rf {} +',
        'tar -xf -',
        'cd shop',
        'bun install --frozen-lockfile',
    ].join('\n');
}

export class RoundPc {
    public constructor(
        private readonly address: string,
        private readonly folder: string,
    ) {}

    public async receive(commit: string): Promise<number> {
        const sent =
            await $`git archive ${commit} ${SENT} | ${this.command(receiveCode(this.folder))}`
                .cwd(REPOSITORY)
                .nothrow()
                .quiet();
        if (sent.exitCode !== 0) {
            throw new RoundProblem(
                `De pc doet niet mee: ${sent.stderr.toString().trim()}\nZonder de pc: FINAL_ROUND_MACHINES=mac bun run final-round`,
            );
        }
        const memory = await $`${this.command('cat /proc/meminfo')}`
            .quiet()
            .text();
        return readRoomOfPc(memory);
    }

    public runJob(): readonly [string, ...string[]] {
        return this.command(
            `cd "$HOME/${this.folder}/shop" && PATH="$HOME/.bun/bin:$PATH" exec bun infra/final-round/job/run.ts`,
        );
    }

    public async fetchResults(job: string): Promise<void> {
        const folder = path.join(SHOP_FOLDER, PC_RESULTS);
        rmSync(path.join(folder, job), { force: true, recursive: true });
        mkdirSync(folder, { mode: 0o700, recursive: true });
        const pack = `tar -C "$HOME/${this.folder}/shop/${RESULTS}" -cf - ${job}`;
        await $`${this.command(pack)} | tar -xf - -C ${folder}`
            .nothrow()
            .quiet();
    }

    private command(words: string): readonly [string, ...string[]] {
        return [...SSH, this.address, words];
    }
}

export function logOnMac(job: string, log: string): string {
    return log.replace(folderOf(job), `${PC_RESULTS}/${job}`);
}
