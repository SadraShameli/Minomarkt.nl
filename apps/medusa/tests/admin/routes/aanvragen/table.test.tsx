import { showInDashboard } from '@minomarkt/medusa/tests/admin/components/orders/pretend-dashboard';
import { pretendResizeObserver } from '@minomarkt/medusa/tests/admin/pretend-resize-observer';
import { FormKind, SignupState } from '@minomarkt/shared/values/requests';
import { fireEvent, screen } from '@testing-library/react';
import { useLocation } from 'react-router-dom';
import { beforeAll, describe, expect, it, vi } from 'vitest';

import {
    previewOf,
    senderOf,
    statusOf,
} from '~/admin/routes/aanvragen/parts/read';
import { RequestsTable } from '~/admin/routes/aanvragen/parts/table';
import { MANY_ACTIONS, RequestView } from '~/workflows/requests/request-views';

import { inventRequest } from './invent-request.ts';

vi.mock(
    '@medusajs/dashboard/components',
    () => import('@minomarkt/medusa/tests/admin/pretend-data-table'),
);

function Place() {
    return <p data-testid="place">{useLocation().pathname}</p>;
}

beforeAll(() => {
    pretendResizeObserver();
});

function show(
    view: RequestView,
    isOwner: boolean,
    requests = [inventRequest()],
) {
    showInDashboard(
        <>
            <RequestsTable
                filters={null}
                isLoading={false}
                isOwner={isOwner}
                onHandle={async () => undefined}
                requests={requests}
                total={requests.length}
                view={view}
            />
            <Place />
        </>,
    );
}

describe('the table of requests', () => {
    it.each(Object.values(RequestView))(
        'gives the owner the actions of %s for the chosen ones',
        async (view) => {
            show(view, true);
            const [, first] = screen.getAllByRole('checkbox');
            if (first) {
                fireEvent.click(first);
            }
            for (const action of MANY_ACTIONS[view]) {
                expect(
                    await screen.findByText(`actions.${action}`),
                ).toBeDefined();
            }
        },
    );

    it('gives staff nothing to choose', () => {
        show(RequestView.Inbox, false);
        expect(screen.queryAllByRole('checkbox')).toEqual([]);
    });

    it('marks an unread one in words, and opens it', () => {
        show(RequestView.Inbox, false);
        expect(screen.getByText(/unreadMark/)).toBeDefined();
        fireEvent.click(screen.getByText(/Verzonnen Gast/));
        expect(screen.getByTestId('place').textContent).toBe(
            '/aanvragen/formreq_1',
        );
    });

    it('says when a view is empty', () => {
        show(RequestView.Spam, true, []);
        expect(screen.getByText('empty')).toBeDefined();
    });
});

describe('the texts of a row', () => {
    it('cut a message at 90 characters', () => {
        expect(previewOf(inventRequest())).toBe(`${'a'.repeat(90)}…`);
    });

    it('name the sender by address or number when there is no name', () => {
        const email = 'gast@example.test';
        expect(senderOf({ email, name: '', phone: null })).toBe(email);
        expect(senderOf({ email: null, name: '', phone: null })).toBeNull();
    });

    it('show the signup of a newsletter request', () => {
        const signup = SignupState.Confirming;
        expect(
            statusOf({ closedAt: null, form: FormKind.Newsletter, signup }),
        ).toBe('confirming');
        expect(
            statusOf({ closedAt: null, form: FormKind.Contact, signup: null }),
        ).toBe('open');
    });
});
