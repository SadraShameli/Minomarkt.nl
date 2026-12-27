import { RequestBox } from '@minomarkt/shared/values/requests';
import { describe, expect, it } from 'vitest';

import {
    MANY_ACTIONS,
    possibleActions,
    RequestView,
    VIEW_CONTENT,
} from '~/workflows/requests/request-views';

const position = {
    assigned_to: null,
    box: RequestBox.Active,
    closed_at: null,
    read: false,
};

describe('the possible actions', () => {
    it.each([
        ['new', {}, ['read', 'spam', 'trash', 'assign', 'close']],
        [
            'read, assigned and closed',
            {
                assigned_to: 'staff_1',
                closed_at: '2027-01-09T12:00:00.000Z',
                read: true,
            },
            ['unread', 'spam', 'trash', 'assign', 'unassign', 'reopen'],
        ],
        [
            'doubtful',
            { box: RequestBox.Doubtful },
            ['spam', 'trash', 'restore'],
        ],
        ['spam', { box: RequestBox.Spam }, ['trash', 'restore']],
        ['trash', { box: RequestBox.Trash }, ['restore', 'delete']],
    ])('of one that is %s', (_name, changes, actions) => {
        expect(possibleActions({ ...position, ...changes })).toEqual(actions);
    });

    it('has in each view the actions for many of the plan', () => {
        const inInbox = ['read', 'unread', 'spam', 'trash'];
        expect(MANY_ACTIONS).toEqual({
            closed: inInbox,
            doubtful: ['restore', 'spam', 'trash'],
            inbox: inInbox,
            spam: ['restore', 'trash'],
            trash: ['restore', 'delete'],
            unread: inInbox,
        });
    });

    it('has every action for many in a box where it can work', () => {
        for (const view of Object.values(RequestView)) {
            const { box } = VIEW_CONTENT[view];
            for (const action of MANY_ACTIONS[view]) {
                const positions = [false, true].map((read) => ({
                    ...position,
                    box,
                    read,
                }));
                const works = positions.some((one) =>
                    possibleActions(one).includes(action),
                );
                expect(works).toBe(true);
            }
        }
    });
});
