import { rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';

import { packageManager } from '../../package.json';
import { customers, staff } from '../start-data/data/customers.ts';
import { loadStartData } from '../start-data/run.ts';
import { Databases } from './databases.ts';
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
const EMPTY_PHOTOS = 'photos-empty';
const LONGEST_ANSWER = 60_000;
const WANTED_BUN = packageManager.replace('bun@', '');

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
    { SITE_URL }: LocalSettings,
    stop: AbortSignal,
): Promise<void> {
    const status = await fetch(`${SITE_URL}/api/users`, {
        signal: AbortSignal.any([stop, AbortSignal.timeout(LONGEST_ANSWER)]),
    }).then(
        (answer) => answer.status,
        () => null,
    );
    stop.throwIfAborted();
    if (status === null || status >= 500) {
        console.error(
            'De tabellen van Payload zijn niet gemaakt. Kijk in .local/logs/site.log.',
        );
    }
}

async function fillShop(
    settings: Settings,
    isEmptyShop: boolean,
    stop: AbortSignal,
): Promise<void> {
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
    } catch (error) {
        tellCommandProblem(error);
        console.error('De winkel is niet helemaal gevuld.');
    }
}

function tellCommandProblem(error: unknown): void {
    if (!(error instanceof CommandProblem)) {
        throw error;
    }
    tellLastLines(error.message, error.log);
}

function headline(isEmptyShop: boolean, isWhole: boolean): string {
    if (!isWhole) {
        return "Niet alle programma's draaien. Kijk hierboven wat er mis is.";
    }
    return isEmptyShop
        ? 'De lege winkel draait. Bij het stoppen wordt hij weggegooid.'
        : 'De winkel draait.';
}

function showAddresses(
    settings: LocalSettings,
    isEmptyShop: boolean,
    isWhole: boolean,
): void {
    const people = [
        ['Eigenaar', staff, 'eigenaar', settings.LOCAL_OWNER_PASSWORD],
        ['Medewerker', staff, 'medewerker', settings.LOCAL_STAFF_PASSWORD],
        ...(isEmptyShop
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
            headline(isEmptyShop, isWhole),
            '',
            `  Site        ${settings.SITE_ADDRESS}`,
            `  Dashboard   ${settings.DASHBOARD_ADDRESS}/app`,
            `  Nep-Mollie  http://localhost:${settings.MOLLIE_PORT}`,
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

async function throwEmptyShopAway(empty: Databases): Promise<void> {
    await empty.remove();
    for (const name of ['mollie', EMPTY_PHOTOS]) {
        await rm(keptFolder(name), { force: true, recursive: true });
    }
}

async function runShop(
    isEmptyShop: boolean,
    stop: AbortSignal,
): Promise<void> {
    await checkDocker(stop);
    const filledProject = projectName();
    const emptyProject = `${filledProject}-empty`;
    await Databases.stopLeftOver(filledProject);
    await Databases.stopLeftOver(emptyProject);
    await checkKeptPassword(filledProject);
    const kept = await prepareSettings();
    const settings = isEmptyShop
        ? { ...kept, PHOTOS_FOLDER: keptFolder(EMPTY_PHOTOS) }
        : kept;
    const filled = new Databases(filledProject, settings);
    const empty = new Databases(emptyProject, settings);
    const databases = isEmptyShop ? empty : filled;
    const programs: RunningProgram[] = [];
    try {
        console.log('Databases starten...');
        if (isEmptyShop) {
            await throwEmptyShopAway(empty);
            keptFolder(EMPTY_PHOTOS);
        }
        await databases.start(stop);
        console.log('Bestanden en tabellen maken...');
        await runToEnd(
            {
                command: ['bun', 'run', 'make-files'],
                folder: FOLDER,
                name: 'make-files',
                settings: { ...settings, TURBO_TELEMETRY_DISABLED: '1' },
            },
            stop,
        );
        const loading = { ...settings, NODE_ENV: 'development', TZ: 'UTC' };
        await makeTables(loading, stop);
        const MEDUSA_PUBLISHABLE_KEY =
            (await databases.publishableKey(stop)) ?? '';
        await keepSettings({ MEDUSA_PUBLISHABLE_KEY });
        console.log("Programma's starten...");
        for (const program of describePrograms({
            ...settings,
            MEDUSA_PUBLISHABLE_KEY,
        })) {
            programs.push(
                await RunningProgram.start(program, settings.SITE_KEY),
            );
        }
        await Promise.all(
            programs.map((program) => program.waitUntilUp(stop)),
        );
        await makeContentTables(settings, stop);
        if (programs.some(({ isMedusa, isUp }) => isMedusa && isUp)) {
            await fillShop(loading, isEmptyShop, stop);
        } else {
            console.error('Zonder Medusa worden er geen gegevens geladen.');
        }
        showAddresses(
            settings,
            isEmptyShop,
            programs.every(({ isUp }) => isUp),
        );
        await Promise.all(programs.map((program) => program.watch(stop)));
    } finally {
        console.log('\nStoppen...');
        await Promise.all(programs.map((program) => program.stop()));
        await (isEmptyShop ? throwEmptyShopAway(empty) : filled.stop());
    }
}

async function main(): Promise<void> {
    const { values } = parseArgs({
        options: { empty: { default: false, type: 'boolean' } },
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
        await runShop(values.empty, stopping.signal);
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
