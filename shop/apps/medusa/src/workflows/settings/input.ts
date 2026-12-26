import { ProblemCode } from '@minomarkt/shared/problems';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { throwProblem } from '../../lib/problem.ts';
import { refuseInput } from '../../modules/system/settings/change.ts';

const Group = z.enum(SettingGroup);

export function readGroup(value: unknown): SettingGroup {
    const group = Group.safeParse(value);
    return group.success ? group.data : throwProblem(ProblemCode.NotFound, {});
}

export function readBody<Schema extends z.ZodType>(
    schema: Schema,
    body: unknown,
): z.output<Schema> {
    const result = schema.safeParse(body);
    return result.success ? result.data : refuseInput(result.error);
}
