import * as React from 'react';

import { cn } from '~/lib/utils';

function Label({
    className,
    children,
    ...props
}: React.ComponentProps<'label'>) {
    return (
        <label
            data-slot="label"
            className={cn(
                'mb-1.5 block text-16-17 leading-[1.3] font-bold',
                className,
            )}
            {...props}
        >
            {children}
        </label>
    );
}

export { Label };
