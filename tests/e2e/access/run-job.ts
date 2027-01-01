import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

import { MEDUSA_BUILD } from '../fixtures/settings.ts';
import { inDatabase, type OwnPerson } from './own-staff.ts';

const JOB_TIME = 120_000;
const STARTED_BY_THE_CLOCK = 'al gelukt of is nu bezig';

const execute = promisify(execFile);

async function startJob(
    job: string,
    owner: Pick<OwnPerson, 'email'>,
): Promise<string> {
    await inDatabase((sql) => sql`delete from "job_run" where "job" = ${job}`);
    const { stdout } = await execute(
        process.execPath,
        [
            '--bun',
            'run',
            'cli',
            'jobs',
            'run',
            '--name',
            job,
            '--person',
            owner.email,
            '--confirm',
        ],
        {
            cwd: MEDUSA_BUILD,
            env: { ...process.env, NODE_ENV: 'production' },
            timeout: JOB_TIME,
        },
    );
    return stdout;
}

export async function runJob(
    job: string,
    owner: Pick<OwnPerson, 'email'>,
): Promise<string> {
    try {
        return await startJob(job, owner);
    } catch (error) {
        if (String(error).includes(STARTED_BY_THE_CLOCK)) {
            return startJob(job, owner);
        }
        throw error;
    }
}
