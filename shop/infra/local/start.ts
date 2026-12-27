import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';

import { packageManager } from '@minomarkt/shop/package.json';
import { customers, staff } from '../start-data/data/customers.ts';
import { loadStartData } from '../start-data/run.ts';
import { bridgeAddress } from './bridge.ts';
import { Databases } from './databases.ts';
import { ReleaseImage } from './image.ts';
import { keptFolder } from './kept.ts';
import {
    CommandProblem,
    handOver,
    runToEnd,
    type Settings,
    takeOver,
    tellLastLines,
} from './processes.ts';
import { describePrograms, RunningProgram } from './programs.ts';
import { projectName } from './project.ts';
import {
    keepSettings,
    type LocalSettings,
    prepareSettings,
    readKept,
} from './settings.ts';

const FOLDER = resolve(import.meta.dirname, '../..');
const WANTED_BUN = packageManager.replace('bun@', '');

const ShopKind = {
    Filled: 'filled',
    Empty: 'empty',
    Image: 'image',
} as const;

type ShopKind = (typeof ShopKind)[keyof typeof ShopKind];

const HEADLINES = {
    [ShopKind.Filled]: 'De winkel draait.',
    [ShopKind.Empty]:
        'De lege winkel draait. Bij het stoppen wordt hij weggegooid.',
    [ShopKind.Image]:
        'De winkel draait. Hij komt uit het release-image en wordt bij het stoppen weggegooid.',
} as const satisfies Record<ShopKind, string>;

const THROWN_AWAY = {
    [ShopKind.Filled]: ['photos'],
    [ShopKind.Empty]: ['mollie', 'photos-empty'],
    [ShopKind.Image]: ['mollie', 'messages', 'photos-image'],
} as const satisfies Record<ShopKind, readonly string[]>;

interface Choices {
    readonly commit: string;
    readonly kind: ShopKind;
    readonly stop: AbortSignal;
}

class StartProblem extends Error {}

function checkBun(): void {
    if (Bun.version !== WANTED_BUN) {
        throw new StartProblem(
            `Je hebt Bun ${Bun.version}, maar de winkel werkt met ${WANTED_BUN}. Installeer die met: bun upgrade --version ${WANTED_BUN}`,
        );
    }
}

async function checkDocker(stop: AbortSignal): Promise<void> {
    if (!Bun.which('docker')) {
        throw new StartProblem('Installeer Docker en start opnieuw.');
    }
    try {
        await runToEnd(
            {
                command: ['docker', 'info'],
                folder: FOLDER,
                name: 'docker',
                settings: {},
            },
            stop,
        );
    } catch (error) {
        if (error instanceof CommandProblem) {
            throw new StartProblem(
                'Docker draait niet. Start Docker en probeer het opnieuw.',
            );
        }
        throw error;
    }
}

async function checkKeptPassword(project: string): Promise<void> {
    if (!readKept().POSTGRES_PASSWORD && (await Databases.haveData(project))) {
        throw new StartProblem(
            `Je .env.local is weg, maar de database van deze map is er nog. Zet het bestand terug. Of begin met een nieuwe winkel, dan ben je de oude gegevens kwijt: docker compose --project-name ${project} down --volumes`,
        );
    }
}

async function makeTables(
    settings: Settings,
    stop: AbortSignal,
): Promise<void> {
    try {
        await runToEnd(
            {
                command: [
                    'bun',
                    '--bun',
                    'medusa',
                    'db:migrate',
                    '--execute-safe-links',
                    '--execute-safe-search',
                ],
                folder: resolve(FOLDER, 'apps/medusa'),
                name: 'tabellen-medusa',
                settings,
            },
            stop,
        );
    } catch (error) {
        tellCommandProblem(error);
    }
}

