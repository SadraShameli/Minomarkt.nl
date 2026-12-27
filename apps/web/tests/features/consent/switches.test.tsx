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

const { consent, hasReducedMotion, saveChoice, showMessage } = vi.hoisted(
    () => ({
        consent: { marketing: '', statistics: '' },
        hasReducedMotion: vi.fn(),
        saveChoice: vi.fn(),
        showMessage: vi.fn(),
    }),
);

vi.mock('~/components/messages/messages', () => ({ showMessage }));
vi.mock('~/components/motion/enter', () => ({
    Enter: ({ children }: PropsWithChildren) => <div>{children}</div>,
}));
vi.mock('~/components/motion/reduced', () => ({ hasReducedMotion }));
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
    hasReducedMotion.mockReturnValue(true);
});

afterEach(() => {
    vi.unstubAllGlobals();
});

describe('before a choice', () => {
    it('asks for both kinds, with both on', () => {
        show(NotChosen, NotChosen);
        const answers = screen.getAllByRole('button', { name: /^(Aan|Uit)$/ });
        expect(answers).toHaveLength(4);
        expect(
            answers.filter(
                (answer) => answer.getAttribute('aria-pressed') === 'true',
            ),
        ).toHaveLength(2);
        expect(screen.queryAllByRole('switch')).toEqual([]);
    });

    it('saves both together, and nothing before the press', () => {
        show(NotChosen, NotChosen);
        const [, marketing] = screen.getAllByRole('button', { name: 'Uit' });
        const save = screen.getByRole('button', { name: 'Keuze bewaren' });
        assert(marketing);
        fireEvent.click(marketing);
        expect(saveChoice).not.toHaveBeenCalled();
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

describe('the crumbs of a switch', () => {
    it.each([
        ['fly when it goes on', Refused, false, 6],
        ['stay away when it goes off', Yes, false, 0],
        ['stay away with reduced motion', Refused, true, 0],
    ])('%s', (_, before, isReduced, count) => {
        hasReducedMotion.mockReturnValue(isReduced);
        show(before, before);
        fireEvent.click(screen.getByRole('switch', { name: 'Marketing' }));
        expect(document.querySelectorAll('i')).toHaveLength(count);
    });
});
