import { render } from '@testing-library/react';
import { expect, it, vi } from 'vitest';

import { CartView } from '~/views/cart/cart-view';
import type { OuterBlockProps } from '~/views/types';

import { blockOf, NO_SEARCH, openPage } from '../page';

vi.mock('~/blocks/cart/cart', () => ({
    Cart: ({ block, Blocks, page, searchParams }: OuterBlockProps) => (
        <>
            <h1>{block.blockType}</h1>
            <Blocks
                blocks={page.blocks.filter((other) => other !== block)}
                page={page}
                searchParams={searchParams}
            />
        </>
    ),
}));
vi.mock('~/views/render-blocks', () => ({
    Blocks: ({ blocks }: Pick<OuterBlockProps['page'], 'blocks'>) =>
        blocks.map(({ blockType }) => blockType).join(' '),
}));

it('shows the cart with the other blocks of its page below it', () => {
    const page = openPage({ blocks: [blockOf('cart'), blockOf('accordion')] });
    render(<CartView page={page} searchParams={NO_SEARCH} />);
    expect(document.body.textContent).toBe('cartaccordion');
});
