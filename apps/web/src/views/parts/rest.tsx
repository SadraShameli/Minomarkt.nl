import type { ComponentProps } from 'react';

import { Blocks } from '~/views/render-blocks';

import { RestPanel } from './rest-panel';

export function Rest(props: Omit<ComponentProps<typeof RestPanel>, 'Blocks'>) {
    return <RestPanel {...props} Blocks={Blocks} />;
}
