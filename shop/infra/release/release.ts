import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { resolve } from 'node:path';
import { parseArgs } from 'node:util';

import type { ShopMode } from '@minomarkt/shared/mode';
import { z } from 'zod';

import { Place, Program, RELEASED_PROGRAMS } from './applications.ts';
import { Dokploy, ReleaseProblem } from './dokploy.ts';
import { goBack } from './go-back.ts';
import { hasImages, isReplaced } from './registry.ts';
import { isCommit, messageOf, RunningShop } from './running-shop.ts';
import {
    readDokploySettings,
    readGitHubSettings,
    readServer,
    tellProblem,
} from './settings.ts';

const CHECK_SHOP = resolve(import.meta.dirname, '../../apps/render/watch/check-shop.ts');
const CHECK_MILLISECONDS = 5 * 60_000;

export const ReleaseForm = {
    Normal: 'normal',
    First: 'first',
} as const;

export type ReleaseForm = (typeof ReleaseForm)[keyof typeof ReleaseForm];

export interface ShopCheck {
    readonly address: string;
    readonly form: ReleaseForm;
    readonly mode: ShopMode;
}

export interface Outside {
    readonly checkShop: (check: ShopCheck) => Promise<boolean>;
    readonly hasImages: (commit: string) => Promise<boolean>;
    readonly isReplaced: (commit: string, branch: string) => Promise<boolean>;
    readonly say: (text: string) => void;
}

interface Release {
    readonly branch: string | null;
    readonly commit: string;
    readonly form: ReleaseForm;
    readonly outside: Outside;
    readonly shop: RunningShop;
}

interface Progress {
    hasStep: boolean;
    hasChangedPrograms: boolean;
    now: string;
}

async function requireDescribed({ shop }: Release): Promise<void> {
    const differences = await shop.findDifferences();
    if (differences.length > 0) {
        throw new ReleaseProblem(
            `Dokploy is not as applications.ts says: ${differences.join('; ')}. Run make-applications.ts first`,
        );
    }
}

async function requireNewest({
    branch,
    commit,
    outside,
}: Release): Promise<void> {
    if (branch !== null && (await outside.isReplaced(commit, branch))) {
        throw new ReleaseProblem('a newer commit replaces this release');
    }
}

async function checkStart(release: Release): Promise<string | null> {
    const { commit, form, outside, shop } = release;
    if (form === ReleaseForm.First && shop.wasLive) {
        throw new ReleaseProblem(
            'the shop was live before, so the form "first" is refused',
        );
    }
    const previous = shop.good?.now ?? null;
    if (form === ReleaseForm.Normal && previous === null) {
        throw new ReleaseProblem(
            `no good commit is written down for the mode ${shop.mode}, so there is no way back`,
        );
    }
    if (await shop.isDeploying()) {
        throw new ReleaseProblem('another release is running');
    }
    await requireDescribed(release);
    if (!(await outside.hasImages(commit))) {
        throw new ReleaseProblem('the image of this commit does not exist');
    }
    await requireNewest(release);
    return form === ReleaseForm.First ? null : previous;
}

async function tellPages({ outside, shop }: Release): Promise<void> {
    try {
        const failed = await shop.openPages();
        for (const path of failed) {
            outside.say(`This page failed: ${path}`);
        }
    } catch (error) {
        outside.say(`Not every page was opened: ${messageOf(error)}`);
    }
}

async function runSteps(
    release: Release,
    previous: string | null,
    progress: Progress,
): Promise<void> {
    const { commit, form, outside, shop } = release;
    const begin = (text: string): void => {
        progress.now = text;
        outside.say(text);
    };

    begin('Step 2: save the data');
    await shop.save();
    await requireNewest(release);

    begin('Step 3: change the tables');
    progress.hasStep = true;
    await shop.startStep(commit);
    await shop.changeTables();

    begin('Step 4: start the programs');
    progress.hasChangedPrograms = true;
    for (const program of RELEASED_PROGRAMS) {
        await shop.deploy(program, commit);
        await shop.ask(program);
        outside.say(`${program} runs`);
    }

    begin('Step 5: ask every program for its commit and mode');
    for (const program of RELEASED_PROGRAMS) {
        await shop.ask(program);
    }

    begin('Step 6: look at the shop');
    const { address, mode } = shop;
    if (!(await outside.checkShop({ address, form, mode }))) {
        throw new ReleaseProblem('the shop does not work as it should');
    }
    await tellPages(release);

    begin('Step 7: write the good commit down');
    await shop.stop(Program.Step);
    progress.hasStep = false;
    await shop.writeGood({
        before: previous === commit ? (shop.good?.before ?? null) : previous,
        now: commit,
    });
}

