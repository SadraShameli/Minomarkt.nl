import { join, resolve } from 'node:path';

import { runToEnd, type Work } from './processes.ts';
import type { LocalSettings } from './settings.ts';

const FOLDER = resolve(import.meta.dirname, '../..');
const IMAGE_FILE = join(import.meta.dirname, 'image.yaml');

export const ImageProgram = {
    Medusa: 'medusa',
    Worker: 'worker',
    Render: 'render',
    Site: 'site',
} as const;

export type ImageProgram = (typeof ImageProgram)[keyof typeof ImageProgram];

export class ReleaseImage {
    public constructor(
        private readonly project: string,
        private readonly settings: LocalSettings,
        private readonly commit: string,
    ) {}

    public async pull(stop: AbortSignal): Promise<void> {
        await runToEnd(
            this.compose('release-image-ophalen', [
                'pull',
                '--policy',
                'missing',
                ImageProgram.Site,
                ImageProgram.Render,
            ]),
            stop,
        );
    }

    public async makeTables(stop: AbortSignal): Promise<void> {
        await runToEnd(
            this.once(
                'tabellen-medusa',
                ImageProgram.Medusa,
                '/shop/apps/medusa/.medusa/server',
                [
                    '/shop/apps/medusa/node_modules/.bin/medusa',
                    'db:migrate',
                    '--execute-safe-links',
                    '--execute-safe-search',
                ],
            ),
            stop,
        );
    }

    public async makeContentTables(
        publishableKey: string,
        stop: AbortSignal,
    ): Promise<void> {
        const work = this.once(
            'tabellen-payload',
            ImageProgram.Site,
            '/shop/apps/web',
            ['run', 'content:upgrade'],
        );
        await runToEnd(
            {
                ...work,
                settings: {
                    ...work.settings,
                    MEDUSA_PUBLISHABLE_KEY: publishableKey,
                },
            },
            stop,
        );
    }

    public start(
        program: ImageProgram,
        publishableKey: string,
    ): Work {
        const work = this.compose(program, [
            'up',
            '--no-deps',
            '--no-log-prefix',
            program,
        ]);
        return {
            ...work,
            settings: {
                ...work.settings,
                MEDUSA_PUBLISHABLE_KEY: publishableKey,
            },
        };
    }

    private once(
        name: string,
        program: ImageProgram,
        folder: string,
        command: readonly string[],
    ): Work {
        return this.compose(name, [
            'run',
            '--rm',
            '--no-deps',
            '--no-TTY',
            '--workdir',
            folder,
            program,
            'bun',
            '--bun',
            ...command,
        ]);
    }

    private compose(name: string, parameters: readonly string[]): Work {
        return {
            command: [
                'docker',
                'compose',
                '--file',
                IMAGE_FILE,
                '--project-name',
                this.project,
                ...parameters,
            ],
            folder: FOLDER,
            name,
            settings: { ...this.settings, SHOP_COMMIT: this.commit },
        };
    }
}
