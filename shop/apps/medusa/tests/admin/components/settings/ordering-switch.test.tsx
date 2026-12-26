import { describe, expect, it } from 'vitest';

import { lastSwitchOf } from '../../../../src/admin/components/settings/ordering-switch.tsx';

function version(id: string, enabled?: boolean) {
    return {
        content: enabled === undefined ? {} : { enabled },
        id,
        person: null,
        time: '2030-01-09T12:00:00.000Z',
    };
}

describe('who switched ordering last', () => {
    it('is the first version of the present state', () => {
        const versions = [
            version('v4', false),
            version('v3', false),
            version('v2', true),
            version('v1', false),
        ];
        expect(lastSwitchOf(versions)?.id).toBe('v3');
    });

    it('is nobody while it was always on', () => {
        expect(lastSwitchOf([])).toBeNull();
        expect(lastSwitchOf([version('v2'), version('v1', true)])).toBeNull();
    });

    it('is the first version when it was off from the start', () => {
        expect(
            lastSwitchOf([version('v2', false), version('v1', false)])?.id,
        ).toBe('v1');
    });
});
