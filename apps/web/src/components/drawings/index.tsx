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
    readonly picture: ReactElement;
}

export const DRAWINGS: Readonly<Record<DrawingName, ListedDrawing>> = {
    [DrawingName.Bag]: {
        label: 'Tas',
        picture: <Bag />,
    },
    [DrawingName.Basket]: {
        label: 'Winkelmand',
        picture: <Basket />,
    },
    [DrawingName.Birthday]: {
        label: 'Verjaardag',
        picture: <Birthday />,
    },
    [DrawingName.Burger]: {
        label: 'Burger',
        picture: <Burger />,
    },
    [DrawingName.Butcher]: {
        label: 'Vlees',
        picture: <Butcher />,
    },
    [DrawingName.Calendar]: {
        label: 'Kalender',
        picture: <Calendar />,
    },
    [DrawingName.Chat]: {
        label: 'Gesprek',
        picture: <Chat />,
    },
    [DrawingName.Cloche]: {
        label: 'Stolp',
        picture: <Cloche />,
    },
    [DrawingName.Clock]: {
        label: 'Klok',
        picture: <Clock />,
    },
    [DrawingName.Coins]: {
        label: 'Munten',
        picture: <Coins />,
    },
    [DrawingName.Cookie]: {
        label: 'Koekje',
        picture: <Cookie />,
    },
    [DrawingName.CookieStacks]: {
        label: 'Stapels koekjes',
        picture: <CookieStacks />,
    },
    [DrawingName.Dinner]: {
        label: 'Gedekte tafel',
        picture: <Dinner />,
    },
    [DrawingName.Dome]: {
        label: 'Losse stolp',
        picture: <Dome />,
    },
    [DrawingName.FilledBag]: {
        label: 'Gevulde tas',
        picture: <FilledBag />,
    },
    [DrawingName.Gathering]: {
        label: 'Groep mensen',
        picture: <Gathering />,
    },
    [DrawingName.Grill]: {
        label: 'Grill',
        picture: <Grill />,
    },
    [DrawingName.Groceries]: {
        label: 'Boodschappen',
        picture: <Groceries />,
    },
    [DrawingName.Lock]: {
        label: 'Slot',
        picture: <Lock />,
    },
    [DrawingName.Loupe]: {
        label: 'Loep met gerecht',
        picture: <Loupe />,
    },
    [DrawingName.Magnifier]: {
        label: 'Vergrootglas',
        picture: <Magnifier />,
    },
    [DrawingName.MagnifierShine]: {
        label: 'Glans van het vergrootglas',
        picture: <MagnifierShine />,
    },
    [DrawingName.Megaphone]: {
        label: 'Megafoon',
        picture: <Megaphone />,
    },
    [DrawingName.MenuScreen]: {
        label: 'Menuscherm',
        picture: <MenuScreen />,
    },
    [DrawingName.OrderBag]: {
        label: 'Besteltas',
        picture: <OrderBag />,
    },
    [DrawingName.OrderBagBack]: {
        label: 'Besteltas, achterkant',
        picture: <OrderBagBack />,
    },
    [DrawingName.OrderBagFront]: {
        label: 'Besteltas, voorkant',
        picture: <OrderBagFront />,
    },
    [DrawingName.Parcel]: {
        label: 'Pakket',
        picture: <Parcel />,
    },
    [DrawingName.Phone]: {
        label: 'Telefoon',
        picture: <Phone />,
    },
    [DrawingName.Pizza]: {
        label: 'Pizza met losse punt',
        picture: <Pizza />,
    },
    [DrawingName.Platter]: {
        label: 'Schotel van boven',
        picture: <Platter />,
    },
    [DrawingName.Receiver]: {
        label: 'Telefoonhoorn',
        picture: <Receiver />,
    },
    [DrawingName.Review]: {
        label: 'Beoordeling',
        picture: <Review />,
    },
    [DrawingName.ReviewDone]: {
        label: 'Beoordeling geplaatst',
        picture: <ReviewDone />,
    },
    [DrawingName.ReviewFailed]: {
        label: 'Beoordeling mislukt',
        picture: <ReviewFailed />,
    },
    [DrawingName.Route]: {
        label: 'Route',
        picture: <Route />,
    },
    [DrawingName.Streets]: {
        label: 'Stratenkaart',
        picture: <Streets />,
    },
    [DrawingName.Takeaway]: {
        label: 'Afhaaltas',
        picture: <Takeaway />,
    },
    [DrawingName.Wheat]: {
        label: 'Tarwe',
        picture: <Wheat />,
    },
    [DrawingName.WholeCookie]: {
        label: 'Heel koekje',
        picture: <WholeCookie />,
    },
    [DrawingName.Wrap]: {
        label: 'Wrap',
        picture: <Wrap />,
    },
    [DrawingName.AccountBurger]: {
        label: 'Burger in lagen',
        picture: <AccountBurger />,
    },
    [DrawingName.Card]: {
        label: 'Pasje',
        picture: <Card />,
    },
    [DrawingName.Coin]: {
        label: 'Spaarmunt',
        picture: <Coin />,
    },
    [DrawingName.Envelope]: {
        label: 'Envelop',
        picture: <Envelope />,
    },
    [DrawingName.Heart]: {
        label: 'Hart',
        picture: <Heart />,
    },
    [DrawingName.HeartPizza]: {
        label: 'Pizza in hartvorm',
        picture: <HeartPizza />,
    },
    [DrawingName.House]: {
        label: 'Huis',
        picture: <House />,
    },
    [DrawingName.AccountPhone]: {
        label: 'Donkere telefoon',
        picture: <AccountPhone />,
    },
    [DrawingName.AccountPizza]: {
        label: 'Pizza van boven',
        picture: <AccountPizza />,
    },
    [DrawingName.Plate]: {
        label: 'Bord met bestek',
        picture: <Plate />,
    },
    [DrawingName.Ayran]: {
        label: 'Ayran',
        picture: <Ayran />,
    },
    [DrawingName.DishBaklava]: {
        label: 'Baklava',
        picture: <DishBaklava />,
    },
    [DrawingName.Calzone]: {
        label: 'Calzone',
        picture: <Calzone />,
    },
    [DrawingName.Can]: {
        label: 'Blikje',
        picture: <Can />,
    },
    [DrawingName.EmptyPlate]: {
        label: 'Leeg bord',
        picture: <EmptyPlate />,
    },
    [DrawingName.Fries]: {
        label: 'Patat',
        picture: <Fries />,
    },
    [DrawingName.Kapsalon]: {
        label: 'Kapsalon',
        picture: <Kapsalon />,
    },
    [DrawingName.Kumpir]: {
        label: 'Kumpir',
        picture: <Kumpir />,
    },
    [DrawingName.Nuggets]: {
        label: 'Kipnuggets',
        picture: <Nuggets />,
    },
    [DrawingName.DishPizza]: {
        label: 'Ronde pizza',
        picture: <DishPizza />,
    },
    [DrawingName.DishPlatter]: {
        label: 'Schotel',
        picture: <DishPlatter />,
    },
    [DrawingName.Salad]: {
        label: 'Salade',
        picture: <Salad />,
    },
    [DrawingName.TurkishPizza]: {
        label: 'Turkse pizza',
        picture: <TurkishPizza />,
    },
    [DrawingName.Wings]: {
        label: 'Kipvleugels',
        picture: <Wings />,
    },
    [DrawingName.DishWrap]: {
        label: 'Broodje of wrap',
        picture: <DishWrap />,
    },
    [DrawingName.MissingBaklava]: {
        label: 'Grote baklava',
        picture: <MissingBaklava />,
    },
    [DrawingName.MissingPizza]: {
        label: 'Grote pizza',
        picture: <MissingPizza />,
    },
    [DrawingName.MissingTurkishPizza]: {
        label: 'Grote Turkse pizza',
        picture: <MissingTurkishPizza />,
    },
};
