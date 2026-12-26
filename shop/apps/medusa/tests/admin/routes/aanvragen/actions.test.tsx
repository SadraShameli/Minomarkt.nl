import { RequestBox } from '@minomarkt/shared/values/requests';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    RequestActions,
    useHandleMany,
} from '../../../../src/admin/routes/aanvragen/parts/actions.tsx';
import { inventRequest } from './invent-request.ts';

const { run, staff, toast } = vi.hoisted(() => ({
    run: vi.fn(),
    staff: { isOwner: true, isPending: false },
    toast: { success: vi.fn(), warning: vi.fn() },
}));

vi.mock('@medusajs/ui', async (load) => ({
    ...(await load<object>()),
    toast,
}));
vi.mock('../../../../src/admin/components/access/use-staff.ts', () => ({
    useStaff: () => staff,
}));
vi.mock(
    '../../../../src/admin/components/access/use-confirmed-action.tsx',
    () => ({ useConfirmedAction: () => ({ isRunning: false, run }) }),
);

const onDone = vi.fn(async () => undefined);

function show(changes: Parameters<typeof inventRequest>[0] = {}): string[] {
    render(
        <RequestActions
            assignees={[{ id: 'staff_1', name: 'Noor' }]}
            onDone={onDone}
            request={inventRequest(changes)}
        />,
    );
    return screen.queryAllByRole('button').map((one) => one.textContent);
}

beforeEach(() => {
    vi.clearAllMocks();
    staff.isOwner = true;
});

describe('the buttons of one request', () => {
    it.each([
        [
            RequestBox.Active,
            ['actions.read', 'actions.spam', 'actions.trash', 'actions.close'],
        ],
        [
            RequestBox.Doubtful,
            ['actions.spam', 'actions.trash', 'actions.restore'],
        ],
        [RequestBox.Spam, ['actions.trash', 'actions.restore']],
        [RequestBox.Trash, ['actions.restore', 'actions.delete']],
    ])('for the owner in %s', (box, texts) => {
        expect(show({ box })).toEqual(texts);
        expect(screen.queryAllByRole('combobox')).toHaveLength(
            box === RequestBox.Active ? 1 : 0,
        );
    });

    it('are not there for staff', () => {
        staff.isOwner = false;
        expect(show()).toEqual([]);
        expect(screen.queryByRole('combobox')).toBeNull();
    });

    it('send the action with the revision, and read again', async () => {
        run.mockResolvedValue({ answer: {}, isDone: true });
        show();
        fireEvent.click(screen.getByRole('button', { name: 'actions.close' }));
        await waitFor(() => {
            expect(onDone).toHaveBeenCalledWith('close');
        });
        expect(run).toHaveBeenCalledWith(
            expect.objectContaining({
                address: '/admin/shop/requests/formreq_1',
                body: { action: 'close', revision: 3 },
            }),
        );
    });

    it('read again after a refusal, not after a cancel', async () => {
        run.mockResolvedValueOnce({ isCancelled: true, isDone: false });
        show();
        const close = screen.getByRole('button', { name: 'actions.close' });
        fireEvent.click(close);
        await waitFor(() => {
            expect(run).toHaveBeenCalledOnce();
        });
        expect(onDone).not.toHaveBeenCalled();
        run.mockResolvedValueOnce({ isDone: false, problem: null });
        fireEvent.click(close);
        await waitFor(() => {
            expect(onDone).toHaveBeenCalledWith(null);
        });
    });
});

describe('several requests at once', () => {
    function Many() {
        const handle = useHandleMany(onDone);
        const requests = [
            inventRequest(),
            inventRequest({ id: 'formreq_2', name: 'Sem' }),
        ];
        return (
            <button onClick={() => void handle('trash', requests)} type="button">
                go
            </button>
        );
    }

    it('says who was skipped', async () => {
        run.mockResolvedValue({
            answer: { changed: ['formreq_1'], skipped: [{ id: 'formreq_2' }] },
            isDone: true,
        });
        render(<Many />);
        fireEvent.click(screen.getByText('go'));
        await waitFor(() => {
            expect(onDone).toHaveBeenCalledOnce();
        });
        expect(toast.warning).toHaveBeenCalledOnce();
        expect(toast.success).not.toHaveBeenCalled();
    });
});
