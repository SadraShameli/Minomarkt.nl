import type { ComponentType } from 'react';

import { AccountBurger } from './account-burger';
import { AccountPhone } from './account-phone';
import { AccountPizza } from './account-pizza';
import { Ayran } from './ayran';
import { Bag } from './bag';
import { Basket } from './basket';
import { Birthday } from './birthday';
import { Burger } from './burger';
import { Butcher } from './butcher';
import { Calendar } from './calendar';
import { Calzone } from './calzone';
import { Can } from './can';
import { Card } from './card';
import { Chat } from './chat';
import { Cloche } from './cloche';
import { Clock } from './clock';
import { Coin } from './coin';
import { Coins } from './coins';
import { Cookie } from './cookie';
import { CookieStacks } from './cookie-stacks';
import { Dinner } from './dinner';
import { DishBaklava } from './dish-baklava';
import { DishPizza } from './dish-pizza';
import { DishPlatter } from './dish-platter';
import { DishWrap } from './dish-wrap';
import { Dome } from './dome';
import type { DrawingProps } from './drawing';
import { EmptyPlate } from './empty-plate';
import { Envelope } from './envelope';
import { FilledBag } from './filled-bag';
import { Fries } from './fries';
import { Gathering } from './gathering';
import { Grill } from './grill';
import { Groceries } from './groceries';
import { Heart } from './heart';
import { HeartPizza } from './heart-pizza';
import { House } from './house';
import { Kapsalon } from './kapsalon';
import { Kumpir } from './kumpir';
import { Lock } from './lock';
import { Loupe } from './loupe';
import { Magnifier } from './magnifier';
import { MagnifierShine } from './magnifier-shine';
import { Megaphone } from './megaphone';
import { MenuScreen } from './menu-screen';
import { MissingBaklava } from './missing-baklava';
import { MissingPizza } from './missing-pizza';
import { MissingTurkishPizza } from './missing-turkish-pizza';
import { MovementName } from './motions';
import { Nuggets } from './nuggets';
import { OrderBag } from './order-bag';
import { OrderBagBack } from './order-bag-back';
import { OrderBagFront } from './order-bag-front';
import { Parcel } from './parcel';
import { Phone } from './phone';
import { Pizza } from './pizza';
import { Plate } from './plate';
import { Platter } from './platter';
import { Receiver } from './receiver';
import { Review } from './review';
import { ReviewDone } from './review-done';
import { ReviewFailed } from './review-failed';
import { Route } from './route';
import { Salad } from './salad';
import { Streets } from './streets';
import { Takeaway } from './takeaway';
import { TurkishPizza } from './turkish-pizza';
import { Wheat } from './wheat';
import { WholeCookie } from './whole-cookie';
import { Wings } from './wings';
import { Wrap } from './wrap';

