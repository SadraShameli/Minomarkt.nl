import type { Drawing } from './drawing';

import { bag } from './bag';
import { birthday } from './birthday';
import { burger } from './burger';
import { butcher } from './butcher';
import { calendar } from './calendar';
import { card } from './card';
import { chat } from './chat';
import { cloche } from './cloche';
import { clock } from './clock';
import { coin } from './coin';
import { coins } from './coins';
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
import { menuScreen } from './menu-screen';
import { parcel } from './parcel';
import { phone } from './phone';
import { pizza } from './pizza';
import { plate } from './plate';
import { pointsPizza } from './points-pizza';
import { receiver } from './receiver';
import { review } from './review';
import { route } from './route';
import { roundDish, servedDish } from './served-dish';
import { stackedBurger } from './stacked-burger';
import { takeaway } from './takeaway';
import { wheat } from './wheat';
import { wrap } from './wrap';

export enum DrawingName {
    Bag = 'bag',
    Birthday = 'birthday',
    Burger = 'burger',
    Butcher = 'butcher',
    Calendar = 'calendar',
    Card = 'card',
    Chat = 'chat',
    Cloche = 'cloche',
    Clock = 'clock',
    Coin = 'coin',
    Coins = 'coins',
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
    MenuScreen = 'menu-screen',
    Parcel = 'parcel',
    Phone = 'phone',
    Pizza = 'pizza',
    Plate = 'plate',
    Platter = 'platter',
    PointsPizza = 'points-pizza',
    RoundDish = 'round-dish',
    Receiver = 'receiver',
    Review = 'review',
    Route = 'route',
    ServedDish = 'served-dish',
    StackedBurger = 'stacked-burger',
    Takeaway = 'takeaway',
    Wheat = 'wheat',
    Wrap = 'wrap',
}

export const DRAWINGS: Readonly<Record<DrawingName, Drawing>> = {
    [DrawingName.Bag]: bag,
    [DrawingName.Birthday]: birthday,
    [DrawingName.Burger]: burger,
    [DrawingName.Butcher]: butcher,
    [DrawingName.Calendar]: calendar,
    [DrawingName.Card]: card,
    [DrawingName.Chat]: chat,
    [DrawingName.Cloche]: cloche,
    [DrawingName.Clock]: clock,
    [DrawingName.Coin]: coin,
    [DrawingName.Coins]: coins,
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
    [DrawingName.MenuScreen]: menuScreen,
    [DrawingName.Parcel]: parcel,
    [DrawingName.Phone]: phone,
    [DrawingName.Pizza]: pizza,
    [DrawingName.Plate]: plate,
    [DrawingName.Platter]: pizza,
    [DrawingName.PointsPizza]: pointsPizza,
    [DrawingName.RoundDish]: roundDish,
    [DrawingName.Receiver]: receiver,
    [DrawingName.Review]: review,
    [DrawingName.Route]: route,
    [DrawingName.ServedDish]: servedDish,
    [DrawingName.StackedBurger]: stackedBurger,
    [DrawingName.Takeaway]: takeaway,
    [DrawingName.Wheat]: wheat,
    [DrawingName.Wrap]: wrap,
};
