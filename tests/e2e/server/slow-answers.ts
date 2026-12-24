import { appendFileSync, readFileSync } from 'node:fs';

import { FILES, SITE } from './run.ts';

const SLOW = 5000;

export class SlowAnswers {
    public static note(url: string, milliseconds: number): void {
        if (milliseconds >= SLOW && url.startsWith(SITE.origin)) {
            appendFileSync(FILES.slow, `${Math.round(milliseconds)}\n`);
        }
    }

    public static summary(): string {
        const times = readFileSync(FILES.slow, 'utf8')
            .split('\n')
            .filter((line) => line !== '')
            .map(Number);
        const slowest = Math.round(Math.max(0, ...times) / 1000);

        return times.length === 0
            ? 'The shop answered everything within 5 seconds.'
            : `The shop took over 5 seconds for ${times.length} answers, the slowest ${slowest} seconds.`;
    }
}
