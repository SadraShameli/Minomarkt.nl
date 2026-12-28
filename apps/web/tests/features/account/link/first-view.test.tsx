import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { expect, it } from 'vitest';

import { FirstView } from '~/features/account/link/first-view';

function Confirm() {
    const [isDone, setDone] = useState(false);

    return isDone ? (
        <p>Je aanvraag is bevestigd.</p>
    ) : (
        <button onClick={() => setDone(true)} type="button">
            Bevestigen
        </button>
    );
}

it('keeps the answer when the server says that the link is used', () => {
    const { rerender } = render(
        <FirstView>
            <Confirm />
        </FirstView>,
    );
    rerender(
        <FirstView>
            <p>Deze link werkt niet</p>
        </FirstView>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Bevestigen' }));

    expect(screen.getByText('Je aanvraag is bevestigd.')).toBeDefined();
    expect(screen.queryByText('Deze link werkt niet')).toBeNull();
});
