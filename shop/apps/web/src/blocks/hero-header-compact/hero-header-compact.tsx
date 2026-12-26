import * as z from 'zod';

import { Words } from '~/views/parts/block-values';
import { Section } from '~/views/parts/section';
import type { BlockProps } from '~/views/types';

const Values = z.object({ title: Words });

export function HeroHeaderCompact({ block }: BlockProps) {
    return <Section title={Values.parse(block).title} />;
}
