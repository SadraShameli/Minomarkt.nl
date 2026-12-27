import { askBeforeLeaving } from './rules/ask-before-leaving.ts';
import { borders } from './rules/borders.ts';

const plugin = {
    meta: { name: 'shop' },
    rules: {
        'ask-before-leaving': askBeforeLeaving,
        borders,
    },
};

export default plugin;
