import { runCli as start } from '~/cli/base/run-cli';
import { main } from '~/cli/index';

const SUCCESS = 0;

export interface CliResult {
    readonly exitCode: number | string;
    readonly output: string;
}

export async function runCli(...rawArgs: string[]): Promise<CliResult> {
    const writeError = process.stderr.write.bind(process.stderr);
    const writeOut = process.stdout.write.bind(process.stdout);
    const written: string[] = [];
    const keep = (text: string | Uint8Array): boolean => {
        written.push(String(text));
        return true;
    };
    process.stderr.write = keep;
    process.stdout.write = keep;
    process.exitCode = SUCCESS;
    try {
        await start(main, 'cli', rawArgs);
        return { exitCode: process.exitCode, output: written.join('') };
    } finally {
        process.stderr.write = writeError;
        process.stdout.write = writeOut;
        process.exitCode = SUCCESS;
    }
}

export async function runForRows(...rawArgs: string[]): Promise<unknown> {
    const { output } = await runCli(...rawArgs, '--format', 'json');
    return JSON.parse(output);
}
