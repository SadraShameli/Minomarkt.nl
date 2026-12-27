import { isProblem } from '@minomarkt/shared/shapes/answers';
import { Banner } from '@payloadcms/ui';
import type { ServerProps } from 'payload';

import { findPlacesWithMissingItems } from '~/content/hooks/missing-shop-items';
import { readNames } from '~/content/utilities/shop-item-names';
import { readMenu } from '~/server/shop';

const NO_ANSWER =
    'De webshop geeft nu geen antwoord. Daarom kunnen we niet nakijken of alle gekozen gerechten, categorieën en pakketten nog bestaan.';

export async function MissingShopItems({ payload, user }: ServerProps) {
    const menu = await readMenu();
    if (isProblem(menu)) {
        return <Banner>{NO_ANSWER}</Banner>;
    }
    const places = await findPlacesWithMissingItems(
        payload,
        user ?? null,
        readNames(menu),
    );
    if (places.length === 0) {
        return null;
    }
    return (
        <section style={{ marginBlockEnd: 'calc(var(--base) * 2)' }}>
            <h2>Hier staat iets dat niet meer bestaat</h2>
            <p>
                Bezoekers zien deze keuzes niet. Open de pagina, haal de keuze
                weg of kies iets anders.
            </p>
            <ul>
                {places.map(({ count, link, name }) => (
                    <li key={link}>
                        <a href={link}>{name}</a>: {count}{' '}
                        {count === 1 ? 'keuze' : 'keuzes'}
                    </li>
                ))}
            </ul>
        </section>
    );
}