export const DrawingName = {
    Bag: 'bag',
    Basket: 'basket',
    Birthday: 'birthday',
    Burger: 'burger',
    Butcher: 'butcher',
    Calendar: 'calendar',
    Chat: 'chat',
    Cloche: 'cloche',
    Clock: 'clock',
    Coins: 'coins',
    Cookie: 'cookie',
    CookieStacks: 'cookie-stacks',
    Dinner: 'dinner',
    Dome: 'dome',
    FilledBag: 'filled-bag',
    Gathering: 'gathering',
    Grill: 'grill',
    Groceries: 'groceries',
    Lock: 'lock',
    Loupe: 'loupe',
    Magnifier: 'magnifier',
    MagnifierShine: 'magnifier-shine',
    Megaphone: 'megaphone',
    MenuScreen: 'menu-screen',
    OrderBag: 'order-bag',
    OrderBagBack: 'order-bag-back',
    OrderBagFront: 'order-bag-front',
    Parcel: 'parcel',
    Phone: 'phone',
    Pizza: 'pizza',
    Platter: 'platter',
    Receiver: 'receiver',
    Review: 'review',
    ReviewDone: 'review-done',
    ReviewFailed: 'review-failed',
    Route: 'route',
    Streets: 'streets',
    Takeaway: 'takeaway',
    Wheat: 'wheat',
    WholeCookie: 'whole-cookie',
    Wrap: 'wrap',
    AccountBurger: 'account-burger',
    Card: 'card',
    Coin: 'coin',
    Envelope: 'envelope',
    Heart: 'heart',
    HeartPizza: 'heart-pizza',
    House: 'house',
    AccountPhone: 'account-phone',
    AccountPizza: 'account-pizza',
    Plate: 'plate',
    Ayran: 'ayran',
    DishBaklava: 'dish-baklava',
    Calzone: 'calzone',
    Can: 'can',
    EmptyPlate: 'empty-plate',
    Fries: 'fries',
    Kapsalon: 'kapsalon',
    Kumpir: 'kumpir',
    Nuggets: 'nuggets',
    DishPizza: 'dish-pizza',
    DishPlatter: 'dish-platter',
    Salad: 'salad',
    TurkishPizza: 'turkish-pizza',
    Wings: 'wings',
    DishWrap: 'dish-wrap',
    MissingBaklava: 'missing-baklava',
    MissingPizza: 'missing-pizza',
    MissingTurkishPizza: 'missing-turkish-pizza',
} as const;

export type DrawingName = (typeof DrawingName)[keyof typeof DrawingName];

interface ListedDrawing {
    readonly label: string;
    readonly movement: MovementName | null;
    readonly Picture: ComponentType<DrawingProps>;
}

