import type { ReactNode } from 'react';

export function InkPanel({
    children,
    intro,
    photo,
    title,
}: {
    children: ReactNode;
    intro?: string;
    photo?: ReactNode;
    title: string;
}) {
    return (
        <section className="mino-tv-panel">
            <div className="mino-tv-panel__head">
                <div className="mino-tv-panel__heading">
                    <h2 className="mino-tv-panel__title">{title}</h2>
                    {intro && <p className="mino-tv-panel__intro">{intro}</p>}
                </div>
                {photo}
            </div>
            {children}
        </section>
    );
}
