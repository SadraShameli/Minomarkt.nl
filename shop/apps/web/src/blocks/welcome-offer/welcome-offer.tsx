import { WelcomeScreen } from '~/features/cart/welcome/welcome-screen';
import type { BlockProps } from '~/views/types';

export function WelcomeOffer({
    Blocks,
    block,
    page,
    searchParams,
}: BlockProps) {
    return (
        <WelcomeScreen
            Blocks={Blocks}
            block={block}
            page={page}
            searchParams={searchParams}
        />
    );
}
