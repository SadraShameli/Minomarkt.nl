import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import {
    ReportFileState,
    ReportFileType,
} from '@minomarkt/shared/values/staff-actions';
import { addHours, addMinutes } from 'date-fns';

import { throwProblem } from '../../lib/problem.ts';
import { STAFF_ACTIONS } from '../../modules/staff/access/actions.ts';
import type { StaffActor } from '../../modules/staff/access/log.ts';
import { hasRole } from '../../modules/staff/access/require-staff.ts';
import { SYSTEM_MODULE } from '../../modules/system/index.ts';
import type { SystemService } from '../../modules/system/service.ts';
import {
    decryptText,
    encryptText,
} from '../../modules/system/settings/cipher.ts';
import { actionFor } from './asked-report.ts';

const HOURS_KEPT = 24;
const MINUTES_TO_WORK = 30;
const LARGEST_FILE = 50 * 1024 * 1024;

const CONTENT_TYPES = {
    [ReportFileType.Csv]: 'text/csv; charset=utf-8',
    [ReportFileType.Pdf]: 'application/pdf',
    [ReportFileType.Png]: 'image/png',
} as const satisfies Readonly<Record<ReportFileType, string>>;

export interface MadeFile {
    readonly content: Buffer;
    readonly name: string;
    readonly type: ReportFileType;
}

export interface FileInBackground {
    readonly endsAt: string | null;
    readonly id: string;
    readonly kind: string;
    readonly state: ReportFileState;
}

function systemOf(scope: MedusaContainer): SystemService {
    return scope.resolve<SystemService>(SYSTEM_MODULE);
}

export function contentTypeOf({ type }: Pick<MadeFile, 'type'>): string {
    return CONTENT_TYPES[type];
}

export async function keepFile(
    scope: MedusaContainer,
    id: string,
    { content, name, type }: MadeFile,
): Promise<void> {
    if (content.byteLength > LARGEST_FILE) {
        throw new Error('The file is larger than 50 MB.');
    }
    const now = new Date();
    await systemOf(scope).updateReportFiles({
        id,
        content: encryptText(content.toString('base64')),
        ends_at: addHours(now, HOURS_KEPT),
        file_type: type,
        made_at: now,
        name,
        state: ReportFileState.Ready,
    });
}

export async function markFileFailed(
    scope: MedusaContainer,
    id: string,
): Promise<void> {
    await systemOf(scope).updateReportFiles({
        id,
        ends_at: addHours(new Date(), HOURS_KEPT),
        state: ReportFileState.Failed,
    });
}

async function findOwnRow(
    scope: MedusaContainer,
    id: string,
    person: StaffActor,
) {
    const [row] = await systemOf(scope).listReportFiles({ id }, { take: 1 });
    const isOpen =
        row !== undefined &&
        row.person === person.staffId &&
        (row.ends_at === null || row.ends_at > new Date()) &&
        hasRole(person, STAFF_ACTIONS[actionFor(row.kind)].role);
    return isOpen ? row : throwProblem(ProblemCode.NotFound, {});
}

export async function readFileState(
    scope: MedusaContainer,
    id: string,
    person: StaffActor,
): Promise<FileInBackground> {
    const row = await findOwnRow(scope, id, person);
    const isStuck =
        row.state === ReportFileState.Working &&
        addMinutes(row.created_at, MINUTES_TO_WORK) < new Date();
    return {
        endsAt: row.ends_at?.toISOString() ?? null,
        id,
        kind: row.kind,
        state: isStuck ? ReportFileState.Failed : row.state,
    };
}

export async function openStoredFile(
    scope: MedusaContainer,
    id: string,
    person: StaffActor,
): Promise<MadeFile & { readonly kind: string }> {
    const row = await findOwnRow(scope, id, person);
    const type = Object.values(ReportFileType).find(
        (one) => one === row.file_type,
    );
    if (
        row.state !== ReportFileState.Ready ||
        row.content === null ||
        row.name === null ||
        type === undefined
    ) {
        return throwProblem(ProblemCode.NotPossibleNow, {
            at: null,
            person: null,
            state: row.state,
        });
    }
    return {
        content: Buffer.from(decryptText(row.content), 'base64'),
        kind: row.kind,
        name: row.name,
        type,
    };
}
