import { Dokploy } from '@minomarkt/infra/release/dokploy';

type Fields = Record<string, unknown>;

interface PretendApplication extends Fields {
    readonly applicationId: string;
    readonly appName: string;
    readonly name: string;
    description: string | null;
    dockerImage: string | null;
    domains: Fields[];
    mounts: Fields[];
    redirects: Fields[];
}

interface PretendDatabase extends Fields {
    readonly appName: string;
    readonly backups: Fields[];
    readonly name: string;
    readonly postgresId: string;
}

interface PretendSchedule extends Fields {
    readonly applicationId: string;
    readonly name: string;
    readonly scheduleId: string;
}

interface PretendRun {
    readonly deploymentId: string;
    readonly status: string;
    readonly target: string;
    readonly title: string;
}

export interface PretendCall {
    readonly fields: Fields;
    readonly path: string;
}

const EMPTY = new Response(null, { status: 200 });

export class PretendDokploy {
    readonly applications: PretendApplication[] = [];
    readonly calls: PretendCall[] = [];
    readonly networks: Fields[] = [];
    readonly databases: PretendDatabase[] = [];
    readonly photoCopies: Fields[] = [];
    destinations: Fields[] = [{ destinationId: 'copies' }];
    makesCopy: (name: string) => boolean = () => true;
    readonly proxyFiles = new Map<string, string>();
    readonly running = new Map<string, string>();
    readonly schedules: PretendSchedule[] = [];
    environment = '';
    log = 'Publishable key: pk_invented\n';
    runsCommand: (program: string, command: string) => boolean = () => true;
    startsImage: (program: string, image: string) => boolean = () => true;
    stops: (program: string) => boolean = () => true;
    interrupt: (path: string, fields: Fields) => Response | null = () => null;
    afterwards: (path: string) => Response | null = () => null;
    readonly #runs: PretendRun[] = [];
    #number = 0;

    readonly client = new Dokploy({
        address: 'https://panel.example.test/',
        key: 'invented',
        send: (address, request) => this.#send(address, request),
        wait: () => Promise.resolve(),
    });

    called(path: string): readonly Fields[] {
        return this.calls
            .filter((call) => call.path === path)
            .map(({ fields }) => fields);
    }

    find(program: string): PretendApplication {
        const found = this.applications.find(({ name }) =>
            name.endsWith(`-${program}`),
        );
        if (found === undefined) {
            throw new Error(`No pretend application ${program}`);
        }
        return found;
    }

