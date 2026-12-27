import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { beforeAll, describe, expect, it } from 'vitest';

const ROOT = path.join(import.meta.dirname, '../..');
const NAMED = /--env-file (?:deploy-steps-\w+\.env) --env-file \.env /u;

describe('the command of a deploy', () => {
    let names: string[] = [];
    let command = '';

    beforeAll(async () => {
        const files = await readdir(ROOT);
        names = files.filter((file) => file.startsWith('deploy-steps-'));
        const text = await readFile(path.join(ROOT, names[0] ?? ''), 'utf8');
        command = /^# (compose -p .+)$/mu.exec(text)?.[1] ?? '';
    });

    it('stops at its first step when it is an old one', () => {
        const digest = createHash('sha256')
            .update(command.replace(NAMED, ''))
            .digest('hex');
        const name = `deploy-steps-${digest.slice(0, 12)}.env`;
        expect(names).toEqual([name]);
        expect(command.split(' && ')[0]).toContain(`--env-file ${name} `);
    });

    it('is one that Dokploy accepts', () => {
        const [, ...later] = command.split(' && ');
        expect(command).not.toMatch(/[;|`$(){}\\]/u);
        expect(later).toHaveLength(3);
        for (const step of later) {
            expect(step).toMatch(/^docker compose -p <app> -f /u);
        }
    });
});
