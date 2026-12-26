import type { TelegramPart } from '../part.ts';
import { searchStock } from './voorraad.ts';

const part: TelegramPart = {
    command: { name: 'uit', open: searchStock },
};

export default part;
