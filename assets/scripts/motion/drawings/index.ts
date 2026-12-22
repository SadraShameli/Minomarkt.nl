import { bag } from './bag';
import { burger } from './burger';
import { card } from './card';
import { coin } from './coin';
import { envelope } from './envelope';
import { grill } from './grill';
import { heart } from './heart';
import { heartPizza } from './heart-pizza';
import { house } from './house';
import { phone } from './phone';
import { pizza } from './pizza';
import { plate } from './plate';
import { pointsPizza } from './points-pizza';
import { wrap } from './wrap';

export enum DrawingName {
    Bag = 'bag',
    Burger = 'burger',
    Card = 'card',
    Coin = 'coin',
    Envelope = 'envelope',
    Grill = 'grill',
    Heart = 'heart',
    HeartPizza = 'heart-pizza',
    House = 'house',
    Phone = 'phone',
    Pizza = 'pizza',
    Plate = 'plate',
    PointsPizza = 'points-pizza',
    Wrap = 'wrap',
}

export type Drawing = (
    svg: SVGSVGElement,
    delay: number,
    isLooping: boolean,
) => Animation | readonly Animation[];

export const DRAWINGS: Readonly<Record<DrawingName, Drawing>> = {
    [DrawingName.Bag]: bag,
    [DrawingName.Burger]: burger,
    [DrawingName.Card]: card,
    [DrawingName.Coin]: coin,
    [DrawingName.Envelope]: envelope,
    [DrawingName.Grill]: grill,
    [DrawingName.Heart]: heart,
    [DrawingName.HeartPizza]: heartPizza,
    [DrawingName.House]: house,
    [DrawingName.Phone]: phone,
    [DrawingName.Pizza]: pizza,
    [DrawingName.Plate]: plate,
    [DrawingName.PointsPizza]: pointsPizza,
    [DrawingName.Wrap]: wrap,
};
