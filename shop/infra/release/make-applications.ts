import { readFile } from 'node:fs/promises';
import { basename, join, resolve } from 'node:path';
import { parseArgs, parseEnv } from 'node:util';

import { z } from 'zod';

import {
    type Application,
    CERTIFICATE_SETTING,
    describeApplications,
    headerRules,
    HostSetting,
    imageOf,
    missingSettings,
    nameOf,
    networkOf,
    Place,
    Program,
    RELEASED_PROGRAMS,
    secondDomainRedirect,
    swarmFields,
} from './applications.ts';
import {
    Dokploy,
    type DokployApplication,
    ReleaseProblem,
} from './dokploy.ts';
import { readDokploySettings, tellProblem } from './settings.ts';

const INFRA = resolve(import.meta.dirname, '..');
const SET_BY_RELEASE: readonly Program[] = [...RELEASED_PROGRAMS, Program.Step];

type Given = Readonly<Record<string, string | undefined>>;

interface Making {
    readonly commit: string;
    readonly dokploy: Dokploy;
    readonly environmentId: string;
    readonly place: Place;
    readonly say?: (text: string) => void;
}

interface Made extends Making {
    readonly application: Application;
    readonly applicationId: string;
    readonly found: DokployApplication;
    readonly given: Given;
}

function read(given: Given, name: string): string {
    const value = given[name];
    if (!value) {
        throw new ReleaseProblem(`The setting ${name} is missing in Dokploy`);
    }
    return value;
}

function hostOf(given: Given, setting: HostSetting): string {
    const address = read(given, setting);
    if (!URL.canParse(address)) {
        throw new ReleaseProblem(`The setting ${setting} is not an address`);
    }
    return new URL(address).hostname;
}

async function makeHeaderRules({ dokploy, place }: Making): Promise<void> {
    const { content, path } = headerRules(place);
    if ((await dokploy.readProxyFile(path)) !== content) {
        await dokploy.change('settings.updateTraefikFile', {
            path,
            traefikConfig: content,
        });
    }
}

async function makeNetwork({ dokploy, place }: Making): Promise<void> {
    const wanted = networkOf(place);
    const known = (await dokploy.readNetworks()).find(
        ({ name }) => name === wanted.name,
    );
    if (known === undefined) {
        await dokploy.change('network.create', wanted);
    } else if (!Bun.deepMatch(wanted, known)) {
        throw new ReleaseProblem(
            `The network ${wanted.name} in Dokploy is of another kind`,
        );
    }
}

async function makeDomains(made: Made): Promise<void> {
    const { application, applicationId, dokploy, found, given } = made;
    const wanted = application.addresses.flatMap(
        ({ host, middlewares = [], paths, port }) =>
        paths.map((path) => ({
            certificateType: 'custom',
            customCertResolver: read(given, CERTIFICATE_SETTING),
            host: hostOf(given, host),
            https: true,
            middlewares,
            path,
            port,
        })),
    );
    const extra = found.domains.filter(
        (domain) =>
            domain.enabled &&
            !wanted.some(
                ({ host, path }) =>
                    host === domain.host && path === (domain.path ?? '/'),
            ),
    );
    if (extra.length > 0) {
        const paths = extra.map(({ path }) => path ?? '/').join(', ');
        throw new ReleaseProblem(
            `${application.program} has an address in Dokploy that is not in the list: ${paths}`,
        );
    }
    for (const domain of wanted) {
        const known = found.domains.find(
            ({ host, path }) =>
                host === domain.host && (path ?? '/') === domain.path,
        );
        if (known === undefined) {
            await dokploy.change('domain.create', {
                ...domain,
                applicationId,
                domainType: 'application',
            });
        } else if (!Bun.deepMatch({ ...domain, enabled: true }, known)) {
            await dokploy.change('domain.update', {
                ...domain,
                domainId: known.domainId,
                enabled: true,
            });
        }
    }
}

async function makeRedirect(made: Made): Promise<void> {
    const { application, applicationId, dokploy, found, given } = made;
    const isNeeded = application.addresses.some(
        ({ host }) => host === HostSetting.Second,
    );
    const wanted = isNeeded
        ? [
              secondDomainRedirect(
                  read(given, HostSetting.Second),
                  read(given, HostSetting.Site),
              ),
          ]
        : [];
    if (
        found.redirects.some(
            (known) => !wanted.some((redirect) => Bun.deepMatch(redirect, known)),
        )
    ) {
        throw new ReleaseProblem(
            `${application.program} has a redirect in Dokploy that is not in the list`,
        );
    }
    if (found.redirects.length > 0) {
        return;
    }
    for (const redirect of wanted) {
        await dokploy.change('redirects.create', {
            ...redirect,
            applicationId,
        });
    }
}

