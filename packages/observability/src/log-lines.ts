import { subscribe } from 'node:diagnostics_channel';
import { format, stripVTControlCharacters } from 'node:util';

import { trace } from '@opentelemetry/api';

import { CHOICES } from './choices.ts';
import { cleanText } from './scrub.ts';

const LINE_OF_THE_LOGGER = 'tracing:pino_asJson:end';
const EVERY_MS = 5000;
const LONGEST_SENDING_MS = 5000;
const MOST_WAITING = 500;
const START_OF_A_LINE = 40;
const LEVEL_OF_A_REQUEST = 'http';

const Level = { Error: 'error', Info: 'info', Warning: 'warn' } as const;

type Level = (typeof Level)[keyof typeof Level];

const SEVERITIES = {
    [Level.Error]: 17,
    [Level.Info]: 9,
    [Level.Warning]: 13,
} as const satisfies Readonly<Record<Level, number>>;

const LEVEL_OF_METHOD = {
    error: Level.Error,
    info: Level.Info,
    log: Level.Info,
    warn: Level.Warning,
} as const;

const METHODS = ['error', 'info', 'log', 'warn'] as const;

type LogOutput = Pick<Console, (typeof METHODS)[number]>;

type LogStream = Pick<NodeJS.WriteStream, 'write'>;

interface Line {
    readonly level: Level;
    readonly text: string;
}

function levelIn(text: string): Level {
    const found = /\b(?:error|warn)/i.exec(text.slice(0, START_OF_A_LINE));
    return found?.[0].toLowerCase() === Level.Error
        ? Level.Error
        : found
          ? Level.Warning
          : Level.Info;
}

function parsed(text: string): unknown {
    try {
        return JSON.parse(text);
    } catch {
        return null;
    }
}

function lineIn(text: string): Line | null {
    const line = text.startsWith('{') ? parsed(text) : null;
    if (typeof line !== 'object' || line === null) {
        return { level: levelIn(text), text };
    }
    const level = 'level' in line ? String(line.level) : '';
    const message =
        'msg' in line ? line.msg : 'message' in line ? line.message : '';
    return level === LEVEL_OF_A_REQUEST
        ? null
        : { level: levelIn(level), text: String(message) };
}

function recordOf({ level, text }: Line) {
    const place = trace.getActiveSpan()?.spanContext();
    return {
        body: {
            stringValue: cleanText(
                stripVTControlCharacters(text).trim(),
                CHOICES.addressWords,
            ),
        },
        severityNumber: SEVERITIES[level],
        severityText: level,
        timeUnixNano: `${String(Date.now())}000000`,
        ...(place && { spanId: place.spanId, traceId: place.traceId }),
    };
}

function followLogger(keep: (line: Line | null) => void): void {
    subscribe(LINE_OF_THE_LOGGER, (message) => {
        if (
            typeof message === 'object' &&
            message !== null &&
            'result' in message
        ) {
            keep(lineIn(String(message.result)));
        }
    });
}

function followConsole(
    output: LogOutput,
    keep: (line: Line | null) => void,
): void {
    for (const method of METHODS) {
        const write = output[method].bind(output);
        output[method] = (...parts: unknown[]) => {
            keep({ level: LEVEL_OF_METHOD[method], text: format(...parts) });
            write(...parts);
        };
    }
}

function followStream(
    stream: LogStream,
    keep: (line: Line | null) => void,
): void {
    const write = stream.write.bind(stream) as (...parts: unknown[]) => boolean;
    stream.write = (text: unknown, ...rest: unknown[]) => {
        if (typeof text === 'string') {
            keep(lineIn(text));
        }
        return write(text, ...rest);
    };
}

export function startLogLines(
    program: string,
    output: LogOutput = console,
    streams: readonly LogStream[] = [process.stdout, process.stderr],
): void {
    const { TELEMETRY_URL: server } = process.env;
    if (!server) {
        return;
    }
    const address = new URL('/v1/logs', server);
    const resource = {
        attributes: [{ key: 'service.name', value: { stringValue: program } }],
    };
    let waiting: ReturnType<typeof recordOf>[] = [];
    let leftOut = 0;

    const keep = (line: Line | null): void => {
        if (line === null || line.text.trim() === '') {
            return;
        }
        if (waiting.length < MOST_WAITING) {
            waiting.push(recordOf(line));
        } else {
            leftOut += 1;
        }
    };

    const send = async (): Promise<void> => {
        if (waiting.length === 0) {
            return;
        }
        const text = `${String(leftOut)} lines were left out`;
        const logRecords =
            leftOut > 0
                ? [...waiting, recordOf({ level: Level.Warning, text })]
                : waiting;
        waiting = [];
        leftOut = 0;
        const answer = await fetch(address, {
            body: JSON.stringify({
                resourceLogs: [{ resource, scopeLogs: [{ logRecords }] }],
            }),
            headers: { 'Content-Type': 'application/json' },
            method: 'POST',
            signal: AbortSignal.timeout(LONGEST_SENDING_MS),
        });
        await answer.arrayBuffer();
    };

    followLogger(keep);
    followConsole(output, keep);
    for (const stream of streams) {
        followStream(stream, keep);
    }
    setInterval(() => void send().catch(() => null), EVERY_MS).unref();
}