async function stopAll(
    shop: RunningShop,
    programs: readonly Program[],
): Promise<void> {
    const problems: string[] = [];
    for (const program of programs) {
        try {
            await shop.stop(program);
        } catch (error) {
            problems.push(`${program}: ${messageOf(error)}`);
        }
    }
    if (problems.length > 0) {
        throw new ReleaseProblem(
            `Not everything stopped, look at once. ${problems.join('. ')}`,
        );
    }
}

async function undo(
    { form, shop }: Release,
    previous: string | null,
    { hasChangedPrograms, hasStep }: Progress,
): Promise<string> {
    if (form === ReleaseForm.First) {
        await stopAll(shop, [...RELEASED_PROGRAMS, Program.Step]);
        return 'All programs are stopped';
    }
    if (hasChangedPrograms && previous !== null) {
        await goBack(shop, previous);
        return `All programs run ${previous} again`;
    }
    if (hasStep) {
        await stopAll(shop, [Program.Step]);
    }
    return 'The programs did not change';
}

export async function runRelease(release: Release): Promise<void> {
    const progress: Progress = {
        hasChangedPrograms: false,
        hasStep: false,
        now: 'Step 1: look whether the release may start',
    };
    release.outside.say(progress.now);
    let previous: string | null;
    try {
        previous = await checkStart(release);
    } catch (error) {
        throw new ReleaseProblem(
            `${progress.now}: ${messageOf(error)}. Nothing changed`,
        );
    }
    try {
        await runSteps(release, previous, progress);
    } catch (error) {
        const reason = `${progress.now}: ${messageOf(error)}`;
        release.outside.say(reason);
        let result: string;
        try {
            result = await undo(release, previous, progress);
        } catch (undoError) {
            result = messageOf(undoError);
        }
        throw new ReleaseProblem(`${reason}. ${result}`);
    }
}

function shopChecker(server: string | null): Outside['checkShop'] {
    return async ({ address, form, mode }) => {
        const settings: Record<string, string> = {
            SHOP_CHECK_ADDRESS: address,
            SHOP_CHECK_EXPECTS: form === ReleaseForm.First ? 'closed' : 'open',
            SHOP_CHECK_MODE: mode,
        };
        for (const name of ['CHROMIUM_PATH', 'HOME', 'PATH']) {
            const value = process.env[name];
            if (value !== undefined) {
                settings[name] = value;
            }
        }
        if (server !== null) {
            settings.SHOP_CHECK_SERVER = server;
        }
        const check = spawn(process.execPath, [CHECK_SHOP, '--once'], {
            env: settings,
            stdio: ['ignore', 'inherit', 'ignore'],
            timeout: CHECK_MILLISECONDS,
        });
        try {
            const [code] = await once(check, 'exit');
            return code === 0;
        } catch {
            throw new ReleaseProblem('the check of the shop did not start');
        }
    };
}

if (import.meta.main) {
    try {
        const { values } = parseArgs({
            options: {
                branch: { type: 'string' },
                commit: { type: 'string' },
                first: { default: false, type: 'boolean' },
                place: { type: 'string' },
            },
        });
        const place = z.enum(Place).safeParse(values.place);
        if (!place.success || !isCommit(values.commit)) {
            throw new ReleaseProblem(
                'Use: release.ts --place=<live or test> --commit=<whole commit> [--branch=<name>] [--first]',
            );
        }
        const { address, environmentId, key } = readDokploySettings();
        const github = readGitHubSettings();
        await runRelease({
            branch: values.branch ?? null,
            commit: values.commit,
            form: values.first ? ReleaseForm.First : ReleaseForm.Normal,
            outside: {
                checkShop: shopChecker(values.first ? readServer() : null),
                hasImages: (commit) => hasImages(commit, github),
                isReplaced: (commit, branch) =>
                    isReplaced(commit, branch, github),
                say: console.log,
            },
            shop: await RunningShop.open(
                new Dokploy({ address, key }),
                environmentId,
                place.data,
            ),
        });
        console.log(`The shop runs ${values.commit}`);
    } catch (error) {
        tellProblem(error);
    }
}
