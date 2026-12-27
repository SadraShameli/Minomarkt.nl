import { join, resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

import { StepCommand } from '../release/step.ts';
import { runToEnd, type Work } from './processes.ts';
import type { LocalSettings } from './settings.ts';

const FOLDER = resolve(import.meta.dirname, '../..');
const IMAGE_FILE = join(import.meta.dirname, 'image.yaml');
const STEP = 'step';
const LONGEST_UNTIL_HEALTHY = 5 * 60_000;
const TIME_BETWEEN_LOOKS = 3_000;

export const ImageProgram = {
    Medusa: 'medusa',
    Worker: 'worker',
    Render: 'render',
    Site: 'site',
} as const;

export type ImageProgram = (typeof ImageProgram)[keyof typeof ImageProgram];

export function findUnhealthy(answer: string): readonly ImageProgram[] {
    const lines = new Set(answer.split('\n').map((line) => line.trim()));
    return Object.values(ImageProgram).filter(
        (program) => !lines.has(`${program} healthy`),
    );
}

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
        await this.waitUntilHealthy(stop);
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

    private async waitUntilHealthy(stop: AbortSignal): Promise<void> {
        const question = this.compose('gezondheid', [
            'ps',
            '--format',
            '{{.Service}} {{.Health}}',
        ]);
        const end = Date.now() + LONGEST_UNTIL_HEALTHY;
        let unhealthy = findUnhealthy(await runToEnd(question, stop));
        while (unhealthy.length > 0) {
            if (Date.now() > end) {
                throw new Error(
                    `Niet gezond volgens Docker: ${unhealthy.join(', ')}. Kijk met docker inspect waarom.`,
                );
            }
            await wait(TIME_BETWEEN_LOOKS, undefined, { signal: stop });
            unhealthy = findUnhealthy(await runToEnd(question, stop));
        }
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
                STEP,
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
