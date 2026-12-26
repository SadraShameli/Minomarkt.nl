import { Bars } from '~/components/motion/bars';
import { CountUp } from '~/components/motion/count-up';
import { LINE_DRAWS, MARK_POPS } from '~/components/motion/details';
import { Digits } from '~/components/motion/digits';
import { Enter } from '~/components/motion/enter';
import { PhotoMark, PhotoOpens } from '~/components/motion/photo-opens';
import { Reveal, RevealPart } from '~/components/motion/reveal';
import { SplitTitle } from '~/components/motion/split-title';

const CARD =
    'flex flex-col gap-space-12 rounded-corner-28 bg-primary-100 p-space-24';
const PHOTO = 'block size-size-160 bg-primary-400 [--photo-corner:24px]';

const PHOTOS = [0, 1, 2] as const;

const REVEALS = [
    { movement: 'rise', time: 800 },
    { movement: 'deal', time: 600 },
    { movement: 'word', time: 900 },
    { movement: 'pop', time: 700 },
    { movement: 'dock', time: 900 },
    { movement: 'title', time: 1000 },
    { movement: 'lift', time: 1300 },
    { movement: 'iris', time: 1200 },
    { movement: 'unroll', time: 1000 },
    { movement: 'stretch', time: 1000 },
    { movement: 'aperture', time: 1000 },
    { movement: 'climb', time: 900 },
    { movement: 'twirl', time: 800 },
    { movement: 'today', time: 900 },
] as const;

export function DetailsExample() {
    return (
        <div className="flex flex-col gap-space-72">
            <Enter className="flex flex-wrap gap-space-24" effect="unroll">
                {PHOTOS.map((order) => (
                    <span className="relative" key={order}>
                        <PhotoOpens className={PHOTO} order={order} />
                        <PhotoMark
                            className="absolute end-2 top-2 rounded-pill bg-primary-700 px-space-12 text-white"
                            order={order}
                        >
                            {order + 1}×
                        </PhotoMark>
                    </span>
                ))}
            </Enter>
            <SplitTitle
                className="text-48 font-extrabold"
                render={<h3 />}
            >
                <CountUp>1.250</CountUp>
                punten gespaard
            </SplitTitle>
            <Enter className={CARD} effect="card">
                <p>
                    <CountUp>Je hebt 12 bestellingen gedaan</CountUp>
                </p>
                <p className="text-48 font-extrabold tabular-nums">
                    <Digits>17:45</Digits>
                </p>
                <Bars filled={3} total={4} />
                <span
                    className={`${MARK_POPS} size-size-32 rounded-pill bg-primary-700`}
                />
            </Enter>
            <Reveal className="flex flex-col gap-space-24">
                <RevealPart movement="rise" time={800}>
                    Een lijn die zichzelf tekent
                </RevealPart>
                <span
                    className={`${LINE_DRAWS} block h-px bg-primary-700`}
                />
            </Reveal>
            <ul className="flex flex-wrap gap-space-24">
                {REVEALS.map((moving) => (
                    <Reveal
                        className="rounded-corner-28 bg-primary-200 p-space-24"
                        key={moving.movement}
                        moving={moving}
                        render={<li />}
                    >
                        {moving.movement}
                    </Reveal>
                ))}
            </ul>
        </div>
    );
}
