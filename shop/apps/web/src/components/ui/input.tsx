import { Input as InputPrimitive } from '@base-ui/react/input';
import * as React from 'react';

import { cn } from '~/lib/utils';

const fieldLook =
    'w-full min-w-0 rounded-corner-20 border-2 border-primary-700 bg-white text-18 leading-[1.45] font-medium text-primary-950 transition-[border-color] placeholder:text-primary-950 placeholder:opacity-100 hover:border-primary-800 focus-visible:field-focus disabled:cursor-default disabled:opacity-45 aria-invalid:border-3 aria-invalid:border-primary-700';

const fieldHeight = 'h-[var(--field-height,var(--spacing-size-60))]';

function Input({ className, id, ...props }: React.ComponentProps<'input'>) {
    return (
        <InputPrimitive
            data-slot="input"
            className={cn(
                fieldLook,
                fieldHeight,
                'appearance-none px-space-20 file:mr-space-14 file:h-full file:border-0 file:bg-transparent file:font-bold',
                className,
            )}
            {...props}
            {...(id !== undefined && { id, render: <input id={id} /> })}
        />
    );
}

export { fieldHeight, fieldLook, Input };
