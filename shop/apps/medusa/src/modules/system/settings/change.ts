import { isDeepStrictEqual } from 'node:util';

import { DetailFault, ProblemCode } from '@minomarkt/shared/problems';
import { SettingKeys, Settings } from '@minomarkt/shared/settings/groups';
import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { z } from 'zod';

import { throwProblem } from '../../../lib/problem.ts';
import { encryptText } from './cipher.ts';

export const Fields = z.record(z.string(), z.unknown());
export type Fields = z.infer<typeof Fields>;

export const KeyTexts = z.record(z.string(), z.string());
export type KeyTexts = z.infer<typeof KeyTexts>;

const CHANGED_ELSEWHERE: Readonly<
    Partial<Record<SettingGroup, readonly string[]>>
> = {
    [SettingGroup.Google]: ['permissions'],
    [SettingGroup.Messages]: ['shopMailbox'],
    [SettingGroup.Ordering]: ['enabled'],
};

export function refuseInput(error: z.ZodError): never {
    return throwProblem(ProblemCode.DetailsMissing, {
        fields: error.issues.map(({ path }) => ({
            field: path.join('.'),
            fault: DetailFault.Invalid,
        })),
    });
}

function isChangedElsewhere(group: SettingGroup, field: string): boolean {
    return CHANGED_ELSEWHERE[group]?.includes(field) ?? false;
}

export function ownFields(group: SettingGroup, content: Fields): Fields {
    return Object.fromEntries(
        Object.entries(content).filter(
            ([field]) => !isChangedElsewhere(group, field),
        ),
    );
}

export function putBack(
    group: SettingGroup,
    stored: Fields,
    earlier: Fields,
): Fields {
    const kept = Object.entries(stored).filter(([field]) =>
        isChangedElsewhere(group, field),
    );
    return { ...ownFields(group, earlier), ...Object.fromEntries(kept) };
}

export function checkContent(group: SettingGroup, content: Fields): Fields {
    const result = Settings[group].safeParse(content);
    if (!result.success) {
        return refuseInput(result.error);
    }
    return Object.fromEntries(
        Object.entries(result.data).filter(([field]) =>
            Object.hasOwn(content, field),
        ),
    );
}

export function checkKeys(group: SettingGroup, keys: KeyTexts): KeyTexts {
    const filled = Object.fromEntries(
        Object.entries(keys).filter(([, value]) => value.trim() !== ''),
    );
    const schema = SettingKeys[group];
    const result =
        schema instanceof z.ZodObject
            ? schema.partial().strict().safeParse(filled)
            : schema.safeParse(filled);
    return result.success
        ? KeyTexts.parse(result.data)
        : refuseInput(result.error);
}

export function encryptKeys(keys: KeyTexts): KeyTexts {
    return Object.fromEntries(
        Object.entries(keys).map(([name, value]) => [name, encryptText(value)]),
    );
}

export function filledContent(group: SettingGroup, content: Fields): Fields {
    const result = Settings[group].safeParse(content);
    return result.success ? { ...result.data } : content;
}

export function changedFields(before: Fields, after: Fields): string[] {
    return [...new Set([...Object.keys(before), ...Object.keys(after)])].filter(
        (field) => !isDeepStrictEqual(before[field], after[field]),
    );
}
