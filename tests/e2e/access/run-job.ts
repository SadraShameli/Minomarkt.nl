import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

import { MEDUSA_BUILD } from '../fixtures/settings.ts';
import { inDatabase, type OwnPerson } from './own-staff.ts';

const JOB_TIME = 120_000;

const execute = promisify(execFile);

export async function runJob(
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
