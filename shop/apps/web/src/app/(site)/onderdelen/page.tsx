import { readMode, ShopMode } from '@minomarkt/shared/mode';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';

import { EXAMPLES } from './example-list';

export const metadata: Metadata = {
    robots: { follow: false, index: false },
    title: 'Alle onderdelen',
};

export default async function PartsPage() {
    await connection();
    if (readMode() === ShopMode.Live) {
        notFound();
    }
    return (
        <main className="flex flex-col gap-space-72 px-gutter py-panel">
            <h1 className="text-48 font-extrabold">Alle onderdelen</h1>
            {EXAMPLES.map(
                ({ Example, name, title }) =>
                    Example !== null && (
                        <section
                            aria-labelledby={name}
                            className="flex flex-col gap-space-24"
                            key={name}
                        >
                            <h2 className="text-32 font-extrabold" id={name}>
                                {title}
                            </h2>
                            <Example />
                        </section>
                    ),
            )}
        </main>
    );
}
