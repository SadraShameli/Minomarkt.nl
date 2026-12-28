import type { ComponentType } from 'react';

import { anchorsOf } from './anchors';
import { BlockPlace, type BlockProps } from './types';

export function ScreenBlock({
    View,
    ...props
}: Omit<BlockProps, 'place'> & { readonly View: ComponentType<BlockProps> }) {
    const anchor = anchorsOf(props.page).get(props.block.id);
    const view = <View {...props} place={BlockPlace.Whole} />;

    return anchor === undefined ? view : <div id={anchor}>{view}</div>;
}
