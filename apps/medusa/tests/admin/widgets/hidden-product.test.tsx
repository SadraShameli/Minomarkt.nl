import type { AdminProduct } from '@medusajs/framework/types';
import { render, screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import HiddenProduct from '~/admin/widgets/hidden-product';

vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

function show(handle: string) {
    return render(<HiddenProduct data={{ handle } as AdminProduct} />);
}

it.each(['keuzes', 'statiegeld'])('says what "%s" is for', (handle) => {
    show(handle);
    expect(screen.getByText(`hiddenProduct.${handle}`)).toBeDefined();
});

it('says nothing at a dish', () => {
    expect(show('soep').container.textContent).toBe('');
});
