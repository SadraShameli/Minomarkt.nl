import { Database } from 'bun:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

import type { ClaimedJob } from '~/printing/contracts';

import { ConnectorError } from '~/print-connector/ConnectorError';
import { JobState } from '~/printing/protocol';

export class PrintJournal {
    private static readonly BUSY_TIMEOUT_MS = 5000;
    private static readonly SQLITE_FULL = 2;
    private readonly db: Database;

    constructor(path: string) {
        mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
        this.db = new Database(path, { create: true, strict: true });
        this.db.exec(`PRAGMA busy_timeout = ${PrintJournal.BUSY_TIMEOUT_MS}`);
        this.db.exec(
            'PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL; CREATE TABLE IF NOT EXISTS attempts (attempt_id TEXT PRIMARY KEY, digest TEXT NOT NULL, state TEXT NOT NULL, printer_job_id TEXT NOT NULL, updated_at INTEGER NOT NULL)',
        );
        const mode = this.db
            .query<{ journal_mode: string }, []>('PRAGMA journal_mode')
            .get();
        const sync = this.db
            .query<{ synchronous: number }, []>('PRAGMA synchronous')
            .get();
        if (
            mode?.journal_mode !== 'wal' ||
            sync?.synchronous !== PrintJournal.SQLITE_FULL
        ) {
            this.db.close();
            throw new ConnectorError(
                'Het printjournaal ondersteunt geen duurzame lokale opslag.',
            );
        }
    }

    begin(job: ClaimedJob): void {
        const id = this.id(job);
        const result = this.db
            .query(
                'INSERT OR IGNORE INTO attempts (attempt_id, digest, state, printer_job_id, updated_at) VALUES (?, ?, ?, ?, ?)',
            )
            .run(id, job.receiptHash, JobState.Claimed, '', Date.now());
        if (result.changes !== 1)
            throw new ConnectorError(
                'Deze poging staat al in het lokale journaal. Controleer de printer.',
                true,
            );
    }

    record(job: ClaimedJob, state: JobState, printerJobId = ''): void {
        const result = this.db
            .query(
                'UPDATE attempts SET state = ?, printer_job_id = ?, updated_at = ? WHERE attempt_id = ? AND digest = ?',
            )
            .run(
                state,
                printerJobId,
                Date.now(),
                this.id(job),
                job.receiptHash,
            );
        if (result.changes !== 1)
            throw new ConnectorError(
                'Het lokale printjournaal kon niet worden bijgewerkt.',
                true,
            );
    }

    close(): void {
        this.db.close();
    }

    private id(job: ClaimedJob): string {
        return `${job.id}:${job.attempt}`;
    }
}
