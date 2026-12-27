import { ShopMode } from '@minomarkt/shared/mode';
import { beforeEach, describe, expect, it } from 'vitest';

import { WORKER_STATE } from '@minomarkt/medusa/src/jobs/worker-state';
import {
    describeApplications,
    imageOf,
    Place,
    Program,
    RELEASED_PROGRAMS,
    wantedSettings,
} from '@minomarkt/infra/release/applications';
import { goBackByHand } from '@minomarkt/infra/release/go-back';
import { makeApplications } from '@minomarkt/infra/release/make-applications';
import {
    type Outside,
    ReleaseForm,
    runRelease,
} from '@minomarkt/infra/release/release';
import { RunningShop } from '@minomarkt/infra/release/running-shop';
import {
    findFault,
    readPagePaths,
    WORKER_STATE_KEY,
} from '@minomarkt/infra/release/step';
import { PretendDokploy } from './pretend-dokploy.ts';

const OLDER = 'a'.repeat(40);
const OLD = 'b'.repeat(40);
const NEW = 'c'.repeat(40);

type Changeable = ReturnType<PretendDokploy['find']>;

let dokploy: PretendDokploy;
let outside: Outside;
let said: string[];

function setMode(mode: ShopMode): void {
    dokploy.environment = dokploy.environment.replace(
        /^SHOP_MODE=.*$/m,
        `SHOP_MODE=${mode}`,
    );
}

function runs(program: Program): string | null {
    return (
        dokploy.running
            .get(dokploy.find(program).appName)
            ?.split(':')
            .at(-1) ?? null
    );
}

function runningCommits(): readonly (string | null)[] {
    return [...new Set(RELEASED_PROGRAMS.map(runs))];
}

function note(): unknown {
    return JSON.parse(dokploy.find('step').description ?? '{}');
}

function writeNote(good: object): void {
    dokploy.find('step').description = JSON.stringify(good);
}

function open(): Promise<RunningShop> {
    return RunningShop.open(dokploy.client, 'invented', Place.Live);
}

async function release(
    form: ReleaseForm = ReleaseForm.Normal,
    branch: string | null = null,
): Promise<void> {
    await runRelease({
        branch,
        commit: NEW,
        form,
        outside,
        shop: await open(),
    });
}

function letProgramsRun(commit: string): void {
    for (const program of RELEASED_PROGRAMS) {
        const application = dokploy.find(program);
        application.dockerImage = imageOf(program, commit);
        dokploy.running.set(application.appName, application.dockerImage);
    }
}

beforeEach(async () => {
    dokploy = new PretendDokploy();
    dokploy.environment = wantedSettings(describeApplications(Place.Live))
        .map((name) =>
            name.endsWith('_ADDRESS')
                ? `${name}=https://${name.toLowerCase().replace('_', '-')}.example.test`
                : `${name}=invented`,
        )
        .join('\n');
    setMode(ShopMode.Live);
    await makeApplications({
        commit: OLD,
        dokploy: dokploy.client,
        environmentId: 'invented',
        place: Place.Live,
        say: () => undefined,
    });
    for (const { appName } of dokploy.databases) {
        dokploy.running.set(appName, 'invented');
    }
    dokploy.calls.length = 0;
    said = [];
    outside = {
        hasImages: () => Promise.resolve(true),
        isReplaced: () => Promise.resolve(false),
        say: (text) => said.push(text),
    };
});

