import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { DrawingName } from '~/components/drawings';
import { PanelTone } from '~/components/page/panels';
import { MenuFacts } from '~/views/menu/menu-facts';

import { blockOf, textOf } from '../page';

function factsOf(count: number) {
    return blockOf('split-icon', {
        parts: Array.from({ length: count }, (_, place) => ({
            button: null,
            drawing: DrawingName.Clock,
            id: `part-${place}`,
            photo: null,
            text: textOf(`Uitleg ${place + 1}`),
            title: `Weetje ${place + 1}`,
        })),
        title: 'Goed om te weten',
    });
}

describe('the facts of the menu and the order page', () => {
    it('are cards with a title and a drawing', () => {
        const { container } = render(
            <MenuFacts block={factsOf(3)} id="weten" />,
        );
        expect(screen.getAllByRole('listitem')).toHaveLength(3);
        expect(screen.getByText('Uitleg 2')).toBeDefined();
        expect(container.querySelectorAll('svg').length).toBeGreaterThan(2);
        expect(container.querySelector('#weten')).not.toBeNull();
        expect(screen.getAllByRole('listitem')[0]?.className).toContain(
            'bg-primary-100',
        );
    });

    it('are white cards on the light panel of the order page', () => {
        render(
            <MenuFacts
                block={factsOf(1)}
                id={undefined}
                tone={PanelTone.Light}
            />,
        );
        const { className } = screen.getByRole('listitem');
        expect(className).toContain('bg-white');
        expect(className).not.toContain('bg-primary-100');
    });

    it('stay away without parts', () => {
        const { container } = render(
            <MenuFacts block={factsOf(0)} id={undefined} />,
        );
        expect(container.innerHTML).toBe('');
    });
});