    #send(address: string, request: RequestInit): Promise<Response> {
        const url = new URL(address);
        const path = url.pathname.replace('/api/', '');
        const fields: Fields =
            request.method === 'POST'
                ? JSON.parse(String(request.body))
                : Object.fromEntries(url.searchParams);
        this.calls.push({ fields, path });
        const interrupted = this.interrupt(path, fields);
        if (interrupted !== null) {
            return Promise.resolve(interrupted);
        }
        const answer = this.#answer(path, fields);
        return Promise.resolve(
            this.afterwards(path) ??
                (answer === undefined
                    ? EMPTY.clone()
                    : Response.json(answer)),
        );
    }

    #answer(path: string, fields: Fields): unknown {
        switch (path) {
            case 'environment.one':
                return {
                    applications: this.applications,
                    env: this.environment,
                    postgres: this.databases,
                };
            case 'environment.update':
                this.environment = String(fields.env);
                return true;
            case 'application.one':
                return this.#byId(fields.applicationId);
            case 'application.create':
                return this.#create(fields);
            case 'application.update':
                Object.assign(this.#byId(fields.applicationId), fields);
                return true;
            case 'application.deploy':
                return this.#deploy(fields);
            case 'application.stop':
                return this.#stop(this.#byId(fields.applicationId));
            case 'deployment.all':
                return this.#runsOf(fields.applicationId);
            case 'deployment.allByType':
                return this.#runsOf(fields.id);
            case 'deployment.readLogs':
                return this.log;
            case 'docker.getServiceContainersByAppName':
                return this.running.has(String(fields.appName))
                    ? [{ currentState: 'Running 1 second ago', state: 'running' }]
                    : [];
            case 'domain.create':
                this.#byId(fields.applicationId).domains.push({
                    ...fields,
                    domainId: this.#next(),
                    enabled: true,
                });
                return undefined;
            case 'domain.update':
                Object.assign(
                    this.applications
                        .flatMap(({ domains }) => domains)
                        .find(({ domainId }) => domainId === fields.domainId) ??
                        {},
                    fields,
                );
                return undefined;
            case 'mounts.create':
                this.#byId(fields.serviceId).mounts.push({
                    content: null,
                    volumeName: null,
                    ...fields,
                    mountId: this.#next(),
                });
                return undefined;
            case 'network.all':
                return this.networks;
            case 'network.create':
                this.networks.push(fields);
                return fields;
            case 'destination.all':
                return this.destinations;
            case 'postgres.create':
                return this.#createDatabase(fields);
            case 'postgres.one':
                return this.#databaseById(fields.postgresId);
            case 'postgres.update':
                Object.assign(this.#databaseById(fields.postgresId), fields);
                return true;
            case 'backup.create':
                this.#databaseById(fields.postgresId).backups.push({
                    ...fields,
                    backupId: this.#next(),
                });
                return true;
            case 'backup.manualBackupPostgres':
                return this.#makeCopy(fields.backupId);
            case 'volumeBackups.list':
                return this.photoCopies.filter(
                    ({ applicationId }) => applicationId === fields.id,
                );
            case 'volumeBackups.create':
                this.photoCopies.push(fields);
                return true;
            case 'redirects.create':
                this.#byId(fields.applicationId).redirects.push(fields);
                return undefined;
            case 'schedule.create':
                this.schedules.push({
                    ...fields,
                    applicationId: String(fields.applicationId),
                    name: String(fields.name),
                    scheduleId: this.#next(),
                });
                return undefined;
            case 'schedule.list':
                return this.schedules.filter(
                    ({ applicationId }) => applicationId === fields.id,
                );
            case 'schedule.runManually':
                return this.#runSchedule(fields);
            case 'settings.readTraefikFile':
                return this.proxyFiles.get(String(fields.path)) ?? null;
            case 'settings.updateTraefikFile':
                this.proxyFiles.set(
                    String(fields.path),
                    String(fields.traefikConfig),
                );
                return true;
            default:
                throw new Error(`The pretend Dokploy does not know ${path}`);
        }
    }

    #next(): string {
        this.#number += 1;
        return `id-${this.#number}`;
    }

    #byId(id: unknown): PretendApplication {
        const found = this.applications.find(
            ({ applicationId }) => applicationId === id,
        );
        if (found === undefined) {
            throw new Error('No pretend application with this id');
        }
        return found;
    }

    #databaseById(id: unknown): PretendDatabase {
        const found = this.databases.find(
            ({ postgresId }) => postgresId === id,
        );
        if (found === undefined) {
            throw new Error('No pretend database with this id');
        }
        return found;
    }

    #createDatabase(fields: Fields): PretendDatabase {
        const database: PretendDatabase = {
            ...fields,
            appName: `${String(fields.appName)}-x1y2z3`,
            backups: [],
            name: String(fields.name),
            postgresId: this.#next(),
        };
        this.databases.push(database);
        return database;
    }

    #makeCopy(backupId: unknown): boolean {
        const copy = this.databases
            .flatMap(({ backups }) => backups)
            .find((known) => known.backupId === backupId);
        this.#runs.push({
            deploymentId: this.#next(),
            status: this.makesCopy(String(copy?.customName)) ? 'done' : 'error',
            target: String(backupId),
            title: 'PostgreSQL Backup',
        });
        return true;
    }

    #runsOf(target: unknown): readonly PretendRun[] {
        return this.#runs.filter((run) => run.target === target);
    }

    #create(fields: Fields): PretendApplication {
        const application: PretendApplication = {
            ...fields,
            applicationId: this.#next(),
            appName: `${String(fields.appName)}-x1y2z3`,
            description: null,
            dockerImage: null,
            domains: [],
            mounts: [],
            name: String(fields.name),
            redirects: [],
        };
        this.applications.push(application);
        return application;
    }

    #deploy(fields: Fields): undefined {
        const { appName, applicationId, dockerImage, name } = this.#byId(
            fields.applicationId,
        );
        const image = String(dockerImage);
        const isGood = this.startsImage(name.split('-').at(-1) ?? '', image);
        if (isGood) {
            this.running.set(appName, image);
        }
        this.#runs.push({
            deploymentId: this.#next(),
            status: isGood ? 'done' : 'error',
            target: applicationId,
            title: String(fields.title),
        });
    }

    #stop({ appName, name }: PretendApplication): boolean {
        if (this.stops(name.split('-').at(-1) ?? '')) {
            this.running.delete(appName);
        }
        return true;
    }

    #runSchedule({ scheduleId }: Fields): Fields {
        const schedule = this.schedules.find(
            (known) => known.scheduleId === scheduleId,
        );
        if (schedule === undefined) {
            throw new Error('No pretend schedule with this id');
        }
        const { appName, name } = this.#byId(schedule.applicationId);
        const isGood =
            this.running.has(appName) &&
            this.runsCommand(name.split('-').at(-1) ?? '', schedule.name);
        const run: PretendRun = {
            deploymentId: this.#next(),
            status: isGood ? 'done' : 'error',
            target: schedule.scheduleId,
            title: 'Schedule',
        };
        this.#runs.push(run);
        return { deploymentId: run.deploymentId, status: run.status };
    }
}
