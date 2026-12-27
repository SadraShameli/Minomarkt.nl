import { existsSync } from 'node:fs';
import { statfs } from 'node:fs/promises';
import { join } from 'node:path';

import { packageManager } from '@minomarkt/shop/package.json';
import { chromium, webkit } from '@playwright/test';
import { $ } from 'bun';

import { readKept } from '../local/settings.ts';
import { Machine } from './machines.ts';
import { askRoom, GIBIBYTE } from './memory.ts';
import { SHOP_FOLDER } from './missing.ts';
import { MACHINE_SETTING } from './order.ts';
import {
    describeJobs,
    MOLLIE_NAMES,
    RELEASE_SETTINGS,
} from './parts.ts';
import { roomFor } from './plan.ts';

const LEAST_DOCKER_MEMORY = 7 * GIBIBYTE;
const LEAST_DISK = 25 * GIBIBYTE;
const FIRST_HOUR = 6;
const LAST_HOUR = 17;
const USER_IN_IMAGE = 1000;

export interface Facts {
    readonly bun: string;
    readonly currentShop: boolean;
    readonly diskBytes: number;
    readonly dockerBytes: number | null;
    readonly hour: number;
    readonly missingBrowsers: readonly string[];
    readonly missingPrograms: readonly string[];
    readonly missingSettings: readonly string[];
    readonly roomGb: number;
    readonly userNumber: number;
    readonly wantedRoomGb: number;
}

function inGigabytes(bytes: number): string {
    return (bytes / GIBIBYTE).toFixed(1).replace('.', ',');
}

export function findObstacles({
    bun,
    currentShop,
    diskBytes,
    dockerBytes,
    hour,
    missingBrowsers,
    missingPrograms,
    missingSettings,
    roomGb,
    userNumber,
    wantedRoomGb,
}: Facts): readonly string[] {
    const wantedBun = packageManager.replace('bun@', '');
    return [
        ...(bun === wantedBun
            ? []
            : [`Bun is ${bun}, de winkel werkt met ${wantedBun}.`]),
        ...missingPrograms.map((name) => `Installeer ${name}.`),
        ...(dockerBytes === null ? ['Docker draait niet. Start Docker.'] : []),
        ...(dockerBytes !== null && dockerBytes < LEAST_DOCKER_MEMORY
            ? [
                  `Docker heeft ${inGigabytes(dockerBytes)} GB geheugen. Geef het 8 GB: Docker Desktop, Settings, Resources, Memory limit.`,
              ]
            : []),
        ...(diskBytes < LEAST_DISK
            ? [
                  `Er is ${inGigabytes(diskBytes)} GB vrij op de schijf. Maak ruimte tot ${inGigabytes(LEAST_DISK)} GB.`,
              ]
            : []),
        ...(roomGb < wantedRoomGb
            ? [
                  `Er is ruimte voor ${inGigabytes(roomGb * GIBIBYTE)} GB aan programma's. Sluit programma's tot er ruimte is voor ${wantedRoomGb} GB.`,
              ]
            : []),
        ...(userNumber === USER_IN_IMAGE
            ? []
            : [
                  `De gebruiker op deze computer heeft nummer ${userNumber}. De programma's in de images schrijven als nummer ${USER_IN_IMAGE}: gebruik de gebruiker met dat nummer.`,
              ]),
        ...missingBrowsers.map(
            (name) =>
                `De browser ${name} is er niet. Haal hem met: bunx --bun --no-install playwright install ${name}`,
        ),
        ...(currentShop
            ? []
            : [
                  'Zet CURRENT_SHOP_FOLDER in .env.local, de map van de huidige winkel, en laat die winkel draaien.',
              ]),
        ...missingSettings.map(
            (name) => `In ${RELEASE_SETTINGS} ontbreekt ${name}.`,
        ),
        ...(hour < FIRST_HOUR || hour >= LAST_HOUR
            ? [
                  `Begin tussen ${FIRST_HOUR}:00 en ${LAST_HOUR}:00. Rond middernacht slaan tests over die een afhaaltijd van vandaag nodig hebben.`,
              ]
            : []),
    ];
}

async function readDockerMemory(): Promise<number | null> {
    const { exitCode, stdout } =
        await $`docker info --format ${'{{.MemTotal}}'}`.nothrow().quiet();
    return exitCode === 0 ? Number(stdout.toString()) : null;
}

async function doesCurrentShopRun(): Promise<boolean> {
    const folder = readKept().CURRENT_SHOP_FOLDER;
    if (!folder || !existsSync(folder) || !Bun.which('wp')) {
        return false;
    }
    const { exitCode } = await $`wp --path=${folder} option get siteurl`
        .nothrow()
        .quiet();
    return exitCode === 0;
}

async function readFacts(): Promise<Facts> {
    const isMac = process.env[MACHINE_SETTING] !== Machine.Pc;
    const machine = isMac ? Machine.Mac : Machine.Pc;
    const kept = readKept(join(SHOP_FOLDER, RELEASE_SETTINGS));
    const [currentShop, disk, dockerBytes, roomGb] = await Promise.all([
        isMac ? doesCurrentShopRun() : true,
        statfs(SHOP_FOLDER),
        readDockerMemory(),
        askRoom(),
    ]);
    const programs = ['docker', 'k6', ...(isMac ? ['wp'] : [])];
    return {
        bun: Bun.version,
        currentShop,
        diskBytes: disk.bavail * disk.bsize,
        dockerBytes,
        hour: isMac ? new Date().getHours() : FIRST_HOUR,
        missingBrowsers: [chromium, webkit]
            .filter((browser) => !existsSync(browser.executablePath()))
            .map((browser) => browser.name()),
        missingPrograms: programs.filter((name) => !Bun.which(name)),
        missingSettings: isMac
            ? MOLLIE_NAMES.filter((name) => !kept[name])
            : [],
        roomGb,
        userNumber: isMac
            ? USER_IN_IMAGE
            : (process.getuid?.() ?? USER_IN_IMAGE),
        wantedRoomGb: Math.max(
            ...describeJobs()
                .filter(({ machines }) => machines.includes(machine))
                .map((job) => roomFor(job, machine)),
        ),
    };
}

if (import.meta.main) {
    const obstacles = findObstacles(await readFacts());
    console.log(obstacles.join('\n') || 'Alles staat klaar.');
    process.exitCode = obstacles.length === 0 ? 0 : 1;
}