describe('a normal release', () => {
    beforeEach(() => {
        letProgramsRun(OLD);
        writeNote({ live: { before: OLDER, now: OLD } });
    });

    it('brings every program to the new commit and remembers the old one', async () => {
        await release();
        expect(runningCommits()).toEqual([NEW]);
        expect(runs(Program.Step)).toBeNull();
        expect(note()).toEqual({ live: { before: OLD, now: NEW } });
    });

    it('saves before the tables change, and starts the programs in order', async () => {
        const done: string[] = [];
        dokploy.makesCopy = (name) => {
            done.push(name);
            return true;
        };
        dokploy.runsCommand = (_, command) => {
            done.push(command);
            return true;
        };
        dokploy.startsImage = (program) => {
            done.push(program);
            return true;
        };
        await release();
        expect(done).toEqual([
            'medusa-hourly',
            'payload-hourly',
            'step',
            'change-tables',
            ...RELEASED_PROGRAMS.flatMap((program) => [
                program,
                `ask ${program}`,
            ]),
            ...RELEASED_PROGRAMS.map((program) => `ask ${program}`),
            'look-at-shop',
            'open-pages',
        ]);
    });

    it('names a page that fails and goes on', async () => {
        dokploy.log += 'docker exec invented\nPage failed: /product/invented/\n';
        await release();
        expect(said).toContain('This page failed: /product/invented/');
        expect(runningCommits()).toEqual([NEW]);
    });

    describe('step 1', () => {
        it.each([
            [
                'the image is missing',
                () => {
                    outside = {
                        ...outside,
                        hasImages: () => Promise.resolve(false),
                    };
                },
            ],
            [
                'a newer commit is there',
                () => {
                    outside = {
                        ...outside,
                        isReplaced: () => Promise.resolve(true),
                    };
                },
            ],
            [
                'another release runs',
                () => {
                    dokploy.interrupt = (path) =>
                        path === 'deployment.all'
                            ? Response.json([
                                  {
                                      deploymentId: 'other',
                                      status: 'running',
                                      title: 'other',
                                  },
                              ])
                            : null;
                },
            ],
            [
                'no way back is written down',
                () => {
                    writeNote({ test: { before: null, now: OLD } });
                },
            ],
        ])('changes nothing when %s', async (_, prepare) => {
            prepare();
            await expect(
                release(ReleaseForm.Normal, 'release'),
            ).rejects.toThrow('Step 1');
            expect(runningCommits()).toEqual([OLD]);
            expect(dokploy.called('application.update')).toEqual([]);
            expect(dokploy.called('schedule.runManually')).toEqual([]);
        });

        it('does not ask for the newest commit after a tag', async () => {
            outside = {
                ...outside,
                isReplaced: () => Promise.resolve(true),
            };
            await release();
            expect(runningCommits()).toEqual([NEW]);
        });
    });

    describe('the comparison with applications.ts', () => {
        it.each<[string, string, (application: Changeable) => void]>([
            ['a setting', 'web (env)', (web) => {
                web.env = 'OLD=1';
            }],
            ['a memory limit', 'web (memoryLimit)', (web) => {
                web.memoryLimit = '1';
            }],
            ['an address', 'web (domains)', ({ domains }) => {
                domains.pop();
            }],
        ])('stops at another %s and names it', async (_, name, change) => {
            change(dokploy.find('web'));
            await expect(release()).rejects.toThrow(name);
            expect(runningCommits()).toEqual([OLD]);
            expect(dokploy.called('schedule.runManually')).toEqual([]);
        });

        it('stops when a command has another time', async () => {
            const [first] = dokploy.schedules;
            Object.assign(first ?? {}, { cronExpression: '0 5 * * *' });
            await expect(release()).rejects.toThrow('step (schedules)');
        });

        it('does not mind numbers that Dokploy gives back as text', async () => {
            const web = dokploy.find('web');
            web.stopGracePeriodSwarm = String(web.stopGracePeriodSwarm);
            await release();
            expect(runningCommits()).toEqual([NEW]);
        });

        it('tells no value of a setting', async () => {
            dokploy.find('web').env = 'SITE_KEY=very-private';
            const problem = await release().catch(String);
            expect(problem).not.toContain('very-private');
        });
    });

    it('stops in step 2 when the data is not saved', async () => {
        dokploy.makesCopy = (name) => name !== 'payload-hourly';
        await expect(release()).rejects.toThrow('Step 2');
        expect(runningCommits()).toEqual([OLD]);
        expect(dokploy.called('application.deploy')).toEqual([]);
    });

    it('stops in step 2 when Dokploy makes no copy of a database', async () => {
        for (const { backups } of dokploy.databases) {
            backups.splice(0, 1);
        }
        await expect(release()).rejects.toThrow('no hourly copy of medusa');
        expect(dokploy.called('application.deploy')).toEqual([]);
    });

    it('stops in step 2 when a newer commit came during the saving', async () => {
        const answers = [false, true];
        outside = {
            ...outside,
            isReplaced: () => Promise.resolve(answers.shift() ?? true),
        };
        await expect(release(ReleaseForm.Normal, 'release')).rejects.toThrow(
            'newer commit',
        );
        expect(runningCommits()).toEqual([OLD]);
        expect(dokploy.called('application.deploy')).toEqual([]);
    });

    it('leaves the old version running when step 3 fails', async () => {
        dokploy.runsCommand = (_, command) => command !== 'change-tables';
        await expect(release()).rejects.toThrow('Step 3');
        expect(runningCommits()).toEqual([OLD]);
        expect(runs(Program.Step)).toBeNull();
        expect(dokploy.called('application.deploy')).toHaveLength(1);
    });

    it.each(RELEASED_PROGRAMS)(
        'takes all four back when %s does not start in step 4',
        async (program) => {
            dokploy.startsImage = (started, image) =>
                started !== program || !image.endsWith(NEW);
            await expect(release()).rejects.toThrow('Step 4');
            expect(runningCommits()).toEqual([OLD]);
            expect(runs(Program.Step)).toBeNull();
            expect(note()).toEqual({ live: { before: OLDER, now: OLD } });
            expect(
                RELEASED_PROGRAMS.map((name) =>
                    dokploy.find(name).dockerImage?.endsWith(OLD),
                ),
            ).toEqual([true, true, true, true]);
        },
    );

    it('takes all four back when one went back by itself before step 5', async () => {
        let asked = 0;
        dokploy.runsCommand = (_, command) =>
            command !== 'ask render' || ++asked !== 2;
        await expect(release()).rejects.toThrow('Step 5');
        expect(runningCommits()).toEqual([OLD]);
    });

    it('takes all four back when the shop does not work in step 6', async () => {
        dokploy.runsCommand = (_, command) => command !== 'look-at-shop';
        await expect(release()).rejects.toThrow('Step 6');
        expect(runningCommits()).toEqual([OLD]);
    });

    it('takes all four back when step 7 cannot write', async () => {
        dokploy.interrupt = (path, fields) =>
            path === 'application.update' && 'description' in fields
                ? new Response(null, { status: 502 })
                : null;
        await expect(release()).rejects.toThrow('Step 7');
        expect(runningCommits()).toEqual([OLD]);
        expect(note()).toEqual({ live: { before: OLDER, now: OLD } });
    });

    it('accepts a note that arrived without an answer', async () => {
        dokploy.afterwards = (path) =>
            path === 'application.update' &&
            'description' in (dokploy.calls.at(-1)?.fields ?? {})
                ? new Response(null, { status: 502 })
                : null;
        await release();
        expect(note()).toEqual({ live: { before: OLD, now: NEW } });
    });

    it('says loudly that going back is not finished, and tries all', async () => {
        dokploy.startsImage = (program, image) =>
            !(program === 'medusa') || image.endsWith(OLDER);
        await expect(release()).rejects.toThrow('look at once');
        expect(runs(Program.Web)).toBe(OLD);
    });

    it('tells no address and no answer of Dokploy', async () => {
        dokploy.interrupt = (path) =>
            path === 'schedule.runManually'
                ? new Response('private words', { status: 400 })
                : null;
        const problem = await release().then(
            () => '',
            (error: unknown) => String(error),
        );
        const all = [...said, problem].join('\n');
        expect(all).not.toMatch(/example\.test|private words|https?:/);
    });
});

