import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

const execute = promisify(execFile);

const LARGEST_OUTPUT = 64 * 1024 * 1024;

export type Settings = Readonly<Record<string, string>>;

export async function runCommand(
    command: string,
    parameters: readonly string[],
    folder: string,
    settings: Settings,
): Promise<string> {
    const { stdout } = await execute(command, [...parameters], {
        cwd: folder,
        env: { ...process.env, ...settings },
        maxBuffer: LARGEST_OUTPUT,
    });
    return stdout.trim();
}
