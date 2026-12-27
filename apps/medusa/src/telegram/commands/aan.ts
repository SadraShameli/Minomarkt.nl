import type { TelegramPart } from '../part.ts';
import { searchStock } from './voorraad.ts';

const part: TelegramPart = {
    command: { name: 'aan', open: searchStock },
};

export default part;
