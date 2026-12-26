import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
    GuestData,
    PersonDataTab,
} from '../../../../src/admin/routes/klantgegevens/parts/data.tsx';

const { askShop, run } = vi.hoisted(() => ({
    askShop: vi.fn(),
    run: vi.fn(),
}));

vi.mock('../../../../src/admin/components/access/ask-shop.ts', () => ({
    askShop,
}));
vi.mock(
    '../../../../src/admin/components/access/use-confirmed-action.tsx',
    () => ({ useConfirmedAction: () => ({ isRunning: false, run }) }),
);

const PREVIEW = {
    hasAccount: false,
    name: 'Noor Verzonnen',
    orders: [
        { id: 'order_1', isOpen: true, name: 'Noor Verzonnen', number: '1001' },
        { id: 'order_2', isOpen: false, name: 'Sem Ander', number: '1002' },
    ],
    parts: [{ count: 2, title: 'Bestellingen' }],
    samePhone: [],
};

const REQUEST = {
    askedAt: '2027-01-09T12:00:00.000Z',
    contact: null,
    doneAt: '2027-01-09T12:05:00.000Z',
    id: 'privreq_1',
    kind: 'erase',
    oldOrders: ['1001'],
    person: null,
    sources: [
        { erased: 2, isDone: true, name: 'orders' },
        { erased: 0, isDone: false, name: 'brevo' },
    ],
    state: 'done',
    waitsFor: [],
};

let preview: object;

function buttonOf(name: string): HTMLButtonElement {
    return screen.getByRole<HTMLButtonElement>('button', { name });
}

async function find(contact = '0612345678'): Promise<void> {
    render(
        <QueryClientProvider client={new QueryClient()}>
            <PersonDataTab />
        </QueryClientProvider>,
    );
    fireEvent.change(screen.getByLabelText('data.field'), {
        target: { value: contact },
    });
    fireEvent.click(buttonOf('data.search'));
    await screen.findByText('Noor Verzonnen');
}

beforeEach(() => {
    preview = PREVIEW;
    run.mockReset().mockResolvedValue({
        answer: { requestId: 'privreq_1', waitsForOrders: true },
        isDone: true,
    });
    askShop.mockReset().mockImplementation(async (address: string) => ({
        answer: address.includes('/requests')
            ? { requests: [REQUEST], total: 1 }
            : preview,
        isDone: true,
    }));
});

describe('the tab Gegevens', () => {
    it('does nothing for a guest without the tick', async () => {
        await find();
        expect(screen.getByText('data.callFirst')).toBeTruthy();
        for (const name of [
            'data.download.html',
            'data.download.json',
            'data.erase.button',
        ]) {
            expect(buttonOf(name).disabled).toBe(true);
        }
        fireEvent.click(screen.getByLabelText('data.checked'));
        expect(buttonOf('data.erase.button').disabled).toBe(false);
    });

    it('needs no tick for somebody with an account', async () => {
        preview = { ...PREVIEW, hasAccount: true };
        await find('noor@example.test');
        expect(screen.queryByText('data.callFirst')).toBeNull();
        expect(buttonOf('data.download.html').disabled).toBe(false);
    });

    it('leaves out an order of somebody else', async () => {
        await find();
        fireEvent.click(screen.getByLabelText(/#1002/));
        fireEvent.click(screen.getByLabelText('data.checked'));
        fireEvent.click(buttonOf('data.erase.button'));
        await waitFor(() => {
            expect(run).toHaveBeenCalledWith(
                expect.objectContaining({
                    body: {
                        contact: '0612345678',
                        isChecked: true,
                        leaveOut: ['order_2'],
                    },
                }),
            );
        });
    });

    it('shows the same buttons on the page of a guest', async () => {
        const onDone = vi.fn();
        render(
            <QueryClientProvider client={new QueryClient()}>
                <GuestData contact="+31612345678" onDone={onDone} />
            </QueryClientProvider>,
        );
        fireEvent.click(await screen.findByLabelText('data.checked'));
        fireEvent.click(buttonOf('data.erase.button'));
        await waitFor(() => {
            expect(onDone).toHaveBeenCalledOnce();
        });
    });

    it('shows per source what is erased, and the old copy', async () => {
        await find();
        expect(
            await screen.findByText(/data\.sources\.orders.*erased/),
        ).toBeTruthy();
        expect(
            screen.getByText(/data\.sources\.brevo.*notYet/),
        ).toBeTruthy();
        expect(screen.getByText('data.requests.oldCopy')).toBeTruthy();
    });
});
