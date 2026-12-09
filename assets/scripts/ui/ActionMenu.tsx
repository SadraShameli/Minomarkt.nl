import clsx from 'clsx';
import { useEffect, useId, useRef, useState } from 'react';

import '~/styles/ui/action-menu.scss';

export interface ActionMenuItem {
    key: string;
    label: string;
    onSelect: () => void;
}

export function ActionMenu({
    items,
    label,
}: {
    items: readonly ActionMenuItem[];
    label: string;
}) {
    const [open, setOpen] = useState(false);
    const listId = useId();
    const rootRef = useRef<HTMLDivElement>(null);
    const triggerRef = useRef<HTMLButtonElement>(null);

    useEffect(() => {
        if (!open) {
            return;
        }
        const closeOnOutside = (event: PointerEvent): void => {
            if (
                event.target instanceof Node &&
                !rootRef.current?.contains(event.target)
            ) {
                setOpen(false);
            }
        };
        const closeOnEscape = (event: KeyboardEvent): void => {
            if (event.key === 'Escape') {
                setOpen(false);
                triggerRef.current?.focus();
            }
        };
        document.addEventListener('pointerdown', closeOnOutside);
        document.addEventListener('keydown', closeOnEscape);
        return () => {
            document.removeEventListener('pointerdown', closeOnOutside);
            document.removeEventListener('keydown', closeOnEscape);
        };
    }, [open]);

    return (
        <div className="action-menu" ref={rootRef}>
            <button
                aria-controls={listId}
                aria-expanded={open}
                aria-label={label}
                className="action-menu__trigger"
                onClick={() => setOpen(!open)}
                ref={triggerRef}
                type="button"
            >
                <span aria-hidden="true" className="action-menu__dots" />
            </button>
            <div
                className={clsx(
                    'action-menu__list',
                    open && 'action-menu__list--open',
                )}
                id={listId}
            >
                {items.map((item) => (
                    <button
                        className="action-menu__item"
                        key={item.key}
                        onClick={() => {
                            setOpen(false);
                            item.onSelect();
                        }}
                        type="button"
                    >
                        {item.label}
                    </button>
                ))}
            </div>
        </div>
    );
}
