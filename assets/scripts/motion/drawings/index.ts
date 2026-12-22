import type { Drawing } from './drawing';

import { bag } from './bag';
import { birthday } from './birthday';
import { burger } from './burger';
import { butcher } from './butcher';
import { card } from './card';
import { clock } from './clock';
import { coin } from './coin';
import { cookie } from './cookie';
import { cutPizza } from './cut-pizza';
import { envelope } from './envelope';
import { gathering } from './gathering';
import { grill } from './grill';
import { groceries } from './groceries';
import { heart } from './heart';
import { heartPizza } from './heart-pizza';
import { house } from './house';
import { lock } from './lock';
import { parcel } from './parcel';
import { phone } from './phone';
import { pizza } from './pizza';
import { plate } from './plate';
import { pointsPizza } from './points-pizza';
import { stackedBurger } from './stacked-burger';
import { wrap } from './wrap';

export enum DrawingName {
    Bag = 'bag',
    Birthday = 'birthday',
    Burger = 'burger',
    Butcher = 'butcher',
    Card = 'card',
    Clock = 'clock',
    Coin = 'coin',
    Cookie = 'cookie',
    CutPizza = 'cut-pizza',
    Dinner = 'dinner',
    Envelope = 'envelope',
    Gathering = 'gathering',
    Grill = 'grill',
    Groceries = 'groceries',
    Heart = 'heart',
    HeartPizza = 'heart-pizza',
    House = 'house',
    Lock = 'lock',
    Parcel = 'parcel',
    Phone = 'phone',
    Pizza = 'pizza',
    Plate = 'plate',
    PointsPizza = 'points-pizza',
    StackedBurger = 'stacked-burger',
    Wrap = 'wrap',
}

export const DRAWINGS: Readonly<Record<DrawingName, Drawing>> = {
    [DrawingName.Bag]: bag,
    [DrawingName.Birthday]: birthday,
    [DrawingName.Burger]: burger,
    [DrawingName.Butcher]: butcher,
    [DrawingName.Card]: card,
    [DrawingName.Clock]: clock,
    [DrawingName.Coin]: coin,
    [DrawingName.Cookie]: cookie,
    [DrawingName.CutPizza]: cutPizza,
    [DrawingName.Dinner]: plate,
    [DrawingName.Envelope]: envelope,
    [DrawingName.Gathering]: gathering,
    [DrawingName.Grill]: grill,
    [DrawingName.Groceries]: groceries,
    [DrawingName.Heart]: heart,
    [DrawingName.HeartPizza]: heartPizza,
    [DrawingName.House]: house,
    [DrawingName.Lock]: lock,
    [DrawingName.Parcel]: parcel,
    [DrawingName.Phone]: phone,
    [DrawingName.Pizza]: pizza,
    [DrawingName.Plate]: plate,
    [DrawingName.PointsPizza]: pointsPizza,
    [DrawingName.StackedBurger]: stackedBurger,
    [DrawingName.Wrap]: wrap,
};
