import type { ReactNode } from 'react';

import checkIcon from '~/icons/check.svg?raw';

export function Checkbox({
    checked,
    children,
    onChange,
}: {
    checked: boolean;
    children: ReactNode;
    onChange: () => void;
}) {
    return (
        <label className="mino-checkbox">
            <input checked={checked} onChange={onChange} type="checkbox" />
            <span
                aria-hidden="true"
                className="mino-checkbox__box"
                dangerouslySetInnerHTML={{ __html: checkIcon }}
            />
            <span className="mino-checkbox__label">{children}</span>
        </label>
    );
}
