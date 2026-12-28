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
import { dinner } from './dinner';
import { envelope } from './envelope';
import { gathering } from './gathering';
import { grill } from './grill';
import { groceries } from './groceries';
import { heart } from './heart';
import { heartPizza } from './heart-pizza';
import { house } from './house';
import { lock } from './lock';
import { menuScreen } from './menu-screen';
import type { Movement } from './movement';
import { parcel } from './parcel';
import { phone } from './phone';
import { pizza } from './pizza';
import { plate } from './plate';
import { platter } from './platter';
import { pointsPizza } from './points-pizza';
import { receiver } from './receiver';
import { review } from './review';
import { roundDish } from './round-dish';
import { route } from './route';
import { servedDish } from './served-dish';
import { stackedBurger } from './stacked-burger';
import { takeaway } from './takeaway';
import { wheat } from './wheat';
import { wrap } from './wrap';

export type { Movement } from './movement';

export const MovementName = {
    Bag: 'bag',
    Birthday: 'birthday',
    Burger: 'burger',
    Butcher: 'butcher',
    Calendar: 'calendar',
    Card: 'card',
    Chat: 'chat',
    Cloche: 'cloche',
    Clock: 'clock',
    Coin: 'coin',
    Coins: 'coins',
    Cookie: 'cookie',
    CutPizza: 'cut-pizza',
    Dinner: 'dinner',
    Envelope: 'envelope',
    Gathering: 'gathering',
    Grill: 'grill',
    Groceries: 'groceries',
    Heart: 'heart',
    HeartPizza: 'heart-pizza',
    House: 'house',
    Lock: 'lock',
    MenuScreen: 'menu-screen',
    Parcel: 'parcel',
    Phone: 'phone',
    Pizza: 'pizza',
    Plate: 'plate',
    Platter: 'platter',
    PointsPizza: 'points-pizza',
    Receiver: 'receiver',
    Review: 'review',
    RoundDish: 'round-dish',
    Route: 'route',
    ServedDish: 'served-dish',
    StackedBurger: 'stacked-burger',
    Takeaway: 'takeaway',
    Wheat: 'wheat',
    Wrap: 'wrap',
} as const;

export type MovementName = (typeof MovementName)[keyof typeof MovementName];

export const MOVEMENTS: Readonly<Record<MovementName, Movement>> = {
    [MovementName.Bag]: bag,
    [MovementName.Birthday]: birthday,
    [MovementName.Burger]: burger,
    [MovementName.Butcher]: butcher,
    [MovementName.Calendar]: calendar,
    [MovementName.Card]: card,
    [MovementName.Chat]: chat,
    [MovementName.Cloche]: cloche,
    [MovementName.Clock]: clock,
    [MovementName.Coin]: coin,
    [MovementName.Coins]: coins,
    [MovementName.Cookie]: cookie,
    [MovementName.CutPizza]: cutPizza,
    [MovementName.Dinner]: dinner,
    [MovementName.Envelope]: envelope,
    [MovementName.Gathering]: gathering,
    [MovementName.Grill]: grill,
    [MovementName.Groceries]: groceries,
    [MovementName.Heart]: heart,
    [MovementName.HeartPizza]: heartPizza,
    [MovementName.House]: house,
    [MovementName.Lock]: lock,
    [MovementName.MenuScreen]: menuScreen,
    [MovementName.Parcel]: parcel,
    [MovementName.Phone]: phone,
    [MovementName.Pizza]: pizza,
    [MovementName.Plate]: plate,
    [MovementName.Platter]: platter,
    [MovementName.PointsPizza]: pointsPizza,
    [MovementName.Receiver]: receiver,
    [MovementName.Review]: review,
    [MovementName.RoundDish]: roundDish,
    [MovementName.Route]: route,
    [MovementName.ServedDish]: servedDish,
    [MovementName.StackedBurger]: stackedBurger,
    [MovementName.Takeaway]: takeaway,
    [MovementName.Wheat]: wheat,
    [MovementName.Wrap]: wrap,
};
