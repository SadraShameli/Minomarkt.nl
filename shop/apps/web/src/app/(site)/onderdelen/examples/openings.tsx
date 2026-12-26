import type { Example } from '../example-list';

import { DishPizza } from '~/components/drawings/dish-pizza';
import { DishWrap } from '~/components/drawings/dish-wrap';
import { Fries } from '~/components/drawings/fries';
import { Platter } from '~/components/drawings/platter';
import { TurningDrawing } from '~/components/drawings/turning-drawing';
import { Reveal } from '~/components/motion/reveal';
import { ArrowLink } from '~/components/page/arrow-link';
import { PageActions } from '~/components/page/page-actions';
import {
    OpeningLayout,
    PageOpening,
    PhotoCollage,
} from '~/components/page/page-opening';
import { Panel, Panels, PanelTone } from '~/components/page/panels';
import { Parts } from '~/components/page/parts';
import { Words } from '~/components/page/words';
import { Button } from '~/components/ui/button';

const HERE = '#openings';

const PAGE = '-mx-gutter isolate';
const PHOTO =
    'absolute inset-0 grid place-items-center bg-primary-400 [&>svg]:h-3/4 [&>svg]:w-auto';

const ACTIONS = [
    { title: 'Bekijk ons menu', url: HERE },
    { isText: true, title: 'Plan je route', url: HERE },
] as const;

function trailTo(title: string) {
    return [{ title: 'Home', url: '/' }, { title }];
}

function StorePage() {
    return (
        <Panels className={PAGE}>
            <PageOpening
                actions={ACTIONS}
                introduction={['Winkel: vandaag open van 12:00 tot 21:00']}
                layout={OpeningLayout.Framed}
                photo={
                    <div className={PHOTO}>
                        <DishPizza />
                    </div>
                }
                text="Verse groente, brood uit eigen oven en alles voor de grill."
                title="Onze winkel"
                trail={trailTo('Winkel')}
            />
            <Panel>
                <Reveal
                    className="text-32 font-extrabold"
                    render={<h3 />}
                >
                    <Words>Vers van de markt</Words>
                </Reveal>
                <Parts parts={['4 min lezen', '9 januari 2027', 'Recept']} />
                <ArrowLink
                    isBack
                    link={{ title: 'Alle artikelen', url: HERE }}
                />
            </Panel>
        </Panels>
    );
}

function ContactPage() {
    return (
        <Panels className={PAGE}>
            <PageOpening
                after={() => (
                    <PageActions
                        actions={ACTIONS}
                        className="mt-3.5 short:mt-[11px] desktop:col-span-full desktop:mt-5 lowest:mt-0.5"
                    />
                )}
                className="min-h-0 desktop:min-h-0 desktop:pb-9 low:pb-6 lowest:pb-3 desktop:[&>[data-slot=opening-content]]:grid desktop:[&>[data-slot=opening-content]]:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] desktop:[&>[data-slot=opening-content]]:items-start desktop:[&>[data-slot=opening-content]]:gap-x-16 desktop:[&>[data-slot=opening-content]>nav]:col-span-full"
                introduction={['Afhalen: nu open tot 21:00']}
                layout={OpeningLayout.Plain}
                text="Bel, mail of kom langs. We helpen je graag."
                title="Contact"
                tone={PanelTone.Warm}
                trail={trailTo('Contact')}
            />
            <Panel tone={PanelTone.Light}>Vragen en antwoorden</Panel>
            <Panel tone={PanelTone.Sand}>Laatste deel van de pagina</Panel>
        </Panels>
    );
}

function CateringPage() {
    return (
        <Panels className={PAGE}>
            <PageOpening
                actions={[{ title: 'Vraag een prijs aan', url: HERE }]}
                bottom={
                    <div className="flex flex-wrap items-end gap-4 desktop:rounded-[36px] desktop:bg-white desktop:p-9">
                        <Button className="max-desktop:w-full">
                            Begin met je aanvraag
                        </Button>
                    </div>
                }
                layout={OpeningLayout.Split}
                picture={
                    <TurningDrawing className="mx-auto w-[min(60vw,300px)] desktop:absolute desktop:top-[104px] desktop:right-gutter desktop:w-[min(42vw,640px,100svh-346px)]">
                        <Platter />
                    </TurningDrawing>
                }
                text="Schotels van de grill voor elk feest, warm bij je aan tafel."
                title="Catering voor 25 personen"
                trail={trailTo('Catering')}
            />
        </Panels>
    );
}

function MenuPage() {
    return (
        <Panels className={PAGE}>
            <PageOpening
                layout={OpeningLayout.Collage}
                picture={
                    <PhotoCollage
                        photos={[DishPizza, DishWrap, Fries].map((Dish) => (
                            <span className={PHOTO} key={Dish.name}>
                                <Dish />
                            </span>
                        ))}
                    />
                }
                text="Alles van de grill, uit de oven en uit de koeling."
                title="Menukaart"
                tone={PanelTone.Dark}
                trail={trailTo('Menu')}
            />
        </Panels>
    );
}

export const OpeningsExample: Example = function OpeningsExample() {
    return (
        <div className="flex flex-col gap-space-48">
            <StorePage />
            <ContactPage />
            <CateringPage />
            <MenuPage />
        </div>
    );
};
