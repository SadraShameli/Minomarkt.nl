import { WelcomeScreen } from '~/features/cart/welcome/welcome-screen';
import type { OuterBlockProps } from '~/views/types';

export function WelcomeOffer({
    Blocks,
    block,
    page,
    searchParams,
}: OuterBlockProps) {
    return (
        <WelcomeScreen
            Blocks={Blocks}
            block={block}
            page={page}
            searchParams={searchParams}
        />
    );
}
