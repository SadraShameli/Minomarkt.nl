import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { Role } from '@minomarkt/shared/values/people';
import { StaffAction } from '@minomarkt/shared/values/staff-actions';
import { describe, expect, it } from 'vitest';

import {
    Confirm,
    InTelegram,
    STAFF_ACTIONS,
} from '../../../../src/modules/staff/access/actions.ts';

const CONTRACT = resolve(
    __dirname,
    '../../../../../../../specs/001-nextjs-shop/contracts/admin-api.md',
);

const ROW = /^\| [^|]+ \| `([a-z]+\.[a-z_]+)` \| ([^|]+) \| ([^|]+) \| [^|]+ \| [^|]+ \| ([^|]+) \|/;

const ROLES: Readonly<Record<string, Role>> = {
    Owner: Role.Owner,
    Staff: Role.Staff,
};

function confirmOf(cell: string): Confirm {
    if (cell === 'No') {
        return Confirm.Never;
    }
    return cell.startsWith('Yes') ? Confirm.Always : Confirm.Sometimes;
}

function telegramOf(cell: string): InTelegram {
    if (cell === 'No') {
        return InTelegram.None;
    }
    return cell === 'Yes' ? InTelegram.All : InTelegram.Part;
}

const rows = readFileSync(CONTRACT, 'utf8')
    .split('\n')
    .flatMap((line) => {
        const [, action, role, confirm, telegram] = ROW.exec(line) ?? [];
        return action && role && confirm && telegram
            ? [{ action, confirm, role, telegram }]
            : [];
    });

const rules = new Map<string, (typeof STAFF_ACTIONS)[StaffAction]>(
    Object.entries(STAFF_ACTIONS),
);

describe('STAFF_ACTIONS', () => {
    it('has exactly the rows of the contract', () => {
        expect(rows.map(({ action }) => action).toSorted()).toEqual(
            Object.values(StaffAction).toSorted(),
        );
        expect([...rules.keys()].toSorted()).toEqual(
            Object.values(StaffAction).toSorted(),
        );
    });

    it.each(rows)(
        'follows the contract for $action',
        ({ action, confirm, role, telegram }) => {
            expect(rules.get(action)).toMatchObject({
                confirm: confirmOf(confirm),
                role: ROLES[role],
                telegram: telegramOf(telegram),
            });
        },
    );

    it.each([
        StaffAction.PersonView,
        StaffAction.PersonExport,
        StaffAction.PersonErase,
        StaffAction.CustomerCorrect,
        StaffAction.OrderCorrectStep,
    ])('marks %s as personal data', (action) => {
        expect(STAFF_ACTIONS[action].personalData).toBe(true);
    });
});