export const DRAWINGS: Readonly<Record<DrawingName, ListedDrawing>> = {
    [DrawingName.Bag]: {
        label: 'Tas',
        movement: MovementName.Bag,
        Picture: Bag,
    },
    [DrawingName.Basket]: {
        label: 'Winkelmand',
        movement: null,
        Picture: Basket,
    },
    [DrawingName.Birthday]: {
        label: 'Verjaardag',
        movement: MovementName.Birthday,
        Picture: Birthday,
    },
    [DrawingName.Burger]: {
        label: 'Burger',
        movement: MovementName.StackedBurger,
        Picture: Burger,
    },
    [DrawingName.Butcher]: {
        label: 'Vlees',
        movement: MovementName.Butcher,
        Picture: Butcher,
    },
    [DrawingName.Calendar]: {
        label: 'Kalender',
        movement: MovementName.Calendar,
        Picture: Calendar,
    },
    [DrawingName.Chat]: {
        label: 'Gesprek',
        movement: MovementName.Chat,
        Picture: Chat,
    },
    [DrawingName.Cloche]: {
        label: 'Stolp',
        movement: MovementName.Cloche,
        Picture: Cloche,
    },
    [DrawingName.Clock]: {
        label: 'Klok',
        movement: MovementName.Clock,
        Picture: Clock,
    },
    [DrawingName.Coins]: {
        label: 'Munten',
        movement: MovementName.Coins,
        Picture: Coins,
    },
    [DrawingName.Cookie]: {
        label: 'Koekje',
        movement: MovementName.Cookie,
        Picture: Cookie,
    },
    [DrawingName.CookieStacks]: {
        label: 'Stapels koekjes',
        movement: null,
        Picture: CookieStacks,
    },
    [DrawingName.Dinner]: {
        label: 'Gedekte tafel',
        movement: MovementName.Dinner,
        Picture: Dinner,
    },
    [DrawingName.Dome]: {
        label: 'Losse stolp',
        movement: null,
        Picture: Dome,
    },
    [DrawingName.FilledBag]: {
        label: 'Gevulde tas',
        movement: MovementName.Takeaway,
        Picture: FilledBag,
    },
    [DrawingName.Gathering]: {
        label: 'Groep mensen',
        movement: MovementName.Gathering,
        Picture: Gathering,
    },
    [DrawingName.Grill]: {
        label: 'Grill',
        movement: MovementName.Grill,
        Picture: Grill,
    },
    [DrawingName.Groceries]: {
        label: 'Boodschappen',
        movement: MovementName.Groceries,
        Picture: Groceries,
    },
    [DrawingName.Lock]: {
        label: 'Slot',
        movement: MovementName.Lock,
        Picture: Lock,
    },
    [DrawingName.Loupe]: {
        label: 'Loep met gerecht',
        movement: null,
        Picture: Loupe,
    },
    [DrawingName.Magnifier]: {
        label: 'Vergrootglas',
        movement: null,
        Picture: Magnifier,
    },
    [DrawingName.MagnifierShine]: {
        label: 'Glans van het vergrootglas',
        movement: null,
        Picture: MagnifierShine,
    },
    [DrawingName.Megaphone]: {
        label: 'Megafoon',
        movement: null,
        Picture: Megaphone,
    },
    [DrawingName.MenuScreen]: {
        label: 'Menuscherm',
        movement: MovementName.MenuScreen,
        Picture: MenuScreen,
    },
    [DrawingName.OrderBag]: {
        label: 'Besteltas',
        movement: MovementName.ServedDish,
        Picture: OrderBag,
    },
    [DrawingName.OrderBagBack]: {
        label: 'Besteltas, achterkant',
        movement: null,
        Picture: OrderBagBack,
    },
    [DrawingName.OrderBagFront]: {
        label: 'Besteltas, voorkant',
        movement: null,
        Picture: OrderBagFront,
    },
    [DrawingName.Parcel]: {
        label: 'Pakket',
        movement: MovementName.Parcel,
        Picture: Parcel,
    },
    [DrawingName.Phone]: {
        label: 'Telefoon',
        movement: MovementName.Phone,
        Picture: Phone,
    },
    [DrawingName.Pizza]: {
        label: 'Pizza met losse punt',
        movement: MovementName.CutPizza,
        Picture: Pizza,
    },
    [DrawingName.Platter]: {
        label: 'Schotel van boven',
        movement: MovementName.Platter,
        Picture: Platter,
    },
    [DrawingName.Receiver]: {
        label: 'Telefoonhoorn',
        movement: MovementName.Receiver,
        Picture: Receiver,
    },
    [DrawingName.Review]: {
        label: 'Beoordeling',
        movement: MovementName.Review,
        Picture: Review,
    },
    [DrawingName.ReviewDone]: {
        label: 'Beoordeling geplaatst',
        movement: MovementName.Review,
        Picture: ReviewDone,
    },
    [DrawingName.ReviewFailed]: {
        label: 'Beoordeling mislukt',
        movement: MovementName.Review,
        Picture: ReviewFailed,
    },
    [DrawingName.Route]: {
        label: 'Route',
        movement: MovementName.Route,
        Picture: Route,
    },
    [DrawingName.Streets]: {
        label: 'Stratenkaart',
        movement: null,
        Picture: Streets,
    },
    [DrawingName.Takeaway]: {
        label: 'Afhaaltas',
        movement: MovementName.Takeaway,
        Picture: Takeaway,
    },
    [DrawingName.Wheat]: {
        label: 'Tarwe',
        movement: MovementName.Wheat,
        Picture: Wheat,
    },
    [DrawingName.WholeCookie]: {
        label: 'Heel koekje',
        movement: null,
        Picture: WholeCookie,
    },
    [DrawingName.Wrap]: {
        label: 'Wrap',
        movement: MovementName.Wrap,
        Picture: Wrap,
    },
    [DrawingName.AccountBurger]: {
        label: 'Burger in lagen',
        movement: MovementName.Burger,
        Picture: AccountBurger,
    },
    [DrawingName.Card]: {
        label: 'Pasje',
        movement: MovementName.Card,
        Picture: Card,
    },
    [DrawingName.Coin]: {
        label: 'Spaarmunt',
        movement: MovementName.Coin,
        Picture: Coin,
    },
    [DrawingName.Envelope]: {
        label: 'Envelop',
        movement: MovementName.Envelope,
        Picture: Envelope,
    },
    [DrawingName.Heart]: {
        label: 'Hart',
        movement: MovementName.Heart,
        Picture: Heart,
    },
    [DrawingName.HeartPizza]: {
        label: 'Pizza in hartvorm',
        movement: MovementName.HeartPizza,
        Picture: HeartPizza,
    },
    [DrawingName.House]: {
        label: 'Huis',
        movement: MovementName.House,
        Picture: House,
    },
    [DrawingName.AccountPhone]: {
        label: 'Donkere telefoon',
        movement: MovementName.Phone,
        Picture: AccountPhone,
    },
    [DrawingName.AccountPizza]: {
        label: 'Pizza van boven',
        movement: MovementName.Pizza,
        Picture: AccountPizza,
    },
    [DrawingName.Plate]: {
        label: 'Bord met bestek',
        movement: MovementName.Plate,
        Picture: Plate,
    },
    [DrawingName.Ayran]: {
        label: 'Ayran',
        movement: MovementName.ServedDish,
        Picture: Ayran,
    },
    [DrawingName.DishBaklava]: {
        label: 'Baklava',
        movement: MovementName.ServedDish,
        Picture: DishBaklava,
    },
    [DrawingName.Calzone]: {
        label: 'Calzone',
        movement: MovementName.ServedDish,
        Picture: Calzone,
    },
    [DrawingName.Can]: {
        label: 'Blikje',
        movement: MovementName.ServedDish,
        Picture: Can,
    },
    [DrawingName.EmptyPlate]: {
        label: 'Leeg bord',
        movement: MovementName.ServedDish,
        Picture: EmptyPlate,
    },
    [DrawingName.Fries]: {
        label: 'Patat',
        movement: MovementName.ServedDish,
        Picture: Fries,
    },
    [DrawingName.Kapsalon]: {
        label: 'Kapsalon',
        movement: MovementName.ServedDish,
        Picture: Kapsalon,
    },
    [DrawingName.Kumpir]: {
        label: 'Kumpir',
        movement: MovementName.ServedDish,
        Picture: Kumpir,
    },
    [DrawingName.Nuggets]: {
        label: 'Kipnuggets',
        movement: MovementName.ServedDish,
        Picture: Nuggets,
    },
    [DrawingName.DishPizza]: {
        label: 'Ronde pizza',
        movement: MovementName.RoundDish,
        Picture: DishPizza,
    },
    [DrawingName.DishPlatter]: {
        label: 'Schotel',
        movement: MovementName.ServedDish,
        Picture: DishPlatter,
    },
    [DrawingName.Salad]: {
        label: 'Salade',
        movement: MovementName.ServedDish,
        Picture: Salad,
    },
    [DrawingName.TurkishPizza]: {
        label: 'Turkse pizza',
        movement: MovementName.RoundDish,
        Picture: TurkishPizza,
    },
    [DrawingName.Wings]: {
        label: 'Kipvleugels',
        movement: MovementName.ServedDish,
        Picture: Wings,
    },
    [DrawingName.DishWrap]: {
        label: 'Broodje of wrap',
        movement: MovementName.ServedDish,
        Picture: DishWrap,
    },
    [DrawingName.MissingBaklava]: {
        label: 'Grote baklava',
        movement: null,
        Picture: MissingBaklava,
    },
    [DrawingName.MissingPizza]: {
        label: 'Grote pizza',
        movement: null,
        Picture: MissingPizza,
    },
    [DrawingName.MissingTurkishPizza]: {
        label: 'Grote Turkse pizza',
        movement: null,
        Picture: MissingTurkishPizza,
    },
};
