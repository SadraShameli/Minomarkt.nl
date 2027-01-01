import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { WorkerMode } from '@minomarkt/medusa/src/environment';
import { readMode, ShopMode } from '@minomarkt/shared/mode';
import { outsideSettings } from '@minomarkt/tests/fakes/outside/settings';
import { dsnAt } from '@minomarkt/tests/fakes/reports/receiver';
import type { PlaywrightTestConfig } from '@playwright/test';

import { MEDUSA_BUILD, OUTPUT_FOLDER } from './settings.ts';

type Program = Extract<
    NonNullable<PlaywrightTestConfig['webServer']>,
    readonly unknown[]
>[number];

const SHOP_FOLDER = fileURLToPath(new URL('../../../', import.meta.url));

const FIRST_PORT = 11_000;
const CHECKOUTS = 650;
const PORTS_PER_CHECKOUT = 12;
const LONGEST_START_MS = 120_000;
const LONGEST_STOP_MS = 20_000;
const LOCALHOST = '127.0.0.1';
const START_MEDUSA = `bun --bun --preload ./instrument.mjs ../../node_modules/.bin/medusa start --host ${LOCALHOST}`;

const PLACES = [
    'site',
    'medusa',
    'worker',
    'render',
    'mollie',
    'telegram',
    'outside',
    'reports',
    'medusa 1',
    'medusa 2',
    'medusa 3',
] as const;
const MEDUSAS = ['medusa 1', 'medusa 2', 'medusa 3'] as const;

function portOf(place: (typeof PLACES)[number]): string {
    const checkout =
        createHash('sha256').update(SHOP_FOLDER).digest().readUInt32BE() %
        CHECKOUTS;
    return String(
        FIRST_PORT + PORTS_PER_CHECKOUT * checkout + PLACES.indexOf(place),
    );
}

function addressOf(place: (typeof PLACES)[number]): string {
    return `http://localhost:${portOf(place)}`;
}

export const MEDUSA_ADDRESSES = MEDUSAS.map(addressOf);

const hasPretendServices = readMode() === ShopMode.Local;

export const REPORTS_DSN = dsnAt(portOf('reports'));
export const REPORTS_ADDRESS = new URL(REPORTS_DSN).origin;

export const OWN_ADDRESSES = {
    MESSAGES_FOLDER: path.join(OUTPUT_FOLDER, 'messages'),
    DASHBOARD_ADDRESS: addressOf('medusa'),
    MEDUSA_URL: addressOf('medusa'),
    RENDER_PORT: portOf('render'),
    RENDER_URL: addressOf('render'),
    SITE_ADDRESS: addressOf('site'),
    SITE_URL: addressOf('site'),
    ...(hasPretendServices && {
        ...outsideSettings(addressOf('outside')),
        MOLLIE_API_ENDPOINT: `${addressOf('mollie')}/v2/`,
        SENTRY_DSN: REPORTS_DSN,
        TELEGRAM_API_ROOT: addressOf('telegram'),
    }),
};

function program(
    name: string,
    { env = {}, ...start }: Pick<Program, 'command' | 'cwd' | 'env' | 'url'>,
): Program {
    return {
        ...start,
        env: { ...env, NODE_ENV: 'production', TZ: 'UTC' },
        gracefulShutdown: { signal: 'SIGTERM', timeout: LONGEST_STOP_MS },
        name,
        reuseExistingServer: false,
        timeout: LONGEST_START_MS,
    };
}

export const OWN_PROGRAMS: Program[] = [
    ...(hasPretendServices
        ? [
              program('fakes', {
                  command: 'bun run fakes',
                  env: { REPORTS_PORT: portOf('reports') },
                  url: addressOf('telegram'),
              }),
          ]
        : []),
    ...MEDUSAS.map((place) =>
        program(place, {
            command: START_MEDUSA,
            cwd: MEDUSA_BUILD,
            env: {
                PORT: portOf(place),
                SENTRY_DSN: '',
                WORKER_MODE: WorkerMode.Server,
            },
            url: `${addressOf(place)}/health`,
        }),
    ),
    program('medusa', {
        command: ['bun', 'tests/e2e/share-medusa.ts', portOf('medusa')]
            .concat(MEDUSAS.map(portOf))
            .join(' '),
        url: `${addressOf('medusa')}/health`,
    }),
    program('worker', {
        command: START_MEDUSA,
        cwd: MEDUSA_BUILD,
        env: {
            PORT: portOf('worker'),
            SENTRY_DSN: '',
            WORKER_MODE: WorkerMode.Worker,
        },
        url: `${addressOf('worker')}/health`,
    }),
    program('render', {
        command: 'bun src/server.ts',
        cwd: 'apps/render',
        url: `${addressOf('render')}/health`,
    }),
    program('site', {
        command: 'bun run --cwd=apps/web start',
        env: { SITE_PORT: portOf('site') },
        url: `${addressOf('site')}/robots.txt`,
    }),
];