async function makeDisks(made: Made): Promise<void> {
    const { application, applicationId, dokploy, found } = made;
    for (const { folder, name } of application.disks) {
        const known = found.mounts.find(({ mountPath }) => mountPath === folder);
        if (known === undefined) {
            await dokploy.change('mounts.create', {
                mountPath: folder,
                serviceId: applicationId,
                serviceType: 'application',
                type: 'volume',
                volumeName: name,
            });
        } else if (known.type !== 'volume' || known.volumeName !== name) {
            throw new ReleaseProblem(
                `${application.program} has another disk in ${folder}`,
            );
        }
    }
}

async function makeFiles(made: Made): Promise<void> {
    const { application, applicationId, dokploy, found } = made;
    for (const { path, source } of application.files) {
        const content = await readFile(join(INFRA, source), 'utf8');
        const known = found.mounts.find(({ mountPath }) => mountPath === path);
        if (known === undefined) {
            await dokploy.change('mounts.create', {
                content,
                filePath: basename(source),
                mountPath: path,
                serviceId: applicationId,
                serviceType: 'application',
                type: 'file',
            });
        } else if (known.content !== content) {
            await dokploy.change('mounts.update', {
                content,
                mountId: known.mountId,
            });
        }
    }
}

async function makeSchedules(made: Made): Promise<void> {
    const { application, applicationId, dokploy } = made;
    const known = await dokploy.readSchedules(applicationId);
    for (const { command, cron, isOn, name } of application.schedules) {
        const wanted = {
            command,
            cronExpression: cron,
            enabled: isOn,
            name,
        };
        const same = known.find((schedule) => schedule.name === name);
        const fields = {
            ...wanted,
            applicationId,
            scheduleType: 'application',
            shellType: 'bash',
            timezone: 'UTC',
        };
        if (same === undefined) {
            await dokploy.change('schedule.create', fields);
        } else if (!Bun.deepMatch(wanted, same)) {
            await dokploy.change('schedule.update', {
                ...fields,
                scheduleId: same.scheduleId,
            });
        }
    }
}

async function makeOne(
    making: Making,
    application: Application,
    known: ReadonlyMap<string, string>,
    given: Given,
): Promise<void> {
    const { commit, dokploy, environmentId, place } = making;
    const { program } = application;
    const name = nameOf(place, program);
    const applicationId =
        known.get(name) ??
        (await dokploy.create({
            appName: name,
            environmentId,
            name,
            sourceType: 'docker',
        }));
    await dokploy.change('application.update', {
        ...swarmFields(place, application),
        ...(SET_BY_RELEASE.includes(program)
            ? {}
            : { dockerImage: imageOf(program, commit) }),
        applicationId,
        autoDeploy: false,
        sourceType: 'docker',
    });
    const made: Made = {
        ...making,
        application,
        applicationId,
        found: await dokploy.readApplication(applicationId),
        given,
    };
    await makeDisks(made);
    await makeFiles(made);
    await makeDomains(made);
    await makeRedirect(made);
    await makeSchedules(made);
}

export async function makeApplications(making: Making): Promise<void> {
    const { dokploy, environmentId, place, say = console.log } = making;
    const environment = await dokploy.readEnvironment(environmentId);
    const given: Given = parseEnv(environment.env);
    const applications = describeApplications(place);
    const missing = missingSettings(applications, given);
    if (missing.length > 0) {
        throw new ReleaseProblem(
            `Fill in these settings of the environment in Dokploy first: ${missing.join(', ')}`,
        );
    }
    const known = new Map(
        environment.applications.map(({ applicationId, name }) => [
            name,
            applicationId,
        ]),
    );
    await makeNetwork(making);
    await makeHeaderRules(making);
    for (const application of applications) {
        await makeOne(making, application, known, given);
        say(`${application.program} is described`);
    }
}

if (import.meta.main) {
    try {
        const { values } = parseArgs({
            options: {
                commit: { type: 'string' },
                place: { type: 'string' },
            },
        });
        const wanted = z
            .object({
                commit: z.string().regex(/^[0-9a-f]{40}$/),
                place: z.enum(Place),
            })
            .safeParse(values);
        if (!wanted.success) {
            throw new ReleaseProblem(
                'Use: make-applications.ts --place=<live or test> --commit=<whole commit>',
            );
        }
        const { address, environmentId, key } = readDokploySettings();
        await makeApplications({
            ...wanted.data,
            dokploy: new Dokploy({ address, key }),
            environmentId,
        });
    } catch (error) {
        tellProblem(error);
    }
}
