'use client';

import { useSearchParams } from 'next/navigation';

import { List, ListResults } from '~/components/page/list';
import { ListBar } from '~/components/page/list-bar';
import { ListEmpty } from '~/components/page/list-empty';
import { ListStatus } from '~/components/page/list-status';
import { Pager } from '~/components/page/pager';

import type { Example } from '~/app/(site)/onderdelen/example-list';

const PAGE = '/onderdelen/';
const PAGE_SIZE = 4;

const Parameter = { Kind: 'soort', Page: 'pagina', Word: 'zoek' } as const;

const KINDS = [
    'Recepten',
    'Tips',
    'Grill',
    'Oven',
    'Catering',
    'Kapot',
    'Winkel',
] as const;

const WITHOUT_ANSWER = 'Kapot';
const WITHOUT_ARTICLES = 'Winkel';

const ARTICLES = Array.from({ length: 48 }, (_, place) => ({
    kind: KINDS[place % 5] ?? KINDS[0],
    title: `Artikel ${place + 1} over ${['pizza', 'kapsalon', 'brood'][place % 3]}`,
}));

function addressOf(values: Readonly<Record<string, string>>): string {
    const filled = Object.entries(values).filter(([, value]) => value !== '');
    return filled.length === 0
        ? PAGE
        : `${PAGE}?${new URLSearchParams(filled).toString()}`;
}

export const ListsExample: Example = function ListsExample() {
    const asked = useSearchParams();
    const word = asked.get(Parameter.Word) ?? '';
    const kind = asked.get(Parameter.Kind) ?? '';
    const found = ARTICLES.filter(
        (article) =>
            (kind === '' || article.kind === kind) &&
            article.title.toLowerCase().includes(word.toLowerCase()),
    );
    const pages = Math.max(1, Math.ceil(found.length / PAGE_SIZE));
    const page = Math.min(pages, Number(asked.get(Parameter.Page) ?? 1) || 1);
    const start = (page - 1) * PAGE_SIZE;

    return (
        <List
            aria-label="Artikelen"
            hasFailed={kind === WITHOUT_ANSWER}
            role="group"
        >
            <ListBar
                choices={{
                    items: ['', ...KINDS].map((value) => ({
                        isActive: value === kind,
                        isAvailable: value !== WITHOUT_ARTICLES,
                        label: value === '' ? 'Alles' : value,
                        url: addressOf({
                            [Parameter.Word]: word,
                            [Parameter.Kind]: value,
                        }),
                        value,
                    })),
                    label: 'Soort',
                    parameter: Parameter.Kind,
                }}
                search={{
                    parameter: Parameter.Word,
                    placeholder: 'Zoek een artikel',
                    value: word,
                }}
                url={PAGE}
            />
            <ListStatus
                count={
                    found.length === 1
                        ? '1 artikel'
                        : `${found.length} artikelen`
                }
                isClearShown={word !== '' || kind !== ''}
                url={PAGE}
            />
            <ListResults>
                {found.length === 0 ? (
                    <ListEmpty
                        heading={<h3 />}
                        text="Probeer een ander woord of wis de filters."
                        title="Geen artikelen gevonden"
                        url={PAGE}
                    />
                ) : (
                    <ul className="grid gap-space-16 desktop:grid-cols-2">
                        {found
                            .slice(start, start + PAGE_SIZE)
                            .map(({ kind: topic, title }) => (
                                <li
                                    className="rounded-corner-28 bg-primary-100 p-space-24"
                                    key={title}
                                >
                                    <a className="font-bold" href="#lists">
                                        {title}
                                    </a>
                                    <p>{topic}</p>
                                </li>
                            ))}
                    </ul>
                )}
                <Pager
                    addresses={Array.from({ length: pages }, (_, place) =>
                        addressOf({
                            [Parameter.Word]: word,
                            [Parameter.Kind]: kind,
                            [Parameter.Page]:
                                place === 0 ? '' : String(place + 1),
                        }),
                    )}
                    current={page}
                    label="Pagina’s met artikelen"
                />
            </ListResults>
        </List>
    );
};
