import type { ComponentProps } from 'react';

import { Bar } from './order-bar';

export function PageBar({
    holds = true,
    ...props
}: Omit<ComponentProps<typeof Bar>, 'isOfPage'>) {
    return <Bar holds={holds} isOfPage {...props} />;
}
