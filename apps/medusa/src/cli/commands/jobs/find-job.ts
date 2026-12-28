import { type Job, loadJobs } from '~/lib/jobs/run-job';

export async function findJob(name: string): Promise<Job> {
    const jobs = await loadJobs();
    const job = jobs.find(({ config }) => config.name === name);
    if (!job) {
        const names = jobs.map(({ config }) => config.name);
        throw new Error(
            `De taak "${name}" bestaat niet. Kies uit: ${names.join(', ')}.`,
        );
    }
    return job;
}
