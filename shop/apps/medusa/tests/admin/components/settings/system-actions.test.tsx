import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SystemActions } from '../../../../src/admin/components/settings/system-actions.tsx';

const { askShop, run } = vi.hoisted(() => ({
    askShop: vi.fn(),
    run: vi.fn(),
}));

vi.mock('react-i18next', () => ({
    useTranslation: () => ({
        t: (key: string, values?: { program?: string }) =>
            values?.program ? `${key} ${values.program}` : key,
    }),
}));
vi.mock('../../../../src/admin/components/access/ask-shop.ts', () => ({
    askShop,
}));
vi.mock('../../../../src/admin/components/access/use-confirmed-action.tsx', () => ({
    useConfirmedAction: () => ({ isRunning: false, run }),
}));

function show(): void {
    render(
        <QueryClientProvider client={new QueryClient()}>
            <SystemActions />
        </QueryClientProvider>,
    );
}

beforeEach(() => {
    vi.resetAllMocks();
    askShop.mockResolvedValue({ answer: { restart: null }, isDone: true });
});

describe('the maintenance of the owner', () => {
    it.each([
        [[], 'system.emptied'],
        [['site'], 'system.unanswered'],
    ])('says what did not answer: %j', async (unanswered, text) => {
        run.mockResolvedValue({ answer: { unanswered }, isDone: true });
        show();
        fireEvent.click(screen.getByRole('button', { name: 'system.refresh' }));
        expect(await screen.findByText(text)).toBeTruthy();
    });

    it('follows which programs are back', async () => {
        askShop.mockResolvedValue({
            answer: {
                restart: {
                    back: ['worker'],
                    isReady: false,
                    missing: ['web'],
                    waiting: ['medusa'],
                },
            },
            isDone: true,
        });
        show();
        for (const text of [
            'system.back system.programs.worker',
            'system.missing system.programs.web',
            'system.waiting system.programs.medusa',
        ]) {
            expect(await screen.findByText(text)).toBeTruthy();
        }
    });
});
