import { SettingGroup } from '@minomarkt/shared/values/staff-actions';
import { describe, expect, it, vi } from 'vitest';

import { readProblem } from '../../../../src/lib/problem.ts';
import {
    changedFields,
    checkContent,
    checkKeys,
    encryptKeys,
    filledContent,
    ownFields,
    putBack,
} from '../../../../src/modules/system/settings/change.ts';
import { decryptText } from '../../../../src/modules/system/settings/cipher.ts';

vi.mock('../../../../src/environment.ts', () => ({
    readEnvironment: () => ({
        SETTINGS_KEY: 'invented-settings-key-for-the-tests-only',
    }),
}));

function problemOf(work: () => unknown) {
    try {
        work();
    } catch (error) {
        return readProblem(error);
    }
    return null;
}

describe('the content of a group', () => {
    it('keeps only the fields that were given', () => {
        expect(
            checkContent(SettingGroup.Pickup, { daysAhead: 5, old: true }),
        ).toEqual({ daysAhead: 5 });
    });

    it('names the wrong field, also when two fields disagree', () => {
        const fieldsOf = (content: Record<string, unknown>) =>
            problemOf(() => checkContent(SettingGroup.Ordering, content));
        expect(fieldsOf({ maxItems: 0 })).toMatchObject({
            code: 'details_missing',
            values: { fields: [{ field: 'maxItems', fault: 'invalid' }] },
        });
        expect(fieldsOf({ maxItems: 5, maxPerDish: 6 })).toMatchObject({
            values: { fields: [{ field: 'maxPerDish', fault: 'invalid' }] },
        });
    });

    it('compares without looking at the order of names', () => {
        expect(
            changedFields(
                { same: { a: 1, b: 2 }, other: [1], gone: true },
                { same: { b: 2, a: 1 }, other: [2], fresh: true },
            ).sort(),
        ).toEqual(['fresh', 'gone', 'other']);
    });

    it('lets a wrong stored group be compared and repaired', () => {
        const wrong = { daysAhead: 'many' };
        expect(filledContent(SettingGroup.Pickup, wrong)).toEqual(wrong);
    });
});

describe('fields that have their own way', () => {
    it.each([
        [SettingGroup.Ordering, 'enabled'],
        [SettingGroup.Messages, 'shopMailbox'],
        [SettingGroup.Google, 'permissions'],
    ])('leaves them out of a save of %s', (group, field) => {
        expect(ownFields(group, { [field]: 'new', other: 1 })).toEqual({
            other: 1,
        });
    });

    it('keeps ordering closed when an open version is put back', () => {
        expect(
            putBack(
                SettingGroup.Ordering,
                { enabled: false, maxItems: 10, cartDays: 1 },
                { enabled: true, maxItems: 40 },
            ),
        ).toEqual({ enabled: false, maxItems: 40 });
    });
});

describe('keys', () => {
    it('leaves an empty key out and checks each other one', () => {
        expect(
            checkKeys(SettingGroup.Keys, {
                birdKey: '  ',
                mollieKey: 'test_invented',
            }),
        ).toEqual({ mollieKey: 'test_invented' });
        expect(
            problemOf(() =>
                checkKeys(SettingGroup.Keys, { mollieKey: 'invented' }),
            ),
        ).toMatchObject({ values: { fields: [{ field: 'mollieKey' }] } });
    });

    it('takes the keys of each bot', () => {
        expect(
            checkKeys(SettingGroup.Telegram, { 'kitchen:token': 'one' }),
        ).toEqual({ 'kitchen:token': 'one' });
    });

    it.each([
        [SettingGroup.Keys, 'otherKey'],
        [SettingGroup.Pickup, 'mollieKey'],
        [SettingGroup.Telegram, 'kitchen:other'],
    ])('refuses in %s the unknown key %s', (group, name) => {
        expect(
            problemOf(() => checkKeys(group, { [name]: 'invented' })),
        ).toMatchObject({ code: 'details_missing' });
    });

    it('encrypts every key', () => {
        const { writeKey = '' } = encryptKeys({ writeKey: 'invented' });
        expect(writeKey).not.toContain('invented');
        expect(decryptText(writeKey)).toBe('invented');
    });
});
