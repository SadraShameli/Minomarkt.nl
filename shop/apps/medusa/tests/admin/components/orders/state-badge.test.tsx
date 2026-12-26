import { OrderState } from '@minomarkt/shared/values/order';
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { StateBadge } from '../../../../src/admin/components/orders/state-badge.tsx';

vi.mock('@medusajs/ui', () => ({
    StatusBadge: ({ children, color }: { children: string; color: string }) => (
        <span data-color={color}>{children}</span>
    ),
}));

vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

describe('StateBadge', () => {
    it.each(Object.values(OrderState))('shows %s, never in red', (state) => {
        render(<StateBadge state={state} />);
        expect(screen.getByText(`states.${state}`).dataset.color).toMatch(
            /^(?:blue|green|grey|orange)$/,
        );
    });
});
