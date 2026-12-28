import type { ReactElement } from 'react';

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
import { DrawingName } from './names';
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

export { DrawingName } from './names';

interface ListedDrawing {
    readonly label: string;
    readonly movement: MovementName | null;
    readonly picture: ReactElement;
}

export const DRAWINGS: Readonly<Record<DrawingName, ListedDrawing>> = {
    [DrawingName.Bag]: {
        label: 'Tas',
        movement: MovementName.Bag,
        picture: <Bag />,
    },
    [DrawingName.Basket]: {
        label: 'Winkelmand',
        movement: null,
        picture: <Basket />,
    },
    [DrawingName.Birthday]: {
        label: 'Verjaardag',
        movement: MovementName.Birthday,
        picture: <Birthday />,
    },
    [DrawingName.Burger]: {
        label: 'Burger',
        movement: MovementName.StackedBurger,
        picture: <Burger />,
    },
    [DrawingName.Butcher]: {
        label: 'Vlees',
        movement: MovementName.Butcher,
        picture: <Butcher />,
    },
    [DrawingName.Calendar]: {
        label: 'Kalender',
        movement: MovementName.Calendar,
        picture: <Calendar />,
    },
    [DrawingName.Chat]: {
        label: 'Gesprek',
        movement: MovementName.Chat,
        picture: <Chat />,
    },
    [DrawingName.Cloche]: {
        label: 'Stolp',
        movement: MovementName.Cloche,
        picture: <Cloche />,
    },
    [DrawingName.Clock]: {
        label: 'Klok',
        movement: MovementName.Clock,
        picture: <Clock />,
    },
    [DrawingName.Coins]: {
        label: 'Munten',
        movement: MovementName.Coins,
        picture: <Coins />,
    },
    [DrawingName.Cookie]: {
        label: 'Koekje',
        movement: MovementName.Cookie,
        picture: <Cookie />,
    },
    [DrawingName.CookieStacks]: {
        label: 'Stapels koekjes',
        movement: null,
        picture: <CookieStacks />,
    },
    [DrawingName.Dinner]: {
        label: 'Gedekte tafel',
        movement: MovementName.Dinner,
        picture: <Dinner />,
    },
    [DrawingName.Dome]: {
        label: 'Losse stolp',
        movement: null,
        picture: <Dome />,
    },
    [DrawingName.FilledBag]: {
        label: 'Gevulde tas',
        movement: MovementName.Takeaway,
        picture: <FilledBag />,
    },
    [DrawingName.Gathering]: {
        label: 'Groep mensen',
        movement: MovementName.Gathering,
        picture: <Gathering />,
    },
    [DrawingName.Grill]: {
        label: 'Grill',
        movement: MovementName.Grill,
        picture: <Grill />,
    },
    [DrawingName.Groceries]: {
        label: 'Boodschappen',
        movement: MovementName.Groceries,
        picture: <Groceries />,
    },
    [DrawingName.Lock]: {
        label: 'Slot',
        movement: MovementName.Lock,
        picture: <Lock />,
    },
    [DrawingName.Loupe]: {
        label: 'Loep met gerecht',
        movement: null,
        picture: <Loupe />,
    },
    [DrawingName.Magnifier]: {
        label: 'Vergrootglas',
        movement: null,
        picture: <Magnifier />,
    },
    [DrawingName.MagnifierShine]: {
        label: 'Glans van het vergrootglas',
        movement: null,
        picture: <MagnifierShine />,
    },
    [DrawingName.Megaphone]: {
        label: 'Megafoon',
        movement: null,
        picture: <Megaphone />,
    },
    [DrawingName.MenuScreen]: {
        label: 'Menuscherm',
        movement: MovementName.MenuScreen,
        picture: <MenuScreen />,
    },
    [DrawingName.OrderBag]: {
        label: 'Besteltas',
        movement: MovementName.ServedDish,
        picture: <OrderBag />,
    },
    [DrawingName.OrderBagBack]: {
        label: 'Besteltas, achterkant',
        movement: null,
        picture: <OrderBagBack />,
    },
    [DrawingName.OrderBagFront]: {
        label: 'Besteltas, voorkant',
        movement: null,
        picture: <OrderBagFront />,
    },
    [DrawingName.Parcel]: {
        label: 'Pakket',
        movement: MovementName.Parcel,
        picture: <Parcel />,
    },
    [DrawingName.Phone]: {
        label: 'Telefoon',
        movement: MovementName.Phone,
        picture: <Phone />,
    },
    [DrawingName.Pizza]: {
        label: 'Pizza met losse punt',
        movement: MovementName.CutPizza,
        picture: <Pizza />,
    },
    [DrawingName.Platter]: {
        label: 'Schotel van boven',
        movement: MovementName.Platter,
        picture: <Platter />,
    },
    [DrawingName.Receiver]: {
        label: 'Telefoonhoorn',
        movement: MovementName.Receiver,
        picture: <Receiver />,
    },
    [DrawingName.Review]: {
        label: 'Beoordeling',
        movement: MovementName.Review,
        picture: <Review />,
    },
    [DrawingName.ReviewDone]: {
        label: 'Beoordeling geplaatst',
        movement: MovementName.Review,
        picture: <ReviewDone />,
    },
    [DrawingName.ReviewFailed]: {
        label: 'Beoordeling mislukt',
        movement: MovementName.Review,
        picture: <ReviewFailed />,
    },
    [DrawingName.Route]: {
        label: 'Route',
        movement: MovementName.Route,
        picture: <Route />,
    },
    [DrawingName.Streets]: {
        label: 'Stratenkaart',
        movement: null,
        picture: <Streets />,
    },
    [DrawingName.Takeaway]: {
        label: 'Afhaaltas',
        movement: MovementName.Takeaway,
        picture: <Takeaway />,
    },
    [DrawingName.Wheat]: {
        label: 'Tarwe',
        movement: MovementName.Wheat,
        picture: <Wheat />,
    },
    [DrawingName.WholeCookie]: {
        label: 'Heel koekje',
        movement: null,
        picture: <WholeCookie />,
    },
    [DrawingName.Wrap]: {
        label: 'Wrap',
        movement: MovementName.Wrap,
        picture: <Wrap />,
    },
    [DrawingName.AccountBurger]: {
        label: 'Burger in lagen',
        movement: MovementName.Burger,
        picture: <AccountBurger />,
    },
    [DrawingName.Card]: {
        label: 'Pasje',
        movement: MovementName.Card,
        picture: <Card />,
    },
    [DrawingName.Coin]: {
        label: 'Spaarmunt',
        movement: MovementName.Coin,
        picture: <Coin />,
    },
    [DrawingName.Envelope]: {
        label: 'Envelop',
        movement: MovementName.Envelope,
        picture: <Envelope />,
    },
    [DrawingName.Heart]: {
        label: 'Hart',
        movement: MovementName.Heart,
        picture: <Heart />,
    },
    [DrawingName.HeartPizza]: {
        label: 'Pizza in hartvorm',
        movement: MovementName.HeartPizza,
        picture: <HeartPizza />,
    },
    [DrawingName.House]: {
        label: 'Huis',
        movement: MovementName.House,
        picture: <House />,
    },
    [DrawingName.AccountPhone]: {
        label: 'Donkere telefoon',
        movement: MovementName.Phone,
        picture: <AccountPhone />,
    },
    [DrawingName.AccountPizza]: {
        label: 'Pizza van boven',
        movement: MovementName.Pizza,
        picture: <AccountPizza />,
    },
    [DrawingName.Plate]: {
        label: 'Bord met bestek',
        movement: MovementName.Plate,
        picture: <Plate />,
    },
    [DrawingName.Ayran]: {
        label: 'Ayran',
        movement: MovementName.ServedDish,
        picture: <Ayran />,
    },
    [DrawingName.DishBaklava]: {
        label: 'Baklava',
        movement: MovementName.ServedDish,
        picture: <DishBaklava />,
    },
    [DrawingName.Calzone]: {
        label: 'Calzone',
        movement: MovementName.ServedDish,
        picture: <Calzone />,
    },
    [DrawingName.Can]: {
        label: 'Blikje',
        movement: MovementName.ServedDish,
        picture: <Can />,
    },
    [DrawingName.EmptyPlate]: {
        label: 'Leeg bord',
        movement: MovementName.ServedDish,
        picture: <EmptyPlate />,
    },
    [DrawingName.Fries]: {
        label: 'Patat',
        movement: MovementName.ServedDish,
        picture: <Fries />,
    },
    [DrawingName.Kapsalon]: {
        label: 'Kapsalon',
        movement: MovementName.ServedDish,
        picture: <Kapsalon />,
    },
    [DrawingName.Kumpir]: {
        label: 'Kumpir',
        movement: MovementName.ServedDish,
        picture: <Kumpir />,
    },
    [DrawingName.Nuggets]: {
        label: 'Kipnuggets',
        movement: MovementName.ServedDish,
        picture: <Nuggets />,
    },
    [DrawingName.DishPizza]: {
        label: 'Ronde pizza',
        movement: MovementName.RoundDish,
        picture: <DishPizza />,
    },
    [DrawingName.DishPlatter]: {
        label: 'Schotel',
        movement: MovementName.ServedDish,
        picture: <DishPlatter />,
    },
    [DrawingName.Salad]: {
        label: 'Salade',
        movement: MovementName.ServedDish,
        picture: <Salad />,
    },
    [DrawingName.TurkishPizza]: {
        label: 'Turkse pizza',
        movement: MovementName.RoundDish,
        picture: <TurkishPizza />,
    },
    [DrawingName.Wings]: {
        label: 'Kipvleugels',
        movement: MovementName.ServedDish,
        picture: <Wings />,
    },
    [DrawingName.DishWrap]: {
        label: 'Broodje of wrap',
        movement: MovementName.ServedDish,
        picture: <DishWrap />,
    },
    [DrawingName.MissingBaklava]: {
        label: 'Grote baklava',
        movement: null,
        picture: <MissingBaklava />,
    },
    [DrawingName.MissingPizza]: {
        label: 'Grote pizza',
        movement: null,
        picture: <MissingPizza />,
    },
    [DrawingName.MissingTurkishPizza]: {
        label: 'Grote Turkse pizza',
        movement: null,
        picture: <MissingTurkishPizza />,
    },
};
