import type { ContentBlock } from '~/server/content';

import { figuresOf, numberText } from './figures-of';

const STARS = [0, 1, 2, 3, 4];
const STAR_LEFT = 2.33;
const STAR_WIDTH = 35.34;

export interface GoogleRating {
    readonly label: string;
    readonly starWidths: readonly number[];
}

export function googleRating(block: ContentBlock): GoogleRating | null {
    const figure = figuresOf(block).find(({ text }) =>
        text.toLowerCase().includes('google'),
    );
    return figure === undefined
        ? null
        : {
              label: `${numberText(figure.number)} ${figure.text}`,
              starWidths: STARS.map((star) => {
                  const filled = Math.min(
                      1,
                      Math.max(0, figure.number - star),
                  );
                  return Number((STAR_LEFT + STAR_WIDTH * filled).toFixed(2));
              }),
          };
}