describe('the publishable key of Medusa', () => {
    const lines = () => dokploy.environment.split('\n');

    it('is written down before the programs start, on an empty server too', async () => {
        const others = lines().filter(
            (line) => !line.startsWith('MEDUSA_PUBLISHABLE_KEY='),
        );
        dokploy.environment = others.join('\n');
        const known: boolean[] = [];
        dokploy.startsImage = (program) => {
            if (program !== Program.Step) {
                known.push(lines().includes('MEDUSA_PUBLISHABLE_KEY=pk_invented'));
            }
            return true;
        };
        await release(ReleaseForm.First);
        expect(known).toEqual([true, true, true, true]);
        expect(lines()).toEqual([
            ...others,
            'MEDUSA_PUBLISHABLE_KEY=pk_invented',
        ]);
    });

    it('takes the place of the key of another database', async () => {
        dokploy.environment = dokploy.environment.replace(
            /^MEDUSA_PUBLISHABLE_KEY=.*$/m,
            'MEDUSA_PUBLISHABLE_KEY=pk_other',
        );
        await release(ReleaseForm.First);
        expect(
            lines().filter((line) => line.startsWith('MEDUSA_PUBLISHABLE_KEY=')),
        ).toEqual(['MEDUSA_PUBLISHABLE_KEY=pk_invented']);
    });

    it('changes no settings when it is right already', async () => {
        setMode(ShopMode.Test);
        await release(ReleaseForm.First);
        dokploy.calls.length = 0;
        await release(ReleaseForm.First);
        expect(dokploy.called('environment.update')).toEqual([]);
    });

    it('stops the release when the step names none, and tells no key', async () => {
        dokploy.log = '';
        await expect(release(ReleaseForm.First)).rejects.toThrow('Step 3');
        expect(runningCommits()).toEqual([null]);
        expect(said.join('\n')).not.toContain('pk_');
    });
});

