import { existsSync } from 'node:fs';
import { statfs } from 'node:fs/promises';
import { join } from 'node:path';

import { packageManager } from '@minomarkt/shop/package.json';
import { chromium, webkit } from '@playwright/test';
import { $ } from 'bun';

import { readKept } from '../local/settings.ts';
import { SHOP_FOLDER } from './missing.ts';
import { MOLLIE_NAMES, TEST_SHOP_NAMES, TEST_SHOP_SETTINGS } from './parts.ts';

const GIBIBYTE = 1024 ** 3;
const LEAST_DOCKER_MEMORY = 6 * GIBIBYTE;
const LEAST_DISK = 25 * GIBIBYTE;
const FIRST_HOUR = 6;
const LAST_HOUR = 17;
const IMAGES = ['shop', 'render'] as const;

export interface Facts {
    readonly bun: string;
    readonly currentShop: boolean;
    readonly diskBytes: number;
    readonly dockerBytes: number | null;
    readonly hour: number;
    readonly missingBrowsers: readonly string[];
    readonly missingImages: readonly string[];
    readonly missingPrograms: readonly string[];
    readonly testShop: Readonly<Record<string, string>> | null;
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
    missingImages,
    missingPrograms,
    testShop,
}: Facts): readonly string[] {
    const wantedBun = packageManager.replace('bun@', '');
    const names = [...MOLLIE_NAMES, ...TEST_SHOP_NAMES].filter(
        (name) => !testShop?.[name],
    );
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
        ...missingImages.map(
            (name) =>
                `Het image ${name} van deze versie is er niet, of je mag het niet zien. Zet een tag shop-image-* op deze versie, wacht op GitHub, en log in met: docker login ghcr.io`,
        ),
        ...missingBrowsers.map(
            (name) =>
                `De browser ${name} is er niet. Haal hem met: bunx --bun --no-install playwright install ${name}`,
        ),
        ...(currentShop
            ? []
            : [
                  'Zet CURRENT_SHOP_FOLDER in .env.local, de map van de huidige winkel, en laat die winkel draaien.',
              ]),
        ...(testShop === null
            ? [
                  'Er is geen .env.release. Dan blijven Mollie in testmodus en de 50 mensen tegelijk open.',
              ]
            : names.map((name) => `In .env.release ontbreekt ${name}.`)),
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

async function hasImage(name: string, commit: string): Promise<boolean> {
    const image = `ghcr.io/sadrashameli/minomarkt-${name}:${commit}`;
    const { exitCode } = await $`docker manifest inspect ${image}`
        .nothrow()
        .quiet();
    return exitCode === 0;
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
    const commit = (await $`git rev-parse HEAD`.text()).trim();
    const testShop = join(SHOP_FOLDER, TEST_SHOP_SETTINGS);
    const [currentShop, dockerBytes, disk, images] = await Promise.all([
        doesCurrentShopRun(),
        readDockerMemory(),
        statfs(SHOP_FOLDER),
        Promise.all(IMAGES.map((name) => hasImage(name, commit))),
    ]);
    return {
        bun: Bun.version,
        currentShop,
        diskBytes: disk.bavail * disk.bsize,
        dockerBytes,
        hour: new Date().getHours(),
        missingBrowsers: [chromium, webkit]
            .filter((browser) => !existsSync(browser.executablePath()))
            .map((browser) => browser.name()),
        missingImages: IMAGES.filter((_, place) => !images[place]),
        missingPrograms: ['docker', 'k6', 'wp'].filter(
            (name) => !Bun.which(name),
        ),
        testShop: existsSync(testShop) ? readKept(testShop) : null,
    };
}

if (import.meta.main) {
    const obstacles = findObstacles(await readFacts());
    console.log(obstacles.join('\n') || 'Alles staat klaar.');
    process.exitCode = obstacles.length === 0 ? 0 : 1;
}
