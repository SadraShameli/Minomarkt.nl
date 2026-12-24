import { appendFileSync, mkdirSync, readFileSync } from 'node:fs';
import { z } from 'zod';

import { FILES, SITE } from './run.ts';

const Note = {
    FrozenBrowser: 'frozen',
    SlowAnswer: 'slow',
} as const;

const SLOW = 5000;
const noteSchema = z.object({ kind: z.enum(Note), milliseconds: z.number() });

type RunNote = z.infer<typeof noteSchema>;

function write(note: RunNote): void {
    mkdirSync(FILES.records, { recursive: true });
    appendFileSync(FILES.notes, `${JSON.stringify(note)}\n`);
}

export class RunNotes {
    public static answered(url: string, milliseconds: number): void {
        if (milliseconds >= SLOW && url.startsWith(SITE.origin)) {
            write({ kind: Note.SlowAnswer, milliseconds });
        }
    }

    public static browserFroze(milliseconds: number): void {
        write({ kind: Note.FrozenBrowser, milliseconds });
    }

    public static summary(): string {
        const notes = readFileSync(FILES.notes, 'utf8')
            .split('\n')
            .filter((line) => line !== '')
            .map((line) => noteSchema.parse(JSON.parse(line) as unknown));
        const slow = notes.filter(({ kind }) => kind === Note.SlowAnswer);
        const slowest = Math.max(
            0,
            ...slow.map(({ milliseconds }) => milliseconds),
        );

        return [
            slow.length === 0
                ? 'The shop answered everything within 5 seconds.'
                : `The shop took over 5 seconds for ${slow.length} answers, the slowest ${Math.round(slowest / 1000)} seconds.`,
            `The test browser stopped drawing ${notes.length - slow.length} times and was woken up.`,
        ].join('\n');
    }
}
