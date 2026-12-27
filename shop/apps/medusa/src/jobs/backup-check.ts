import type { MedusaContainer } from '@medusajs/framework/types';
import { BackupPart } from '@minomarkt/emails/lib/alerts';
import { dayOf, timeOf } from '@minomarkt/shared/dates';
import { readMode, ShopMode } from '@minomarkt/shared/mode';
import { AlertKind } from '@minomarkt/shared/values/message-kinds';

import { defineJob } from '../lib/jobs/run-job.ts';
import { raiseAlertAlone } from '../workflows/messages/raise-alert.ts';
import {
    BACKUP_CHECK,
    type BackupResult,
    type CopiesState,
    type PartState,
    readChanges,
    readCopies,
    readLastCopies,
} from '../workflows/running/read-backup-state.ts';
import { writeErrorSettings } from '../workflows/running/write-error-settings.ts';

const FULL_CHECK_AT = '06:00';

async function alertWhenLate(
    scope: MedusaContainer,
    service: string,
    part: BackupPart,
    { good, lastGoodAt }: PartState,
): Promise<void> {
    if (good) {
        return;
    }
    await raiseAlertAlone(scope).run({
        input: {
            kind: AlertKind.BackupLate,
            subject: { type: 'service', id: `${service}:${dayOf(new Date())}` },
            values: { lastGoodAt, part },
        },
    });
}

function isStillGood(
    { copy, day, photos, restoreTest }: CopiesState,
    now: Date,
): boolean {
    const isLooked = day === dayOf(now) || timeOf(now) < FULL_CHECK_AT;
    return isLooked && copy.good && photos.good && restoreTest.good;
}

async function checkCopies(
    scope: MedusaContainer,
): Promise<CopiesState> {
    const now = new Date();
    const last = await readLastCopies(scope);
    if (last !== null && isStillGood(last, now)) {
        return last;
    }
    const copies = await readCopies(last);
    await alertWhenLate(scope, 'copy', BackupPart.Copy, copies.copy);
    await alertWhenLate(scope, 'photos', BackupPart.Photos, copies.photos);
    await alertWhenLate(
        scope,
        'restore-test',
        BackupPart.RestoreTest,
        copies.restoreTest,
    );
    return copies;
}

async function checkChanges(scope: MedusaContainer): Promise<PartState> {
    const changes = await readChanges();
    await alertWhenLate(scope, 'changes', BackupPart.Changes, changes);
    return changes;
}

export async function checkBackups(
    scope: MedusaContainer,
): Promise<BackupResult | void> {
    if (readMode() === ShopMode.Local) {
        await writeErrorSettings();
        return;
    }
    const [settings, changes, copies] = await Promise.allSettled([
        writeErrorSettings(),
        checkChanges(scope),
        checkCopies(scope),
    ]);
    if (
        settings.status === 'fulfilled' &&
        changes.status === 'fulfilled' &&
        copies.status === 'fulfilled'
    ) {
        return { changes: changes.value, copies: copies.value };
    }
    throw new AggregateError(
        [settings, changes, copies].flatMap((part) =>
            part.status === 'rejected' ? [part.reason] : [],
        ),
        'Not every part of the copies was checked',
    );
}

const backupCheck = defineJob({
    name: BACKUP_CHECK,
    times: '*/5 * * * *',
    work: checkBackups,
});

export default backupCheck;

export const config = backupCheck.config;
