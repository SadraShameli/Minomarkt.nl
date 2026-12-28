import type { ReactNode } from 'react';

import type { ShownOrder } from './shown-order';

export type StepPictures = Readonly<
    Record<ShownOrder['steps'][number]['drawing'], ReactNode>
>;

export interface Pictures {
    readonly coin: ReactNode;
    readonly openings: Readonly<Record<ShownOrder['drawing'], ReactNode>>;
    readonly place: ReactNode;
    readonly steps: StepPictures;
}
