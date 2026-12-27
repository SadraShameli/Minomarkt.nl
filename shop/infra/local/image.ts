import { join, resolve } from 'node:path';

import { StepCommand } from '../release/step.ts';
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

    public async makeTables(stop: AbortSignal): Promise<void> {
        await this.step(StepCommand.ChangeTables, stop);
    }

    public async look(stop: AbortSignal): Promise<void> {
        await this.step(StepCommand.Look, stop);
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

    private async step(
        command: StepCommand,
        stop: AbortSignal,
    ): Promise<void> {
        await runToEnd(
            this.compose(`stap-${command}`, [
                'run',
                '--rm',
                '--no-deps',
                '--no-TTY',
                '--workdir',
                '/shop',
                ImageProgram.Medusa,
                'bun',
                'infra/release/step.ts',
                command,
            ]),
            stop,
        );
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
