import { Database } from 'bun:sqlite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

import type { ClaimedJob } from '@minomarkt/shared/shapes/print-connector';
import { JobState } from '@minomarkt/shared/values/order';

import { ConnectorError } from './connector-error.ts';

const BUSY_TIMEOUT_MS = 5000;
const SQLITE_FULL = 2;

function attemptOf({ attempt, id }: ClaimedJob): string {
    return `${id}:${attempt}`;
}

export class PrintJournal {
    private readonly db: Database;

    public constructor(file: string) {
        mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
        this.db = new Database(file, { create: true, strict: true });
        this.db.run(`PRAGMA busy_timeout = ${BUSY_TIMEOUT_MS}`);
        this.db.run(
            'PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; CREATE TABLE IF NOT EXISTS attempts (attempt_id TEXT PRIMARY KEY, digest TEXT NOT NULL, state TEXT NOT NULL, printer_job_id TEXT NOT NULL, updated_at INTEGER NOT NULL)',
        );
        const mode = this.db
            .query<{ journal_mode: string }, []>('PRAGMA journal_mode')
            .get();
        const sync = this.db
            .query<{ synchronous: number }, []>('PRAGMA synchronous')
            .get();
        if (mode?.journal_mode !== 'wal' || sync?.synchronous !== SQLITE_FULL) {
            this.db.close();
            throw new ConnectorError(
                'Het printjournaal ondersteunt geen duurzame lokale opslag.',
            );
        }
    }

    public begin(job: ClaimedJob): void {
        const result = this.db
            .query(
                'INSERT OR IGNORE INTO attempts (attempt_id, digest, state, printer_job_id, updated_at) VALUES (?, ?, ?, ?, ?)',
            )
            .run(
                attemptOf(job),
                job.receiptHash,
                JobState.Claimed,
                '',
                Date.now(),
            );
        if (result.changes !== 1) {
            throw new ConnectorError(
                'Deze poging staat al in het lokale journaal. Controleer de printer.',
                true,
            );
        }
    }

    public record(job: ClaimedJob, state: JobState, printerJobId = ''): void {
        const result = this.db
            .query(
                'UPDATE attempts SET state = ?, printer_job_id = ?, updated_at = ? WHERE attempt_id = ? AND digest = ?',
            )
            .run(
                state,
                printerJobId,
                Date.now(),
                attemptOf(job),
                job.receiptHash,
            );
        if (result.changes !== 1) {
            throw new ConnectorError(
                'Het lokale printjournaal kon niet worden bijgewerkt.',
                true,
            );
        }
    }

    public close(): void {
        this.db.close();
    }
}
