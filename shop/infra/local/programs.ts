import { join, resolve } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

import {
    ALIVE_PATH,
    type StartedProcess,
    startProcess,
    stopProcess,
    tellLastLines,
    type Work,
} from './processes.ts';
import type { LocalSettings } from './settings.ts';

const MEDUSA = 'medusa';
const FOLDER = resolve(import.meta.dirname, '../..');
const TIME_BETWEEN_QUESTIONS = 500;
const TIME_BETWEEN_LOOKS = 5_000;
const LONGEST_ANSWER = 30_000;
const LONGEST_START = 45_000;
const LONGEST_SILENCE = 30_000;

const ProgramState = {
    Starting: 'starting',
    Up: 'up',
    Silent: 'silent',
    Ended: 'ended',
} as const;

type ProgramState = (typeof ProgramState)[keyof typeof ProgramState];

export interface Program {
    readonly address: string;
    readonly isUp: (status: number) => boolean;
    readonly shownName: string;
    readonly work: Work;
}

function answersWell(status: number): boolean {
    return status < 500;
}

export function describePrograms(settings: LocalSettings): readonly Program[] {
    const shared = {
        ...settings,
        NEXT_TELEMETRY_DISABLED: '1',
        NODE_ENV: 'development',
        TZ: 'UTC',
    };
    const medusa = (port: string, ...more: readonly string[]) =>
        [
            'bun',
            'run',
            'dev',
            '--no-lint',
            '--host',
            '127.0.0.1',
            '--port',
            port,
            ...more,
        ] as const;
    return [
        {
            address: `http://localhost:${settings.MOLLIE_PORT}`,
            isUp: answersWell,
            shownName: 'Nep-Mollie',
            work: {
                command: ['bun', 'infra/local/mollie/server.ts'],
                folder: FOLDER,
                name: 'mollie',
                settings: shared,
            },
        },
        {
            address: `${settings.MEDUSA_URL}/health`,
            isUp: answersWell,
            shownName: 'Medusa',
            work: {
                command: medusa(settings.MEDUSA_PORT),
                folder: join(FOLDER, 'apps/medusa'),
                name: MEDUSA,
                settings: shared,
            },
        },
        {
            address: `http://127.0.0.1:${settings.WORKER_PORT}/health`,
            isUp: answersWell,
            shownName: 'Worker',
            work: {
                command: medusa(settings.WORKER_PORT, '--no-types'),
                folder: join(FOLDER, 'apps/medusa'),
                name: 'worker',
                settings: { ...shared, WORKER_MODE: 'worker' },
            },
        },
        {
            address: `${settings.RENDER_URL}${ALIVE_PATH}`,
            isUp: answersWell,
            shownName: 'Render',
            work: {
                command: ['bun', 'run', 'dev'],
                folder: join(FOLDER, 'apps/render'),
                name: 'render',
                settings: shared,
            },
        },
        {
            address: `${settings.SITE_URL}${ALIVE_PATH}`,
            isUp: answersWell,
            shownName: 'Site',
            work: {
                command: [
                    'bun',
                    'run',
                    'dev',
                    '--hostname',
                    '127.0.0.1',
                    '--port',
                    settings.SITE_PORT,
                ],
                folder: join(FOLDER, 'apps/web'),
                name: 'site',
                settings: shared,
            },
        },
        {
            address: `${settings.DASHBOARD_ADDRESS}/health`,
            isUp: () => true,
            shownName: 'Gateway',
            work: {
                command: ['bun', 'infra/local/gateway.ts'],
                folder: FOLDER,
                name: 'gateway',
                settings: shared,
            },
        },
    ];
}

export class RunningProgram {
    private hasEnded = false;
    private state: ProgramState = ProgramState.Starting;

    private constructor(
        private readonly program: Program,
        private readonly siteKey: string,
        private readonly started: StartedProcess,
    ) {
        void started.ended.then(() => {
            this.hasEnded = true;
        });
    }

    public static async start(
        program: Program,
        siteKey: string,
    ): Promise<RunningProgram> {
        return new RunningProgram(
            program,
            siteKey,
            await startProcess(program.work),
        );
    }

    public get isMedusa(): boolean {
        return this.program.work.name === MEDUSA;
    }

    public get isUp(): boolean {
        return this.state === ProgramState.Up;
    }

    public async waitUntilUp(stop: AbortSignal): Promise<void> {
        const end = Date.now() + LONGEST_START;
        while (!this.hasEnded && Date.now() < end) {
            if (await this.answers(stop)) {
                this.state = ProgramState.Up;
                console.log(`  ${this.program.shownName} draait.`);
                return;
            }
            await wait(TIME_BETWEEN_QUESTIONS, undefined, { signal: stop });
        }
        this.tellTrouble();
    }

    public async watch(stop: AbortSignal): Promise<void> {
        let lastAnswer = Date.now();
        while (this.state !== ProgramState.Ended) {
            await wait(TIME_BETWEEN_LOOKS, undefined, { signal: stop });
            if (this.hasEnded) {
                this.tellTrouble();
            } else if (await this.answers(stop)) {
                lastAnswer = Date.now();
                if (this.state === ProgramState.Silent) {
                    this.state = ProgramState.Up;
                    console.log(`${this.program.shownName} draait weer.`);
                }
            } else if (
                this.state === ProgramState.Up &&
                Date.now() - lastAnswer > LONGEST_SILENCE
            ) {
                this.tellTrouble();
            }
        }
    }

    public async stop(): Promise<void> {
        await stopProcess(this.started);
    }

    private tellTrouble(): void {
        this.state = this.hasEnded ? ProgramState.Ended : ProgramState.Silent;
        const what = this.hasEnded ? 'is gestopt' : 'antwoordt niet';
        tellLastLines(`${this.program.shownName} ${what}.`, this.started.log);
    }

    private async answers(stop: AbortSignal): Promise<boolean> {
        try {
            const { status } = await fetch(this.program.address, {
                headers: { 'x-site-key': this.siteKey },
                redirect: 'manual',
                signal: AbortSignal.any([
                    stop,
                    AbortSignal.timeout(LONGEST_ANSWER),
                ]),
                tls: { rejectUnauthorized: false },
            });
            return this.program.isUp(status);
        } catch {
            stop.throwIfAborted();
            return false;
        }
    }
}
