import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

import { runToEnd } from './processes.ts';
import { chooseSubnet } from './project.ts';
import type { LocalSettings } from './settings.ts';

const FOLDER = resolve(import.meta.dirname, '../..');
const COMPOSE_FILE = join(import.meta.dirname, 'compose.yaml');

const LAST_DATABASE =
    "SELECT 'complete' FROM pg_database WHERE datname = 'payload'";
const PUBLISHABLE_KEY =
    "SELECT token FROM api_key WHERE type = 'publishable' AND revoked_at IS NULL AND deleted_at IS NULL ORDER BY created_at LIMIT 1";

export class Databases {
    private subnet: Promise<string> | undefined;

    public constructor(
        private readonly project: string,
        private readonly settings: LocalSettings,
    ) {}

    public static async haveData(project: string): Promise<boolean> {
        const names = await runToEnd({
            command: ['docker', 'volume', 'ls', '--format', '{{.Name}}'],
            folder: FOLDER,
            name: 'docker',
            settings: {},
        });
        return names.split('\n').includes(`${project}_postgres`);
    }

    public static async stopLeftOver(project: string): Promise<void> {
        await runToEnd({
            command: ['docker', 'compose', '--project-name', project, 'stop'],
            folder: tmpdir(),
            name: 'docker',
            settings: {},
        });
    }

    public async start(stop: AbortSignal): Promise<void> {
        await this.up(stop);
        const answer = await this.ask('postgres', LAST_DATABASE, stop);
        if (!answer.includes('complete')) {
            await this.remove();
            await this.up(stop);
        }
    }

    public async publishableKey(
        stop: AbortSignal,
    ): Promise<string | undefined> {
        const answer = await this.ask('medusa', PUBLISHABLE_KEY, stop);
        return /pk_\w+/.exec(answer)?.[0];
    }

    public async stop(): Promise<void> {
        await this.compose(['stop']);
    }

    public async remove(): Promise<void> {
        await this.compose(['down', '--volumes', '--remove-orphans']);
    }

    private async up(stop: AbortSignal): Promise<void> {
        await this.compose(['up', '--detach', '--wait'], stop);
    }

    private ask(
        database: string,
        question: string,
        stop: AbortSignal,
    ): Promise<string> {
        return this.compose(
            [
                'exec',
                '--no-TTY',
                'postgres',
                'psql',
                '--username=postgres',
                `--dbname=${database}`,
                '--tuples-only',
                '--no-align',
                `--command=${question}`,
            ],
            stop,
        );
    }

    private async compose(
        parameters: readonly string[],
        stop?: AbortSignal,
    ): Promise<string> {
        this.subnet ??= chooseSubnet(this.project);
        const SHOP_SUBNET = await this.subnet;
        return runToEnd(
            {
                command: [
                    'docker',
                    'compose',
                    '--file',
                    COMPOSE_FILE,
                    '--project-name',
                    this.project,
                    ...parameters,
                ],
                folder: FOLDER,
                name: 'databases',
                settings: {
                    ...this.settings,
                    SHOP_PROJECT: this.project,
                    SHOP_SUBNET,
                },
            },
            stop,
        );
    }
}
