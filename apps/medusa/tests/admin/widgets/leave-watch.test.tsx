import { act, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import {
    createMemoryRouter,
    Link,
    Outlet,
    RouterProvider,
    useNavigate,
} from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';

import { useLeaveQuestion } from '~/admin/components/access/use-leave-question';
import LeaveWatch from '~/admin/widgets/leave-watch';

const { askQuestion } = vi.hoisted(() => ({ askQuestion: vi.fn() }));

vi.mock('~/admin/components/access/ask-question', () => ({ askQuestion }));
vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

function Form({ name }: { readonly name: string }) {
    const [text, setText] = useState('');
    const letGo = useLeaveQuestion(text !== '');
    const navigate = useNavigate();
    return (
        <>
            <input
                aria-label={name}
                onChange={({ target }) => setText(target.value)}
                value={text}
            />
            <button
                onClick={() => {
                    letGo();
                    void navigate('/orders');
                }}
                type="button"
            >
                Bewaar {name}
            </button>
        </>
    );
}

function show() {
    const router = createMemoryRouter(
        [
            {
                children: [
                    {
                        children: [{ element: <p>Foto</p>, path: 'media' }],
                        element: (
                            <>
                                <Form name="Naam" />
                                <Form name="Tekst" />
                                <Outlet />
                            </>
                        ),
                        path: '/products/1',
                    },
                    { element: <h1>Lijst</h1>, path: '/orders' },
                ],
                element: (
                    <>
                        <LeaveWatch />
                        <Link to="/orders">Bestellingen</Link>
                        <Link to="/products/1/media">Foto kiezen</Link>
                        <Outlet />
                    </>
                ),
            },
        ],
        { initialEntries: ['/products/1'] },
    );
    render(<RouterProvider router={router} />);
    return () => router.state.location.pathname;
}

function type(name: string, value = 'Soep'): void {
    fireEvent.change(screen.getByLabelText(name), { target: { value } });
}

async function press(name: string): Promise<void> {
    await act(async () => {
        fireEvent.click(screen.getByText(name));
    });
}

function closesAtOnce(): boolean {
    return window.dispatchEvent(
        new Event('beforeunload', { cancelable: true }),
    );
}

beforeEach(() => {
    askQuestion.mockReset();
    document.documentElement.hidden = false;
});

it.each([
    [true, '/orders'],
    [false, '/products/1'],
])('asks once for all changed forms (%s)', async (mayLeave, address) => {
    askQuestion.mockResolvedValue(mayLeave);
    const place = show();
    type('Naam');
    type('Tekst');
    await press('Bestellingen');
    expect(askQuestion).toHaveBeenCalledOnce();
    expect(place()).toBe(address);
});

it('still asks for the first form when a later one is as it was', async () => {
    askQuestion.mockResolvedValue(false);
    show();
    type('Naam');
    type('Tekst');
    type('Tekst', '');
    await press('Bestellingen');
    expect(askQuestion).toHaveBeenCalledOnce();
});

it('asks nothing for a window over the same page', async () => {
    const place = show();
    type('Naam');
    await press('Foto kiezen');
    expect(askQuestion).not.toHaveBeenCalled();
    expect(place()).toBe('/products/1/media');
});

it('asks nothing while nothing is changed, or after a save', async () => {
    const place = show();
    expect(closesAtOnce()).toBe(true);
    type('Naam');
    await press('Bewaar Naam');
    expect(askQuestion).not.toHaveBeenCalled();
    expect(place()).toBe('/orders');
    expect(closesAtOnce()).toBe(true);
});

it('lets the browser ask before a reload, but not for an ended login', () => {
    show();
    type('Naam');
    expect(closesAtOnce()).toBe(false);
    document.documentElement.hidden = true;
    expect(closesAtOnce()).toBe(true);
    document.documentElement.hidden = false;
});
