import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { PointsOff } from '~/features/account/points/points-page';

vi.mock('~/features/account/frame/actions', () => ({
    endSession: vi.fn(),
    signOut: vi.fn(),
}));

it('says that the programme is off', () => {
    render(<PointsOff />);
    expect(
        screen.getByRole('heading', {
            name: 'Mino Punten sparen is op dit moment niet actief.',
        }),
    ).toBeDefined();
    expect(screen.queryByRole('link', { name: /Punten/ })).toBeNull();
    expect(screen.queryByRole('progressbar')).toBeNull();
});
