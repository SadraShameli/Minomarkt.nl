import { MeasuringChoice } from '@minomarkt/shared/values/people';
import { fireEvent, render, screen } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import {
    afterEach,
    assert,
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import { ConsentSwitches } from '~/features/consent/switches';

const { consent, saveChoice, showMessage } = vi.hoisted(() => ({
    consent: { marketing: '', statistics: '' },
    saveChoice: vi.fn(),
    showMessage: vi.fn(),
}));

vi.mock('~/components/messages/messages', () => ({ showMessage }));
vi.mock('~/components/motion/enter', () => ({
    Enter: ({ children }: PropsWithChildren) => <div>{children}</div>,
}));
vi.mock('~/components/motion/reduced', () => ({
    hasReducedMotion: () => true,
}));
vi.mock('~/features/consent/consent', () => ({
    saveChoice,
    useConsent: () => consent,
}));

const { NotChosen, Refused, Yes } = MeasuringChoice;

function show(statistics: MeasuringChoice, marketing: MeasuringChoice): void {
    Object.assign(consent, { marketing, statistics });
    render(<ConsentSwitches />);
}

beforeEach(() => {
    vi.clearAllMocks();
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('before a choice', () => {
    it('asks for both kinds, with nothing chosen', () => {
        show(NotChosen, NotChosen);
        const answers = screen.getAllByRole('button', { name: /^(Aan|Uit)$/ });
        expect(answers).toHaveLength(4);
        expect(
            answers.filter(
                (answer) => answer.getAttribute('aria-pressed') === 'true',
            ),
        ).toEqual([]);
        expect(screen.queryAllByRole('switch')).toEqual([]);
    });

    it('saves both together, and nothing while one is missing', () => {
        show(NotChosen, NotChosen);
        const [statistics] = screen.getAllByRole('button', { name: 'Aan' });
        const [, marketing] = screen.getAllByRole('button', { name: 'Uit' });
        const save = screen.getByRole('button', { name: 'Keuze bewaren' });
        assert(statistics);
        assert(marketing);
        fireEvent.click(statistics);
        fireEvent.click(save);
        expect(saveChoice).not.toHaveBeenCalled();
        expect(screen.getAllByRole('alert')).toHaveLength(1);

        fireEvent.click(marketing);
        fireEvent.click(save);
        expect(saveChoice).toHaveBeenCalledExactlyOnceWith({
            marketing: false,
            statistics: true,
        });
    });
});

describe('after a choice', () => {
    it.each([
        ['Statistieken', Refused, Refused, true, false],
        ['Statistieken', Yes, Yes, false, true],
        ['Marketing', Refused, Refused, false, true],
        ['Marketing', Yes, Yes, true, false],
    ])(
        'changes only %s from %s and %s',
        (name, before, other, statistics, marketing) => {
            show(before, other);
            fireEvent.click(screen.getByRole('switch', { name }));
            expect(saveChoice).toHaveBeenCalledExactlyOnceWith({
                marketing,
                statistics,
            });
            expect(showMessage).toHaveBeenCalledExactlyOnceWith({
                kind: 'success',
                text: 'Opgeslagen',
            });
        },
    );

    it('shows the saved choice, and functional as always on', () => {
        show(Yes, Refused);
        const states = screen
            .getAllByRole('switch')
            .map((found) => found.getAttribute('aria-checked'));
        expect(states).toEqual(['true', 'false']);
        expect(screen.getByText('Altijd aan')).toBeDefined();
    });
});
