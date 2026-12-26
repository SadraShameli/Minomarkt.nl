import type {
    AuthenticatedMedusaRequest,
    MedusaResponse,
} from '@medusajs/framework/http';
import { Channel } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';

import { requireStaff } from '../../../../../modules/staff/access/require-staff.ts';
import { CONTENT_TYPES } from '../../../../../workflows/customers/data-file.ts';
import {
    exportForStaff,
    ExportPersonInput,
} from '../../../../../workflows/customers/export-person.ts';
import { readBody } from '../../../../../workflows/settings/input.ts';

export async function POST(
    { auth_context: auth, body, scope }: AuthenticatedMedusaRequest,
    response: MedusaResponse,
): Promise<void> {
    const person = await requireStaff(scope, auth, StaffAction.PersonExport);
    const { content, name, type } = await exportForStaff(
        scope,
        { channel: Channel.Dashboard, person },
        readBody(ExportPersonInput, body),
    );
    response
        .set({
            'cache-control': 'no-store',
            'content-disposition': `attachment; filename="${name}"`,
            'content-type': CONTENT_TYPES[type],
            'x-content-type-options': 'nosniff',
        })
        .send(content);
}
