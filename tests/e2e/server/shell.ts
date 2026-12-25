import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execute = promisify(execFile);
const MOST_OUTPUT = 32 * 1024 * 1024;

export async function shell(
    program: string,
    parameters: readonly string[],
    environment: Readonly<Record<string, string>> = {},
): Promise<string> {
    const { stdout } = await execute(program, [...parameters], {
        env: { ...process.env, ...environment },
        maxBuffer: MOST_OUTPUT,
    });

    return stdout;
}