describe('the first release', () => {
    it('starts the shop without a copy, because it was never live', async () => {
        dokploy.makesCopy = () => false;
        await release(ReleaseForm.First);
        expect(dokploy.called('backup.manualBackupPostgres')).toEqual([]);
        expect(runningCommits()).toEqual([NEW]);
        expect(note()).toEqual({ live: { before: null, now: NEW } });
    });

    it('is refused after a good commit in the mode live, also in test', async () => {
        letProgramsRun(OLD);
        writeNote({ live: { before: null, now: OLD } });
        for (const mode of [ShopMode.Live, ShopMode.Test]) {
            setMode(mode);
            await expect(release(ReleaseForm.First)).rejects.toThrow('refused');
        }
        expect(runningCommits()).toEqual([OLD]);
        expect(dokploy.called('application.stop')).toEqual([]);
    });

    it('stays possible after any number of runs in test', async () => {
        setMode(ShopMode.Test);
        await release(ReleaseForm.First);
        await release(ReleaseForm.First);
        await release();
        setMode(ShopMode.Live);
        await release(ReleaseForm.First);
        expect(note()).toEqual({
            live: { before: null, now: NEW },
            test: { before: null, now: NEW },
        });
    });

    it.each([
        ['Step 3', 'change-tables'],
        ['Step 4', 'ask medusa'],
    ])('leaves no program running after a failure in %s', async (step, name) => {
        dokploy.runsCommand = (_, command) => command !== name;
        await expect(release(ReleaseForm.First)).rejects.toThrow(step);
        expect(runningCommits()).toEqual([null]);
        expect(runs(Program.Step)).toBeNull();
        expect(note()).toEqual({});
    });

    it('leaves no program running when the shop does not work', async () => {
        dokploy.runsCommand = (_, command) => command !== 'look-at-shop';
        await expect(release(ReleaseForm.First)).rejects.toThrow('Step 6');
        expect(runningCommits()).toEqual([null]);
    });

    it('says it when a program does not stop, and stops the others', async () => {
        dokploy.runsCommand = (_, command) => command !== 'ask web';
        dokploy.stops = (program) => program !== 'worker';
        await expect(release(ReleaseForm.First)).rejects.toThrow(
            'Not everything stopped',
        );
        expect(runs(Program.Web)).toBeNull();
        expect(runs(Program.Medusa)).toBeNull();
    });
});

describe('the way back by hand', () => {
    beforeEach(() => letProgramsRun(NEW));

    it('goes to the good commit before this one', async () => {
        writeNote({ live: { before: OLD, now: NEW } });
        await goBackByHand({
            hasImages: () => Promise.resolve(true),
            shop: await open(),
        });
        expect(runningCommits()).toEqual([OLD]);
        expect(note()).toEqual({ live: { before: null, now: OLD } });
    });

    it('goes to the good commit itself after a release that was cut off', async () => {
        writeNote({ live: { before: OLDER, now: OLD } });
        dokploy.find('web').dockerImage = imageOf(Program.Web, OLD);
        await goBackByHand({
            hasImages: () => Promise.resolve(true),
            shop: await open(),
        });
        expect(runningCommits()).toEqual([OLD]);
        expect(note()).toEqual({ live: { before: OLDER, now: OLD } });
    });

    it('refuses without an earlier commit', async () => {
        writeNote({ live: { before: null, now: NEW } });
        await expect(
            goBackByHand({
                hasImages: () => Promise.resolve(true),
                shop: await open(),
            }),
        ).rejects.toThrow('No earlier good commit');
        expect(runningCommits()).toEqual([NEW]);
    });
});

describe('the questions of step', () => {
    const good = {
        commit: NEW,
        database: true,
        mode: ShopMode.Live,
        redis: true,
    };

    it('accepts the wanted commit and mode', () => {
        expect(findFault(good, NEW, ShopMode.Live)).toBeNull();
        expect(
            findFault({ commit: NEW, mode: ShopMode.Live }, NEW, ShopMode.Live),
        ).toBeNull();
    });

    it.each([
        [{ ...good, commit: OLD }, 'another commit'],
        [{ ...good, mode: ShopMode.Test }, 'mode test'],
        [{ ...good, database: false }, 'database'],
        [{ ...good, redis: false }, 'Redis'],
    ])('finds the fault in %j', (state, fault) => {
        expect(findFault(state, NEW, ShopMode.Live)).toContain(fault);
    });

    it('reads the note under the key of the job worker-state', () => {
        expect(WORKER_STATE_KEY).toBe(WORKER_STATE);
    });

    it('opens every dish, package and category once', () => {
        const pages = [
            '/',
            '/contact/',
            '/pakketten/',
            '/pakketten/duo/',
            '/product/soep/',
            '/product/soep/',
            '/product-category/soepen/',
        ];
        const sitemap = pages
            .map(
                (path) =>
                    `<url><loc>https://shop.example.test${path}</loc></url>`,
            )
            .join('\n');
        expect(readPagePaths(sitemap)).toEqual([
            '/pakketten/duo/',
            '/product/soep/',
            '/product-category/soepen/',
        ]);
    });
});
