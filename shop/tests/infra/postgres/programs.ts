import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const scripts = resolve(import.meta.dirname, '../../../infra/postgres');

export interface Result {
    readonly status: number | null;
    readonly errors: string;
}

export class PretendServer {
    readonly folder = mkdtempSync(join(tmpdir(), 'shop-postgres-'));
    private readonly programs = join(this.folder, 'programs');
    private readonly callsFile = join(this.folder, 'calls');

    constructor(programs: Readonly<Record<string, string>>) {
        mkdirSync(this.programs);
        writeFileSync(this.callsFile, '');
        for (const [name, body] of Object.entries(programs)) {
            this.write(name, body);
        }
    }

    write(name: string, body: string): void {
        const path = join(this.programs, name);
        writeFileSync(
            path,
            `#!/usr/bin/env bash\nprintf '%s\\n' "${name} $*" >>"${this.callsFile}"\n${body}\n`,
        );
        chmodSync(path, 0o755);
    }

    run(
        script: string,
        words: readonly string[],
        settings: Readonly<Record<string, string>>,
    ): Result {
        const { status, stderr } = spawnSync('bash', [join(scripts, script), ...words], {
            encoding: 'utf8',
            env: { ...settings, PATH: `${this.programs}:${process.env.PATH ?? ''}` },
        });
        return { status, errors: stderr };
    }

    calls(): readonly string[] {
        return readFileSync(this.callsFile, 'utf8').split('\n').filter(Boolean);
    }

    remove(): void {
        rmSync(this.folder, { recursive: true });
    }
}
