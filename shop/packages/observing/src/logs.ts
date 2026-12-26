import { format } from 'node:util';

import { cleanLogLine } from './clean.ts';

const METHODS = ['debug', 'error', 'info', 'log', 'warn'] as const;

type LogOutput = Pick<Console, (typeof METHODS)[number]>;

type LogStream = Pick<NodeJS.WriteStream, 'write'>;

const cleaned = new WeakSet<object>();

function cleanConsole(output: LogOutput): void {
    for (const method of METHODS) {
        const write = output[method].bind(output);
        output[method] = (...parts: unknown[]) =>
            write(cleanLogLine(format(...parts)));
    }
}

function cleanStream(stream: LogStream): void {
    const write = stream.write.bind(stream) as (
        ...parts: unknown[]
    ) => boolean;
    stream.write = (text: unknown, ...rest: unknown[]) =>
        write(typeof text === 'string' ? cleanLogLine(text) : text, ...rest);
}

function once<Part extends object>(
    part: Part,
    clean: (part: Part) => void,
): void {
    if (!cleaned.has(part)) {
        cleaned.add(part);
        clean(part);
    }
}

export function cleanLogs(
    output: LogOutput = console,
    streams: readonly LogStream[] = [process.stdout, process.stderr],
): void {
    once(output, cleanConsole);
    for (const stream of streams) {
        once(stream, cleanStream);
    }
}
