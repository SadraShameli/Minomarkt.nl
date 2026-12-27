import { Locale } from '@minomarkt/shared/values/locale';
import { withMessages } from '@minomarkt/web/tests/with-messages';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, expect, it, vi } from 'vitest';

import type { NoticeFace } from '~/components/page/notice-sign';
import { messagesIn } from '~/lib/i18n/messages';
import { FaultView } from '~/views/fault/fault-view';

vi.mock('~/components/page/notice-page', () => ({
    NoticePage: ({ children }: { readonly children: ReactNode }) => children,
}));
vi.mock('~/components/page/notice-sign', () => ({
    NoticeActions: ({ children }: { readonly children: ReactNode }) => children,
    NoticeSign: ({ face }: { readonly face: NoticeFace }) => (
        <>
            <h1>{face.title}</h1>
            {face.action}
        </>
    ),
}));

afterEach(() => {
    vi.restoreAllMocks();
});

it.each(Object.values(Locale))(
    'stays without a connection and says so in %s',
    (locale) => {
        const { faults } = messagesIn(locale);
        const retry = vi.fn();
        const online = vi.spyOn(navigator, 'onLine', 'get');
        online.mockReturnValue(false);
        render(withMessages(locale, <FaultView number="4521" retry={retry} />));
        const button = screen.getByRole('button', { name: faults.retry });
        fireEvent.click(button);
        expect(screen.getByRole('status').textContent).toBe(faults.noInternet);
        expect(retry).not.toHaveBeenCalled();
        online.mockReturnValue(true);
        fireEvent.click(button);
        expect(screen.getByRole('status').textContent).toBe('');
        expect(retry).toHaveBeenCalledOnce();
    },
);
