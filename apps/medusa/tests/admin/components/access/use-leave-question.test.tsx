import { act, fireEvent, render, screen } from '@testing-library/react';
import {
    createMemoryRouter,
    Link,
    RouterProvider,
    useNavigate,
} from 'react-router-dom';
import { beforeEach, expect, it, vi } from 'vitest';

import { useLeaveQuestion } from '~/admin/components/access/use-leave-question';

const { askQuestion } = vi.hoisted(() => ({ askQuestion: vi.fn() }));

vi.mock('~/admin/components/access/ask-question', () => ({ askQuestion }));
vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

function Form({ isTyped }: { readonly isTyped: boolean }) {
    const letGo = useLeaveQuestion(isTyped);
    const navigate = useNavigate();
    return (
        <>
            <Link to="/orders">Bestellingen</Link>
            <button
                onClick={() => {
                    letGo();
                    void navigate('/orders');
                }}
                type="button"
            >
                Plaatsen
            </button>
        </>
    );
}

function show(isTyped: boolean) {
    const router = createMemoryRouter(
        [
            { element: <Form isTyped={isTyped} />, path: '/invoeren' },
            { element: <h1>Lijst</h1>, path: '/orders' },
        ],
        { initialEntries: ['/invoeren'] },
    );
    render(<RouterProvider router={router} />);
    return router;
}

async function press(name: string, role: 'button' | 'link'): Promise<void> {
    await act(async () => {
        fireEvent.click(screen.getByRole(role, { name }));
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
    [false, '/invoeren'],
])('asks before a link leaves typed text (%s)', async (mayLeave, address) => {
    askQuestion.mockResolvedValue(mayLeave);
    const router = show(true);
    await press('Bestellingen', 'link');
    expect(askQuestion).toHaveBeenCalledOnce();
    expect(router.state.location.pathname).toBe(address);
});

it('asks nothing while nothing is typed', async () => {
    const router = show(false);
    expect(closesAtOnce()).toBe(true);
    await press('Bestellingen', 'link');
    expect(askQuestion).not.toHaveBeenCalled();
    expect(router.state.location.pathname).toBe('/orders');
});

it('asks nothing once the form was sent', async () => {
    const router = show(true);
    await press('Plaatsen', 'button');
    expect(askQuestion).not.toHaveBeenCalled();
    expect(router.state.location.pathname).toBe('/orders');
});

it('lets the browser ask before a reload, but not for an ended login', () => {
    show(true);
    expect(closesAtOnce()).toBe(false);
    document.documentElement.hidden = true;
    expect(closesAtOnce()).toBe(true);
    document.documentElement.hidden = false;
});
