import { Fragment } from 'react';

import { RevealMovement } from '~/components/motion/details';
import { RevealPart } from '~/components/motion/reveal';

const TIME = 900;
const STEP = 90;
const LAST_STEP = 5;

interface WordsProps {
    readonly children: string;
    readonly wait?: number;
}

export function Words({ children, wait = 0 }: WordsProps) {
    return children.split(' ').map((word, place) => (
        <Fragment key={place}>
            {place > 0 && ' '}
            <span className="inline-block [clip-path:inset(-0.14em_-0.1em_-0.22em)]">
                <RevealPart
                    className="inline-block"
                    movement={RevealMovement.Word}
                    render={<span />}
                    time={TIME}
                    wait={wait + Math.min(place, LAST_STEP) * STEP}
                >
                    {word}
                </RevealPart>
            </span>
        </Fragment>
    ));
}
