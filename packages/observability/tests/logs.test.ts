import { describe, expect, it, vi } from 'vitest';

import { cleanLogs } from '../src/logs.ts';
import { cleanLogLine } from '../src/scrub.ts';

const TOKEN = 'invented-token';

function makeOutput() {
    const written: unknown[][] = [];
    const write = (...parts: unknown[]) => void written.push(parts);
    return {
        output: {
            debug: write,
            error: write,
            info: write,
            log: write,
            warn: write,
        },
        written,
    };
}

describe('a line in the log', () => {
    it.each([
        [
            `Failed to proxy http://medusa:9000/webhooks/brevo?token=${TOKEN} Error`,
            'Failed to proxy http://medusa:9000/webhooks/brevo?* Error',
        ],
        [
            `GET /account/link/open?inloggen=${TOKEN}&a=b 200 in 5ms`,
            'GET /account/link/open?* 200 in 5ms',
        ],
        [
            `{"path":"/afrekenen/betalen/1042/?key=${TOKEN}","status":200}`,
            '{"path":"/afrekenen/betalen/1042/?*","status":200}',
        ],
        [
            `No postgres://medusa:${TOKEN}@database:5432/shop`,
            'No postgres://database:5432/shop',
        ],
    ])('keeps the place and loses the secret: %s', (text, clean) => {
        expect(cleanLogLine(text)).toBe(clean);
        expect(cleanLogLine(clean)).toBe(clean);
    });

    it.each([
        'Order #1042 is ready',
        'Is it done? Yes',
        'GET /menu/ 200',
        'The job messages failed: Error 503',
    ])('stays as it is: %s', (text) => {
        expect(cleanLogLine(text)).toBe(text);
    });
});

describe('the log of a program', () => {
    it('is cleaned in every way of writing, also in an error', () => {
        const { output, written } = makeOutput();
        cleanLogs(output, []);
        const address = `https://shop.example.test/a?key=${TOKEN}`;
        for (const write of Object.values(output)) {
            write('At %s', address, new Error(address));
        }
        expect(written).toHaveLength(5);
        expect(JSON.stringify(written)).not.toContain(TOKEN);
        expect(String(written[0]?.[0])).toContain('At https://');
    });

    it('is cleaned when a library writes straight to the stream', () => {
        const write = vi.fn<(...parts: unknown[]) => boolean>(() => true);
        const stream = { write };
        const ready = vi.fn();
        cleanLogs(makeOutput().output, [stream]);
        stream.write(`GET /a?token=${TOKEN}\n`, ready);
        expect(write).toHaveBeenCalledExactlyOnceWith('GET /a?*\n', ready);
    });

    it('stops a line after 4,000 characters, and no other line', () => {
        const { output, written } = makeOutput();
        cleanLogs(output, []);
        output.info(`GET /${'a'.repeat(5000)}?key=${TOKEN}\nThe next line`);
        const [first, second] = String(written[0]?.[0]).split('\n');
        expect(first).toHaveLength(4000);
        expect(second).toBe('The next line');
    });

    it('is not wrapped twice', () => {
        const { output } = makeOutput();
        cleanLogs(output, []);
        const { error } = output;
        cleanLogs(output, []);
        expect(output.error).toBe(error);
    });
});