async function makeContentTables(
    project: string,
    settings: Settings,
    stop: AbortSignal,
): Promise<void> {
    try {
        await runToEnd(
            {
                command: ['bun', 'run', 'content:upgrade'],
                folder: resolve(FOLDER, 'apps/web'),
                name: 'tabellen-payload',
                settings,
            },
            stop,
        );
    } catch (error) {
        tellCommandProblem(error);
        throw new StartProblem(
            `Zonder de tabellen van Payload start de winkel niet. Zijn ze nog op de oude manier gemaakt? Begin dan met een nieuwe winkel, dan ben je de oude gegevens kwijt: docker compose --project-name ${project} down --volumes`,
        );
    }
}

async function fillShop(
    settings: Settings,
    isEmptyShop: boolean,
    stop: AbortSignal,
): Promise<boolean> {
    console.log(
        isEmptyShop ? 'Medewerkers maken...' : 'Voorbeeldgegevens laden...',
    );
    try {
        const { missing, skipped } = await loadStartData({
            isEmptyShop,
            settings,
            stop,
        });
        for (const what of skipped) {
            console.log(`  Overgeslagen: ${what}`);
        }
        if (missing.length > 0) {
            const names = missing.map(({ app, name }) => `${app}/${name}`);
            console.log(
                `  Nog niet gebouwd, dus overgeslagen: ${names.join(', ')}`,
            );
        }
        return true;
    } catch (error) {
        tellCommandProblem(error);
        console.error('De winkel is niet helemaal gevuld.');
        return false;
    }
}

function tellCommandProblem(error: unknown): void {
    if (!(error instanceof CommandProblem)) {
        throw error;
    }
    tellLastLines(error.message, error.log);
}

function showAddresses(
    settings: LocalSettings,
    kind: ShopKind,
    isWhole: boolean,
): void {
    const people = [
        ['Eigenaar', staff, 'eigenaar', settings.LOCAL_OWNER_PASSWORD],
        ['Medewerker', staff, 'medewerker', settings.LOCAL_STAFF_PASSWORD],
        ...(kind === ShopKind.Empty
            ? []
            : ([
                  [
                      'Klant',
                      customers,
                      'noor',
                      settings.LOCAL_CUSTOMER_PASSWORD,
                  ],
              ] as const)),
    ] as const;
    const signIns = people.map(([name, list, wanted, password]) => {
        const email = list.find(({ key }) => key === wanted)?.email ?? '';
        return `  ${name.padEnd(12)}${email.padEnd(28)}${password}`;
    });
    console.log(
        [
            '',
            isWhole
                ? HEADLINES[kind]
                : "Niet alle programma's draaien. Kijk hierboven wat er mis is.",
            '',
            `  Site        ${settings.SITE_ADDRESS}`,
            `  Dashboard   ${settings.DASHBOARD_ADDRESS}/app`,
            `  Nep-Mollie  http://localhost:${settings.MOLLIE_PORT}`,
            `  Nep-Telegram http://localhost:${settings.TELEGRAM_PORT}`,
            '',
            'Inloggen:',
            ...signIns,
            '',
            ...(Bun.which('mkcert')
                ? []
                : [
                      'Je browser waarschuwt één keer voor het certificaat. Ga dan gewoon door.',
                  ]),
            'Berichten bekijken: bun run mails',
            'Stoppen: Ctrl+C',
        ].join('\n'),
    );
}

async function throwAway(databases: Databases, kind: ShopKind): Promise<void> {
    await databases.remove();
    for (const name of THROWN_AWAY[kind]) {
        await rm(keptFolder(name), { force: true, recursive: true });
    }
}

