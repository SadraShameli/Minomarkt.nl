import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { SystemActions } from '~/admin/components/settings/system-actions';

const { run } = vi.hoisted(() => ({ run: vi.fn() }));

vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('~/admin/components/access/use-confirmed-action', () => ({
    useConfirmedAction: () => ({ isRunning: false, run }),
}));

beforeEach(() => {
    vi.resetAllMocks();
});

describe('the maintenance of the owner', () => {
    it.each([
        [[], 'system.emptied'],
        [['site'], 'system.unanswered'],
    ])('says what did not answer: %j', async (unanswered, text) => {
        run.mockResolvedValue({ answer: { unanswered }, isDone: true });
        render(<SystemActions />);
        fireEvent.click(screen.getByRole('button', { name: 'system.refresh' }));
        expect(await screen.findByText(text)).toBeTruthy();
    });
});
