import type { MedusaRequest, MedusaResponse } from '@medusajs/framework/http';
import type { MedusaContainer } from '@medusajs/framework/types';
import { ProblemCode } from '@minomarkt/shared/problems';
import { Id } from '@minomarkt/shared/shapes/basics';
import { Photo } from '@minomarkt/shared/shapes/catalogue';
import type { StaffPerson } from '@minomarkt/shared/shapes/staff';
import { z } from 'zod';

import { throwProblem } from '../../../lib/problem.ts';
import { toStaffPerson } from '../../../modules/staff/access/staff-person.ts';
import { STAFF_MODULE } from '../../../modules/staff/index.ts';
import type { StaffService } from '../../../modules/staff/service.ts';
import {
    type PhotoUse,
    readPhotoUse,
} from '../../../workflows/content/photo-use.ts';
import { replacePhoto } from '../../../workflows/content/replace-photo.ts';
import { readInput } from '../../read-input.ts';

const Question = z.object({ photo: Id });

const NewPhoto = z.object({ photo: Photo, userId: Id });

async function whoChanged(
    scope: MedusaContainer,
    userId: string,
): Promise<StaffPerson> {
    const [member] = await scope
        .resolve<StaffService>(STAFF_MODULE)
        .listStaffMembers(
            { user_id: userId },
            { relations: ['accounts'], take: 1 },
        );
    return member
        ? toStaffPerson(member, true)
        : throwProblem(ProblemCode.NotFound, {});
}

export async function GET(
    { query, scope }: MedusaRequest,
    response: MedusaResponse<{ uses: readonly PhotoUse[] }>,
): Promise<void> {
    const { photo } = readInput(Question, query);
    response
        .set('cache-control', 'no-store')
        .json({ uses: await readPhotoUse(scope, photo) });
}

export async function POST(
    { body, scope }: MedusaRequest<unknown>,
    response: MedusaResponse<{ changed: number }>,
): Promise<void> {
    const { photo, userId } = readInput(NewPhoto, body);
    const { result } = await replacePhoto(scope).run({
        input: { person: await whoChanged(scope, userId), photo },
    });
    response.json(result);
}