async function runShop({ commit, kind, stop }: Choices): Promise<void> {
    await checkDocker(stop);
    const filledProject = projectName();
    const projects = {
        [ShopKind.Filled]: filledProject,
        [ShopKind.Empty]: `${filledProject}-empty`,
        [ShopKind.Image]: `${filledProject}-image`,
    };
    for (const project of Object.values(projects)) {
        await Databases.stopLeftOver(project);
    }
    await checkKeptPassword(filledProject);
    const kept = await prepareSettings();
    const isKept = kind === ShopKind.Filled;
    const isEmptyShop = kind === ShopKind.Empty;
    const settings = isKept
        ? kept
        : { ...kept, PHOTOS_FOLDER: keptFolder(`photos-${kind}`) };
    const databases = new Databases(projects[kind], settings);
    const image =
        kind === ShopKind.Image
            ? new ReleaseImage(projects[kind], settings, commit)
            : undefined;
    const programs: RunningProgram[] = [];
    try {
        console.log('Databases starten...');
        if (!isKept || !(await Databases.haveData(projects[kind]))) {
            await throwAway(databases, kind);
            for (const name of THROWN_AWAY[kind]) {
                keptFolder(name);
            }
        }
        await databases.start(stop);
        console.log('Bestanden en tabellen maken...');
        if (process.env.FILES_ARE_MADE !== 'yes') {
            await runToEnd(
                {
                    command: ['bun', 'run', 'make-files'],
                    folder: FOLDER,
                    name: 'make-files',
                    settings: { ...settings, TURBO_TELEMETRY_DISABLED: '1' },
                },
                stop,
            );
        }
        const loading = {
            ...settings,
            NODE_ENV: image ? 'production' : 'development',
            TZ: 'UTC',
        };
        await (image ? image.makeTables(stop) : makeTables(loading, stop));
        const MEDUSA_PUBLISHABLE_KEY =
            (await databases.publishableKey(stop)) ?? '';
        await keepSettings({ MEDUSA_PUBLISHABLE_KEY });
        if (!image) {
            await makeContentTables(
                projects[kind],
                { ...loading, MEDUSA_PUBLISHABLE_KEY },
                stop,
            );
        }
        console.log("Programma's starten...");
        for (const program of describePrograms(
            { ...settings, MEDUSA_PUBLISHABLE_KEY },
            image,
            bridgeAddress(),
        )) {
            programs.push(
                await RunningProgram.start(program, settings.SITE_KEY),
            );
        }
        await Promise.all(
            programs.map((program) => program.waitUntilUp(stop)),
        );
        let isFilled = false;
        if (programs.some(({ isMedusa, isUp }) => isMedusa && isUp)) {
            isFilled = await fillShop(
                { ...loading, MEDUSA_PUBLISHABLE_KEY },
                isEmptyShop,
                stop,
            );
        } else {
            console.error('Zonder Medusa worden er geen gegevens geladen.');
        }
        if (image && isFilled && programs.every(({ isUp }) => isUp)) {
            await image.look(stop);
        }
        showAddresses(
            settings,
            kind,
            programs.every(({ isUp }) => isUp) && (!image || isFilled),
        );
        await Promise.all(programs.map((program) => program.watch(stop)));
    } finally {
        console.log('\nStoppen...');
        await Promise.all(programs.map((program) => program.stop()));
        try {
            await (isKept ? databases.stop() : throwAway(databases, kind));
        } catch (error) {
            tellCommandProblem(error);
        }
    }
}

function chooseKind(empty: boolean, image: string | undefined): ShopKind {
    if (image !== undefined) {
        return ShopKind.Image;
    }
    return empty ? ShopKind.Empty : ShopKind.Filled;
}

async function main(): Promise<void> {
    const { values } = parseArgs({
        options: {
            empty: { default: false, type: 'boolean' },
            image: { type: 'string' },
        },
    });
    const stopping = new AbortController();
    for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'] as const) {
        process.on(signal, () => stopping.abort());
    }
    checkBun();
    if (!(await takeOver())) {
        throw new StartProblem(
            'De winkel draait al vanuit deze map. Stop die eerst met Ctrl+C.',
        );
    }
    try {
        await runShop({
            commit: values.image ?? '',
            kind: chooseKind(values.empty, values.image),
            stop: stopping.signal,
        });
    } catch (error) {
        if (!stopping.signal.aborted) {
            throw error;
        }
        console.log('Gestopt.');
    } finally {
        await handOver();
    }
}

try {
    await main();
} catch (error) {
    if (error instanceof CommandProblem) {
        tellCommandProblem(error);
    } else {
        console.error(error instanceof Error ? error.message : error);
    }
    process.exitCode = 1;
}
