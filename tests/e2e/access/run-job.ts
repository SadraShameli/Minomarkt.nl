import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import { inDatabase, type OwnPerson } from './own-staff.ts';

const JOB_TIME = 120_000;
const SHOP_FOLDER = fileURLToPath(new URL('../../../', import.meta.url));

const execute = promisify(execFile);

export async function runJob(
    job: string,
    owner: Pick<OwnPerson, 'email'>,
): Promise<string> {
    await inDatabase((sql) => sql`delete from "job_run" where "job" = ${job}`);
    const { stdout } = await execute(
        process.execPath,
        [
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
        { cwd: SHOP_FOLDER, timeout: JOB_TIME },
    );
    return stdout;
}
