import { Drawer, FocusModal } from '@medusajs/ui';
import {
    act,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { AskingWindow } from '~/admin/components/access/asking-window';
import { useLeaveQuestion } from '~/admin/components/access/use-leave-question';

const { askQuestion } = vi.hoisted(() => ({ askQuestion: vi.fn() }));

vi.mock('~/admin/components/access/ask-question', () => ({ askQuestion }));
vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

const onOpenChange = vi.fn();

function Reason() {
    const [text, setText] = useState('');
    useLeaveQuestion(text !== '');
    return (
        <input
            aria-label="Reden"
            onChange={({ target }) => setText(target.value)}
            value={text}
        />
    );
}

function show(Part: typeof Drawer | typeof FocusModal = Drawer): void {
    render(
        <AskingWindow as={Part} onOpenChange={onOpenChange} open>
            <Part.Content aria-describedby={undefined}>
                <Part.Title>Corrigeren</Part.Title>
                <Reason />
                <Part.Close asChild>
                    <button type="button">Terug</button>
                </Part.Close>
            </Part.Content>
        </AskingWindow>,
    );
}

function type(): void {
    fireEvent.change(screen.getByLabelText('Reden'), {
        target: { value: 'Verkeerd geteld' },
    });
}

const WAYS = [
    ['a button', () => fireEvent.click(screen.getByText('Terug'))],
    [
        'Escape',
        () =>
            fireEvent.keyDown(screen.getByLabelText('Reden'), {
                key: 'Escape',
            }),
    ],
] as const;

beforeEach(() => {
    vi.resetAllMocks();
});

describe('a window with a form', () => {
    it.each(WAYS)('closes at once with %s when it is empty', (_name, close) => {
        show();
        close();
        expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
        expect(askQuestion).not.toHaveBeenCalled();
    });

    it.each(WAYS)('stays with %s and typed text', async (_name, close) => {
        askQuestion.mockResolvedValue(false);
        show();
        type();
        close();
        await waitFor(() => expect(askQuestion).toHaveBeenCalledOnce());
        await act(async () => undefined);
        expect(onOpenChange).not.toHaveBeenCalled();
    });

    it('closes after the answer, also as a whole screen', async () => {
        askQuestion.mockResolvedValue(true);
        show(FocusModal);
        type();
        fireEvent.click(screen.getByText('Terug'));
        await waitFor(() =>
            expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false),
        );
    });

    it('asks nothing for a changed form on the page behind it', () => {
        render(<Reason />);
        type();
        render(
            <AskingWindow onOpenChange={onOpenChange} open>
                <Drawer.Content aria-describedby={undefined}>
                    <Drawer.Title>Geschiedenis</Drawer.Title>
                    <Drawer.Close asChild>
                        <button type="button">Terug</button>
                    </Drawer.Close>
                </Drawer.Content>
            </AskingWindow>,
        );
        fireEvent.click(screen.getByText('Terug'));
        expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
    });
});
