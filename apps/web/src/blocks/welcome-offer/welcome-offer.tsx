import { WelcomeScreen } from '~/features/cart/welcome/welcome-screen';
import type { BlockProps } from '~/views/types';

export function WelcomeOffer({ block, page, searchParams }: BlockProps) {
    return (
        <WelcomeScreen block={block} page={page} searchParams={searchParams} />
    );
}
