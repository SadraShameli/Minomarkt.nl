import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

import { WorkerMode } from '@minomarkt/medusa/src/environment';
import { readMode, ShopMode } from '@minomarkt/shared/mode';
import { outsideSettings } from '@minomarkt/tests/fakes/outside/settings';
import type { PlaywrightTestConfig } from '@playwright/test';

import { MEDUSA_BUILD } from './settings.ts';

type Program = Extract<
    NonNullable<PlaywrightTestConfig['webServer']>,
    readonly unknown[]
>[number];

const SHOP_FOLDER = fileURLToPath(new URL('../../../', import.meta.url));

const FIRST_PORT = 11_000;
const CHECKOUTS = 800;
const PORTS_PER_CHECKOUT = 10;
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
] as const;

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

const hasPretendServices = readMode() === ShopMode.Local;

export const OWN_ADDRESSES = {
    DASHBOARD_ADDRESS: addressOf('medusa'),
    MEDUSA_URL: addressOf('medusa'),
    RENDER_PORT: portOf('render'),
    RENDER_URL: addressOf('render'),
    SITE_ADDRESS: addressOf('site'),
    SITE_URL: addressOf('site'),
    ...(hasPretendServices && {
        ...outsideSettings(addressOf('outside')),
        MOLLIE_API_ENDPOINT: `${addressOf('mollie')}/v2/`,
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
                  url: addressOf('telegram'),
              }),
          ]
        : []),
    program('medusa', {
        command: START_MEDUSA,
        cwd: MEDUSA_BUILD,
        env: { PORT: portOf('medusa'), WORKER_MODE: WorkerMode.Server },
        url: `${addressOf('medusa')}/health`,
    }),
    program('worker', {
        command: START_MEDUSA,
        cwd: MEDUSA_BUILD,
        env: { PORT: portOf('worker'), WORKER_MODE: WorkerMode.Worker },
        url: `${addressOf('worker')}/health`,
    }),
    program('render', {
        command: 'bun --preload ./instrument.ts src/server.ts',
        cwd: 'apps/render',
        url: `${addressOf('render')}/health`,
    }),
    program('site', {
        command: 'bun run --cwd=apps/web start',
        env: { PORT: portOf('site') },
        url: `${addressOf('site')}/robots.txt`,
    }),
];
