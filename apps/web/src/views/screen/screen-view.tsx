import { firstBlock } from '~/views/parts/page-blocks';
import type { ViewProps } from '~/views/types';

import { BoardScreen } from './board-screen';
import { OrderScreen } from './order-screen';
import { WelcomeScreenView } from './welcome-screen';

const SCREENS = {
    'menu-board': BoardScreen,
    'product-overview': OrderScreen,
    'welcome-offer': WelcomeScreenView,
} as const;

export function ScreenView(props: ViewProps) {
    for (const [slug, Screen] of Object.entries(SCREENS)) {
        if (firstBlock(props.page.blocks, slug) !== null) {
            return <Screen {...props} />;
        }
    }
    throw new Error(`The page ${props.page.id} has no screen of its own.`);
}
