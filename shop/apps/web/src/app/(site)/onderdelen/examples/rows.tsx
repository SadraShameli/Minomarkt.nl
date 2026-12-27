import { DishPizza } from '~/components/drawings/dish-pizza';
import { DishWrap } from '~/components/drawings/dish-wrap';
import { Fries } from '~/components/drawings/fries';
import { EntranceEffect } from '~/components/motion/effects';
import { Enter } from '~/components/motion/enter';
import { SplitTitle } from '~/components/motion/split-title';
import { CategoryCards } from '~/components/page/category-cards';
import { MovingRow } from '~/components/page/moving-row';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { type Step, StepList } from '~/components/page/step-list';

import type { Example } from '~/app/(site)/onderdelen/example-list';

const HERE = '#rows';

const NAMES = { next: 'Volgende gerechten', previous: 'Vorige gerechten' };

const DISHES = [
    'Pizza',
    'Kapsalon',
    'Turkse pizza',
    'Wrap',
    'Salade',
    'Kumpir',
    'Nuggets',
    'Calzone',
] as const;

const STEPS: readonly Step[] = [
    {
        drawing: 'takeaway',
        text: 'Kies je gerechten en stel ze samen.',
        title: 'Bestel',
    },
    {
        drawing: 'grill',
        text: 'We maken je eten vers klaar.',
        title: 'Wij grillen',
    },
    {
        drawing: 'pizza',
        text: 'Haal het warm op bij de winkel.',
        title: 'Eet smakelijk',
    },
];

const PHOTO =
    'absolute inset-0 grid place-items-center bg-primary-400 [&>svg]:h-3/4 [&>svg]:w-auto';

const CATEGORIES = [
    { count: '12 gerechten', Picture: DishPizza, title: 'Pizza' },
    { count: '8 gerechten', Picture: DishWrap, title: 'Wraps' },
    { count: '5 gerechten', Picture: Fries, title: 'Snacks' },
    { count: '3 gerechten', Picture: null, title: 'Dranken' },
] as const;

function Dishes({ names }: { readonly names: readonly string[] }) {
    return (
        <MovingRow
            card={<Enter effect={EntranceEffect.Card} render={<li />} />}
            cardClassName="w-64"
            heading={
                <SplitTitle
                    className="text-32 leading-none font-extrabold"
                    render={<h3 />}
                >
                    Vaak gekozen
                </SplitTitle>
            }
            label={`Vaak gekozen, ${names.length} gerechten`}
            link={{ title: 'Bekijk alle gerechten', url: HERE }}
            names={NAMES}
            text="Deze gerechten gaan het vaakst mee naar huis."
        >
            {names.map((name) => (
                <a
                    className="block rounded-corner-28 bg-primary-300 p-space-24 font-bold text-primary-950 focus-visible:-outline-offset-3"
                    href={HERE}
                    key={name}
                >
                    {name}
                </a>
            ))}
        </MovingRow>
    );
}

export const RowsExample: Example = function RowsExample() {
    return (
        <Panels className="isolate -mx-gutter">
            <Panel>
                <Dishes names={DISHES} />
            </Panel>
            <Panel tone={PanelTone.Dark}>
                <Dishes names={DISHES.slice(0, 7)} />
            </Panel>
            <Panel tone={PanelTone.Sand}>
                <Dishes names={DISHES.slice(0, 1)} />
            </Panel>
            <Panel tone={PanelTone.Light}>
                <h3
                    className="text-32 leading-none font-extrabold"
                    id="rows-steps"
                >
                    Zo werkt het
                </h3>
                <StepList
                    item={
                        <Enter effect={EntranceEffect.Card} render={<li />} />
                    }
                    steps={STEPS}
                />
            </Panel>
            <Panel>
                <h3
                    className="mb-space-24 text-32 leading-none font-extrabold"
                    id="rows-categories"
                >
                    Kies een categorie
                </h3>
                <CategoryCards
                    cards={CATEGORIES.map(({ count, Picture, title }) => ({
                        count,
                        photo: Picture && (
                            <span className={PHOTO}>
                                <Picture />
                            </span>
                        ),
                        title,
                        url: `#${title.toLowerCase()}`,
                    }))}
                    item={
                        <Enter effect={EntranceEffect.Rise} render={<li />} />
                    }
                    labelledBy="rows-categories"
                />
            </Panel>
        </Panels>
    );
};
