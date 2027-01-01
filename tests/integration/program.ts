import { type ChildProcess, spawn } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as wait } from 'node:timers/promises';

import { findFreePort, LOCALHOST, MEDUSA_FOLDER } from './places.ts';
import type { Settings } from './run-command.ts';

const LONGEST_START = 120_000;
const LONGEST_STOP = 20_000;
const TIME_BETWEEN_QUESTIONS = 250;
const KEPT_OUTPUT = 20_000;

export class Program {
    public readonly address: string;
    private output = '';
    private process: ChildProcess | undefined;

    private constructor(
        private readonly name: string,
        private readonly port: number,
        private readonly settings: Settings,
    ) {
        this.address = `http://${LOCALHOST}:${port}`;
        process.once('exit', () => {
            this.signal('SIGKILL');
        });
    }

    public static async started(
        name: string,
        settings: Settings,
    ): Promise<Program> {
        const program = new Program(name, await findFreePort(), settings);
        await program.start();
        return program;
    }

    public get lastOutput(): string {
        return this.output;
    }

    public async start(): Promise<void> {
        if (this.isRunning(this.process)) {
            throw new Error(`${this.name} runs already.`);
        }
        const started = spawn(
            'bun',
            [
                '--bun',
                'medusa',
                'start',
                '--host',
                LOCALHOST,
                '--port',
                String(this.port),
            ],
            {
                cwd: MEDUSA_FOLDER,
                detached: true,
                env: { ...process.env, ...this.settings },
                stdio: ['ignore', 'pipe', 'pipe'],
            },
        );
        this.process = started;
        for (const stream of [started.stdout, started.stderr]) {
            stream.on('data', (part: Buffer) => {
                this.output = `${this.output}${part.toString()}`.slice(
                    -KEPT_OUTPUT,
                );
            });
        }
        await this.waitUntilReady(started);
    }

    public async stop(): Promise<void> {
        const forced = setTimeout(() => {
            this.signal('SIGKILL');
        }, LONGEST_STOP);
        await this.end('SIGTERM');
        clearTimeout(forced);
    }

    public async kill(): Promise<void> {
        await this.end('SIGKILL');
    }

    private async end(signal: NodeJS.Signals): Promise<void> {
        const running = this.process;
        if (!this.isRunning(running)) {
            return;
        }
        const closed = once(running, 'close');
        this.signal(signal);
        await closed;
    }

    private isRunning(
        started: ChildProcess | undefined,
    ): started is ChildProcess {
        return started?.exitCode === null && started.signalCode === null;
    }

    private signal(signal: NodeJS.Signals): void {
        if (this.isRunning(this.process) && this.process.pid !== undefined) {
            process.kill(-this.process.pid, signal);
        }
    }

    private async waitUntilReady(started: ChildProcess): Promise<void> {
        const end = Date.now() + LONGEST_START;
        while (this.isRunning(started) && Date.now() < end) {
            if (await this.answers()) {
                return;
            }
            await wait(TIME_BETWEEN_QUESTIONS);
        }
        await this.kill();
        throw new Error(`${this.name} did not start.\n${this.output}`);
    }

    private async answers(): Promise<boolean> {
        try {
            const { ok } = await fetch(`${this.address}/health`);
            return ok;
        } catch {
            return false;
        }
    }
}
