import path from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

import { ImageProgram, type ReleaseImage } from './image.ts';
import {
    ALIVE_PATH,
    type StartedProcess,
    startProcess,
    stopProcess,
    tellLastLines,
    type Work,
} from './processes.ts';
import type { LocalSettings } from './settings.ts';

const FOLDER = path.resolve(import.meta.dirname, '../..');
const TIME_BETWEEN_QUESTIONS = 500;
const TIME_BETWEEN_LOOKS = 5000;
const LONGEST_ANSWER = 30_000;
const LONGEST_START = 5 * 60_000;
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

export function describePrograms(
    settings: LocalSettings & { readonly MEDUSA_PUBLISHABLE_KEY: string },
    image?: ReleaseImage,
    bridge?: string,
): readonly Program[] {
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
    const programs: readonly Program[] = [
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
            address: `http://localhost:${settings.OUTSIDE_PORT}`,
            isUp: answersWell,
            shownName: 'Nep-Google en nep-Brevo',
            work: {
                command: ['bun', 'infra/local/outside/server.ts'],
                folder: FOLDER,
                name: 'outside',
                settings: shared,
            },
        },
        {
            address: `http://localhost:${settings.TELEGRAM_PORT}`,
            isUp: answersWell,
            shownName: 'Nep-Telegram',
            work: {
                command: ['bun', 'tests/telegram/pretend/server.ts'],
                folder: FOLDER,
                name: 'telegram',
                settings: shared,
            },
        },
        {
            address: `${settings.MEDUSA_URL}/health`,
            isUp: answersWell,
            shownName: 'Medusa',
            work: {
                command: medusa(settings.MEDUSA_PORT),
                folder: path.join(FOLDER, 'apps/medusa'),
                name: ImageProgram.Medusa,
                settings: shared,
            },
        },
        {
            address: `http://127.0.0.1:${settings.WORKER_PORT}/health`,
            isUp: answersWell,
            shownName: 'Worker',
            work: {
                command: medusa(settings.WORKER_PORT, '--no-types'),
                folder: path.join(FOLDER, 'apps/medusa'),
                name: ImageProgram.Worker,
                settings: { ...shared, WORKER_MODE: 'worker' },
            },
        },
        {
            address: `${settings.RENDER_URL}${ALIVE_PATH}`,
            isUp: answersWell,
            shownName: 'Render',
            work: {
                command: ['bun', 'run', 'dev'],
                folder: path.join(FOLDER, 'apps/render'),
                name: ImageProgram.Render,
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
                    'localhost',
                    '--port',
                    settings.SITE_PORT,
                ],
                folder: path.join(FOLDER, 'apps/web'),
                name: ImageProgram.Site,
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
    if (image === undefined) {
        return programs;
    }
    const inImage = Object.values(ImageProgram);
    const bridges: readonly Program[] =
        bridge === undefined
            ? []
            : [
                  {
                      address: `http://${bridge}:${settings.MOLLIE_PORT}`,
                      isUp: answersWell,
                      shownName: 'Brug naar de containers',
                      work: {
                          command: ['bun', 'infra/local/bridge.ts'],
                          folder: FOLDER,
                          name: 'bridge',
                          settings: shared,
                      },
                  },
              ];
    return [...bridges, ...programs].map((program) => {
        const name = inImage.find((one) => one === program.work.name);
        return name === undefined
            ? program
            : {
                  ...program,
                  work: image.start(name, settings.MEDUSA_PUBLISHABLE_KEY),
              };
    });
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
        return this.program.work.name === ImageProgram.Medusa;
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
