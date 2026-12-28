import { Cart } from '~/blocks/cart/cart';
import { neededBlock } from '~/views/parts/page-blocks';
import { Blocks } from '~/views/render-blocks';
import { ScreenBlock } from '~/views/screen-block';
import type { BlockProps, ViewProps } from '~/views/types';

const CART = 'cart';

function CartBlock(props: BlockProps) {
    return <Cart {...props} Blocks={Blocks} />;
}

export function CartView({ page, searchParams }: ViewProps) {
    return (
        <ScreenBlock
            block={neededBlock(page.blocks, CART)}
            page={page}
            searchParams={searchParams}
            View={CartBlock}
        />
    );
}
