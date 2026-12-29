import { createHash } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { beforeAll, describe, expect, it } from 'vitest';

const FOLDER = path.join(import.meta.dirname, '../../docker');
const FILES = '-f docker-compose.production.yml -f docker-compose.dokploy.yml';
const NAMED = /--env-file docker\/deploy-command-\w+\.env --env-file \.env /u;

describe('the command of a deploy', () => {
    let names: string[] = [];
    let command = '';

    beforeAll(async () => {
        const files = await readdir(FOLDER);
        names = files.filter((file) => file.startsWith('deploy-command-'));
        const text = await readFile(path.join(FOLDER, names[0] ?? ''), 'utf8');
        command = /^# (compose -p .+)$/mu.exec(text)?.[1] ?? '';
    });

    it('stops at its first step when it is an old one', () => {
        const digest = createHash('sha256')
            .update(command.replace(NAMED, ''))
            .digest('hex');
        const name = `deploy-command-${digest.slice(0, 12)}.env`;
        expect(names).toEqual([name]);
        expect(command.split(' && ')[0]).toContain(
            `--env-file docker/${name} `,
        );
    });

    it('is one that Dokploy accepts', () => {
        const [, ...later] = command.split(' && ');
        expect(command).not.toMatch(/[;|`$(){}\\]/u);
        expect(later).toHaveLength(3);
        for (const step of later) {
            expect(step).toMatch(/^docker compose -p <app> -f /u);
        }
    });

    it('reads both files at every step', () => {
        for (const step of command.split(' && ')) {
            expect(step).toContain(` ${FILES} `);
        }
    });

    it('leaves the file of Dokploy unable to start anything alone', async () => {
        const stub = await readFile(
            path.join(FOLDER, '../docker-compose.dokploy.yml'),
            'utf8',
        );
        expect(stub).toContain('labels: []');
        expect(stub).not.toMatch(/\b(?:image|build|include|extends):/u);
    });
});
