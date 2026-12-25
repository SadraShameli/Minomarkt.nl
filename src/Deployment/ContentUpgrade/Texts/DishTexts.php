<?php

declare(strict_types=1);

namespace App\Deployment\ContentUpgrade\Texts;

use App\Core\Content\PostType;

final class DishTexts
{
    /**
     * @return list<TextChange>
     */
    public static function changes(): array
    {
        return [
            ...self::texts('mino-creamy-gyros-special', 'Crème fraîche en cheddarsaus, kipgyros, champignons, olijven, Parmezaan en mozzarella.', 'Crème fraîche en cheddarsaus, kipgyros, champignons, olijven, parmezaan en mozzarella.'),
            ...self::texts('mino-chicken-pesto-special', 'Crème fraîche en pestosaus, kipfilet, spinazie, cherrytomaten, olijven, Parmezaan en mozzarella.', 'Crème fraîche en pestosaus, kipfilet, spinazie, cherrytomaten, olijven, parmezaan en mozzarella.'),
            ...self::texts('mino-cheese-lover-special', 'Crème fraîche, champignons, zongedroogde tomaten, ui, olijven, kappertjes, gorgonzola, brie, Parmezaan en mozzarella.', 'Crème fraîche, champignons, zongedroogde tomaten, ui, olijven, kappertjes, gorgonzola, brie, parmezaan en mozzarella.'),
            ...self::texts('pizza-towering-inferno', 'Tomatensaus, pepperoni, champignons, jalapeño pepers, paprika, olijven en mozzarella.', 'Tomatensaus, pepperoni, champignons, jalapeño, paprika, olijven en mozzarella.'),
            ...self::texts('pizza-easy-cheese', 'Tomatensaus, pepperoni, cherrytomaten, olijven, gorgonzola, brie, mozzarella en Parmezaan.', 'Tomatensaus, pepperoni, cherrytomaten, olijven, gorgonzola, brie, mozzarella en parmezaan.'),
            ...self::texts('pizza-vegetarian', 'Tomatensaus, spinazie, champignons, cherrytomaten, ui, paprika, jalapeño pepers, maïs, olijven, kappertjes, broccoli en mozzarella.', 'Tomatensaus, spinazie, champignons, cherrytomaten, ui, paprika, jalapeño, maïs, olijven, kappertjes, broccoli en mozzarella.'),
            ...self::texts('pizza-five-cheese', 'Crème fraîche, gorgonzola, brie, Parmezaan, gouda en mozzarella.', 'Crème fraîche, gorgonzola, brie, parmezaan, gouda en mozzarella.'),
            ...self::texts('pizza-tropicana', 'Tomatensaus, salami, kalfsbacon, kipfilet, ananas, mozzarella en Parmezaan.', 'Tomatensaus, salami, kalfsbacon, kipfilet, ananas, mozzarella en parmezaan.'),
            ...self::texts('pizza-rodos-gyros', 'Tomatensaus, kipgyros, ui, jalapeño pepers, champignons, cheddar en mozzarella.', 'Tomatensaus, kipgyros, ui, jalapeño, champignons, cheddar en mozzarella.'),
            ...self::texts('pizza-fisherman', 'Tomatensaus, tonijn, ui, olijven, jalapeño pepers en mozzarella.', 'Tomatensaus, tonijn, ui, olijven, jalapeño en mozzarella.'),
            ...self::texts('calzone-king-doner-kebab', 'Crème fraîche, tomatensaus, kalfsdöner, kipdöner, champignons, olijven, paprika, ui, mozzarella, Parmezaan en cheddar.', 'Crème fraîche, tomatensaus, kalfsdöner, kipdöner, champignons, olijven, paprika, ui, mozzarella, parmezaan en cheddar.'),
            ...self::texts('kumpir-king-doner-kebab', 'Gepofte aardappel, boter, mozzarella, kruiden, kipdöner, kalfsdöner, ui, paprika en diverse salade.', 'Gepofte aardappel, boter, mozzarella, kruiden, kipdöner, kalfsdöner, ui, paprika en gemengde salade.'),
            ...self::texts('kumpir-full-of-chicken', 'Gepofte aardappel, mozzarella, boter, kipfilet, kipgyros, ui, paprika, maïs en diverse salade.', 'Gepofte aardappel, mozzarella, boter, kipfilet, kipgyros, ui, paprika, maïs en gemengde salade.'),
            ...self::name('kumpir-pizza-topping', 'Kumpir Pizza Topping', 'Kumpir pizzatopping'),
            ...self::texts('kumpir-pizza-topping', 'Gepofte aardappel, boter, mozzarella, pepperoni, salami, kalfsbacon, ui, paprika, olijven en diverse salade.', 'Gepofte aardappel, boter, mozzarella, pepperoni, salami, kalfsbacon, ui, paprika, olijven en gemengde salade.'),
            ...self::name('kumpir-vegetarisch', 'Kumpir Vegetarisch', 'Kumpir vegetarisch'),
            ...self::texts('kumpir-vegetarisch', 'Gepofte aardappel, mozzarella, boter, kruiden, champignons, ui, paprika, maïs, olijven en diverse salade.', 'Gepofte aardappel, mozzarella, boter, kruiden, champignons, ui, paprika, maïs, olijven en gemengde salade.'),
            self::text('turkse-pizza', 'Onze klassieke lahmacun: dun gerolde Turkse pizza met tomatensaus, gekruid rundergehakt, ui, paprika en peterselie, krokant gebakken in onze pizzaoven. Rol op met salade voor een authentieke beleving.', 'Onze klassieke lahmacun: dun gerolde Turkse pizza met tomatensaus, gekruid rundergehakt, ui, paprika en peterselie, krokant gebakken in onze pizzaoven. Rol hem op met salade voor een authentieke beleving.'),
            ...self::name('turkse-pizza-doner-mix', 'Turkse pizza döner mix', 'Turkse pizza dönermix'),
            self::intro('turkse-pizza-doner-mix', 'Kipdöner & kalfsdöner', 'Turkse pizza belegd met kipdöner, kalfsdöner en verse kruiden.'),
            self::text('turkse-pizza-doner-mix', 'Kipdöner & kalfsdöner', 'Dunne, krokant gebakken Turkse pizza belegd met kipdöner, kalfsdöner en kruiden. Twee soorten döner op één pizza.'),
            ...self::texts('turkse-pizza-vega', 'Aubergine, champignons, maïs, olijven, paprika, ui, mozzarella, tomatensaus, knoflookgranulaat', 'Turkse pizza met tomatensaus, aubergine, champignons, paprika, ui, maïs, olijven, knoflookgranulaat en mozzarella.'),
            ...self::texts('turkse-pizza-vega-falafel', 'Aubergine, champignons, maïs, olijven, paprika, ui, mozzarella, tomatensaus, knoflookgranulaat, falafel', 'Turkse pizza met falafel, tomatensaus, aubergine, champignons, paprika, ui, maïs, olijven, knoflookgranulaat en mozzarella.'),
            ...self::name('kipdoner', 'Kipdöner', 'Wrap of broodje kipdöner'),
            ...self::name('doner-mix', 'Döner mix', 'Wrap of broodje dönermix'),
            ...self::name('kalfsdoner', 'Kalfsdöner', 'Wrap of broodje kalfsdöner'),
            self::text('kalfsdoner', 'Malse, geroosterde kalfsdöner met friszure salade en saus naar keuze. Kies \'m als warme wrap of in vers Turks broodje. Een echte aanrader van onze grill.', 'Malse, geroosterde kalfsdöner met friszure salade en saus naar keuze. Kies een warme wrap of een vers Turks broodje. Een echte aanrader van onze grill.'),
            ...self::name('lamsshoarma', 'Lamsshoarma', 'Wrap of broodje lamsshoarma'),
            self::text('lamsshoarma', 'Malse, op de spit geroosterde lamsshoarma met friszure salade en saus naar keuze. Kies \'m als warme wrap of in vers Turks broodje. Een tijdloze klassieker uit onze keuken.', 'Malse, op de spit geroosterde lamsshoarma met friszure salade en saus naar keuze. Kies een warme wrap of een vers Turks broodje. Een tijdloze klassieker uit onze keuken.'),
            ...self::name('wrap-adana-kebab', 'Wrap adana kebab', 'Wrap Adana kebab'),
            self::intro('wrap-adana-kebab', 'Wrap met huisgemaakte adana kebab, salade en saus naar keuze.', 'Wrap met huisgemaakte Adana kebab, salade en saus naar keuze.'),
            self::text('wrap-adana-kebab', 'Warme wrap gevuld met onze pittige adana kebab, verse salade en saus naar keuze. Boordevol smaak.', 'Warme wrap gevuld met onze pittige Adana kebab, verse salade en saus naar keuze. Boordevol smaak.'),
            ...self::name('falafel', 'Falafel', 'Wrap of broodje falafel'),
            self::intro('kapsalon-doner-klein', 'Kapsalon met kipdöner, friet, salade en gesmolten Goudse kaas.', 'Kapsalon met kipdöner, patat, salade en gesmolten Goudse kaas.'),
            self::text('kapsalon-doner-klein', 'Knapperige friet belegd met kipdöner van de spit en gesmolten Goudse kaas, afgewerkt met verse salade en saus naar keuze.', 'Knapperige patat belegd met kipdöner van de spit en gesmolten Goudse kaas, afgewerkt met verse salade en saus naar keuze.'),
            self::intro('kapsalon-kalfsdoner-klein', 'Kapsalon met kalfsdöner, friet, salade en gesmolten Goudse kaas.', 'Kapsalon met kalfsdöner, patat, salade en gesmolten Goudse kaas.'),
            self::text('kapsalon-kalfsdoner-klein', 'Knapperige friet belegd met malse kalfsdöner en gesmolten Goudse kaas onder de grill, afgemaakt met verse salade en saus naar keuze.', 'Knapperige patat belegd met malse kalfsdöner en gesmolten Goudse kaas onder de grill, afgemaakt met verse salade en saus naar keuze.'),
            self::intro('kapsalon-lamsshoarma', 'Kapsalon met lamsshoarma, friet, salade en gesmolten Goudse kaas.', 'Kapsalon met lamsshoarma, patat, salade en gesmolten Goudse kaas.'),
            self::text('kapsalon-lamsshoarma', 'De Nederlandse klassieker: knapperige friet, malse lamsshoarma en gesmolten Goudse kaas onder de grill, afgemaakt met verse salade en saus naar keuze.', 'De Nederlandse klassieker: knapperige patat, malse lamsshoarma en gesmolten Goudse kaas onder de grill, afgemaakt met verse salade en saus naar keuze.'),
            self::text('kapsalon-kipfilet-klein', 'Knapperige friet belegd met kipfilet, champignons, ui, paprika, maïs, olijven, cheddar en mozzarella onder de grill, afgemaakt met verse salade en saus naar keuze.', 'Knapperige patat belegd met kipfilet, champignons, ui, paprika, maïs, olijven, cheddar en mozzarella onder de grill, afgemaakt met verse salade en saus naar keuze.'),
            ...self::name('kapsalon-pizza-topping', 'Kapsalon pizza topping', 'Kapsalon pizzatopping'),
            self::text('kapsalon-pizza-topping', 'Knapperige friet belegd met kalfsbacon, kalkoenham, pepperoni, salami, ui, paprika, cheddar en mozzarella onder de grill, afgemaakt met verse salade en saus naar keuze.', 'Knapperige patat belegd met kalfsbacon, kalkoenham, pepperoni, salami, ui, paprika, cheddar en mozzarella onder de grill, afgemaakt met verse salade en saus naar keuze.'),
            self::intro('kapsalon-falafel', 'Krokante falafel op friet met gesmolten Goudse kaas, salade en saus.', 'Krokante falafel op patat met gesmolten Goudse kaas, salade en saus.'),
            self::text('kapsalon-falafel', 'Kapsalon met krokante falafel op een bedje van friet, afgemaakt met gesmolten Goudse kaas, een verse salade en saus naar keuze.', 'Kapsalon met krokante falafel op een bedje van patat, afgemaakt met gesmolten Goudse kaas, een verse salade en saus naar keuze.'),
            ...self::name('doner-box', 'Kipdöner box', 'Kipdönerbox'),
            self::intro('doner-box', 'Box gevuld met kipdöner, friet en salade, perfect voor onderweg.', 'Box gevuld met kipdöner, patat en salade, perfect voor onderweg.'),
            self::text('doner-box', 'Praktische kipdöner-box met op de spit gegrilde kipdöner, knapperige friet en verse salade. Ideaal als je iets stevigs wilt mee te nemen.', 'Praktische box met op de spit gegrilde kipdöner, knapperige patat en verse salade. Ideaal als je iets stevigs wilt meenemen.'),
            ...self::name('kalfsdoner-box', 'Kalfsdöner box', 'Kalfsdönerbox'),
            self::intro('kalfsdoner-box', 'Box gevuld met kalfsdöner, friet en salade, perfect voor onderweg.', 'Box gevuld met kalfsdöner, patat en salade, perfect voor onderweg.'),
            self::text('kalfsdoner-box', 'Praktische box gevuld met malse kalfsdöner, knapperige friet en verse salade. Een complete maaltijd voor onderweg.', 'Praktische box gevuld met malse kalfsdöner, knapperige patat en verse salade. Een complete maaltijd voor onderweg.'),
            ...self::name('kipdoner-schotel', 'Kipdöner schotel', 'Kipdönerschotel'),
            self::intro('kipdoner-schotel', 'Royale schotel met kipdöner, rijst of friet, salade en saus naar keuze.', 'Royale schotel met kipdöner, rijst of patat, salade en saus naar keuze.'),
            self::text('kipdoner-schotel', 'Een complete maaltijd met sappige kipdöner van de spit, geserveerd met rijst of friet, verse salade en saus naar keuze.', 'Een complete maaltijd met sappige kipdöner van de spit, geserveerd met rijst of patat, verse salade en saus naar keuze.'),
            ...self::name('kalfsdoner-schotel', 'Kalfsdöner schotel', 'Kalfsdönerschotel'),
            self::intro('kalfsdoner-schotel', 'Royale schotel met kalfsdöner, rijst of friet, salade en saus naar keuze.', 'Royale schotel met kalfsdöner, rijst of patat, salade en saus naar keuze.'),
            self::text('kalfsdoner-schotel', 'Een complete maaltijd met malse kalfsdöner van de spit, geserveerd met rijst of friet, verse salade en saus naar keuze. Een echte klassieker.', 'Een complete maaltijd met malse kalfsdöner van de spit, geserveerd met rijst of patat, verse salade en saus naar keuze. Een echte klassieker.'),
            ...self::name('doner-mix-schotel', 'Döner mix schotel', 'Dönermixschotel'),
            self::intro('doner-mix-schotel', 'Malse kalfsdöner en sappige kipdöner met rijst of friet, salade en saus.', 'Malse kalfsdöner en sappige kipdöner met rijst of patat, salade en saus.'),
            self::text('doner-mix-schotel', 'Royale mix-schotel met malse kalfsdöner en sappige kipdöner van de spit, geserveerd met rijst of friet, een verse salade en saus naar keuze.', 'Royale mixschotel met malse kalfsdöner en sappige kipdöner van de spit, geserveerd met rijst of patat, een verse salade en saus naar keuze.'),
            ...self::name('lamsshoarma-schotel', 'Lamsshoarma schotel', 'Lamsshoarma-schotel'),
            self::intro('lamsshoarma-schotel', 'Royale schotel met gekruide lamsshoarma, rijst, salade en saus naar keuze.', 'Royale schotel met gekruide lamsshoarma, rijst of patat, salade en saus naar keuze.'),
            self::text('lamsshoarma-schotel', 'Een complete maaltijd: malse lamsshoarma van de spit, geserveerd met geurige rijst (of friet), verse salade en saus naar keuze. Vol van smaak en sfeer.', 'Een complete maaltijd: malse lamsshoarma van de spit, geserveerd met rijst of patat, een verse salade en saus naar keuze. Vol van smaak.'),
            ...self::name('mino-mix-schotel', 'Mino mix schotel', 'Mino mixschotel'),
            self::text('mino-mix-schotel', 'Onze rijkste schotel met Adana kebab, kalfsdöner, kipdöner, kipsis en lamskoteletten. Geserveerd met rijst of friet, een verse salade en saus naar keuze.', 'Onze rijkste schotel met Adana kebab, kalfsdöner, kipdöner, kipsis en lamskoteletten. Geserveerd met rijst of patat, een verse salade en saus naar keuze.'),
            ...self::name('kipsis-schotel', 'Kipsis schotel', 'Kipsisschotel'),
            self::intro('kipsis-schotel', 'Gegrilde kipsis met rijst of friet, salade en saus naar keuze.', 'Gegrilde kipsis met rijst of patat, salade en saus naar keuze.'),
            self::text('kipsis-schotel', 'Sappige gegrilde kipsis van de grill, geserveerd met rijst of friet, een verse salade en saus naar keuze.', 'Sappige kipsis van de grill, geserveerd met rijst of patat, een verse salade en saus naar keuze.'),
            ...self::name('kipsate-schotel', 'Kipsaté schotel', 'Kipsatéschotel'),
            self::intro('kipsate-schotel', 'Gegrilde kipsaté met satésaus, rijst of friet, salade en saus.', 'Gegrilde kipsaté met satésaus, rijst of patat, salade en saus.'),
            self::text('kipsate-schotel', 'Mals gegrilde kipsaté overgoten met satésaus. Geserveerd met rijst of friet, een verse salade en saus naar keuze.', 'Mals gegrilde kipsaté overgoten met satésaus. Geserveerd met rijst of patat, een verse salade en saus naar keuze.'),
            ...self::name('adana-kebab-schotel', 'Adana kebab schotel', 'Adana kebabschotel'),
            self::intro('adana-kebab-schotel', 'Pittige Adana kebab van de grill met rijst of friet, salade en saus naar keuze.', 'Pittige Adana kebab van de grill met rijst of patat, salade en saus naar keuze.'),
            self::text('adana-kebab-schotel', 'Stevige schotel met malse, kruidige Adana kebab van de grill. Geserveerd met rijst of friet, een verse salade en saus naar keuze.', 'Stevige schotel met malse, kruidige Adana kebab van de grill. Geserveerd met rijst of patat, een verse salade en saus naar keuze.'),
            ...self::name('lamskotelet-schotel', 'Lamskoteletten schotel', 'Lamskoteletten-schotel'),
            self::intro('lamskotelet-schotel', 'Malse gegrilde lamskoteletten met rijst of friet, salade en saus.', 'Malse gegrilde lamskoteletten met rijst of patat, salade en saus.'),
            self::text('lamskotelet-schotel', 'Malse lamskoteletten van de grill, geserveerd met rijst of friet, een verse salade en saus naar keuze.', 'Malse lamskoteletten van de grill, geserveerd met rijst of patat, een verse salade en saus naar keuze.'),
            ...self::name('kalfsspareribs-schotel-500-g', 'Kalfsspareribs schotel (500 g)', 'Kalfsspareribs-schotel (500 g)'),
            self::intro('kalfsspareribs-schotel-500-g', 'Malse kalfsspareribs (500 g) naar keuze geglazuurd, met rijst of friet en salade.', 'Malse kalfsspareribs (500 g) naar keuze geglazuurd, met rijst of patat en salade.'),
            self::text('kalfsspareribs-schotel-500-g', 'Malse kalfsspareribs (500 g) naar keuze geglazuurd: barbecue, naturel, zoet of zoet & pittig. Geserveerd met rijst of friet, een verse salade en saus naar keuze.', 'Malse kalfsspareribs (500 g) naar keuze geglazuurd: barbecue, naturel, zoet of zoet en pittig. Geserveerd met rijst of patat, een verse salade en saus naar keuze.'),
            self::text('kalfsspareribs-per-kilo', 'Malse kalfsspareribs per kilo (1 kg), naar keuze geglazuurd: barbecue, naturel, zoet of zoet & pittig. Alleen vlees, zonder bijgerechten.', 'Malse kalfsspareribs per kilo (1 kg), naar keuze geglazuurd: barbecue, naturel, zoet of zoet en pittig. Alleen vlees, zonder bijgerechten.'),
            ...self::name('kipfilet-schotel', 'Kipfilet schotel', 'Kipfiletschotel'),
            self::intro('kipfilet-schotel', 'Kipfilet schotel met patat of rijst en saus naar keuze.', 'Royale schotel met kipfilet, rijst of patat, salade en saus naar keuze.'),
            self::text('kipfilet-schotel', 'Kipfilet schotel met patat of rijst en saus naar keuze.', 'Een complete maaltijd met malse kipfilet, geserveerd met rijst of patat, een verse salade en saus naar keuze.'),
            ...self::name('kippenbout-schotel', 'Kippenbout schotel', 'Kippenboutschotel'),
            self::intro('kippenbout-schotel', 'Kippenbout schotel met patat of rijst en saus naar keuze.', 'Royale schotel met kippenbout, rijst of patat, salade en saus naar keuze.'),
            self::text('kippenbout-schotel', 'Kippenbout schotel met patat of rijst en saus naar keuze.', 'Een complete maaltijd met een malse kippenbout, geserveerd met rijst of patat, een verse salade en saus naar keuze.'),
            ...self::name('falafel-schotel', 'Falafel schotel', 'Falafelschotel'),
            self::intro('falafel-schotel', 'Vegetarische schotel met krokante falafel, rijst of friet, salade en saus naar keuze.', 'Vegetarische schotel met krokante falafel, rijst of patat, salade en saus naar keuze.'),
            self::text('falafel-schotel', 'Krokant gefrituurde falafel geserveerd met rijst of friet, verse salade en saus naar keuze. Onze vegetarische topper, vol van smaak.', 'Krokant gefrituurde falafel geserveerd met rijst of patat, verse salade en saus naar keuze. Onze vegetarische topper, vol van smaak.'),
            ...self::texts('mino-burger-speciaal', 'Huisgemaakte runderburger, gerookte kalfsbacon, gebakken ui, sla, tomaat, ui, augurk, cheddar en truffelsaus op een zacht broodje.', 'Huisgemaakte runderburger, gerookte kalfsbacon, gebakken en rauwe ui, sla, tomaat, augurk, cheddar en truffelsaus op een zacht broodje.'),
            ...self::texts('dubbele-mino-burger-speciaal', 'Twee huisgemaakte runderburgers, gerookte kalfsbacon, gebakken ui, sla, tomaat, ui, augurk, cheddar en truffelsaus op een zacht broodje.', 'Twee huisgemaakte runderburgers, gerookte kalfsbacon, gebakken en rauwe ui, sla, tomaat, augurk, cheddar en truffelsaus op een zacht broodje.'),
            self::intro('hamburger', 'Sappige rundvlees burger met sla, tomaat en ui op een zacht broodje.', 'Sappige runderburger met sla, tomaat en ui op een zacht broodje.'),
            self::text('hamburger', 'Onze klassieke hamburger: een sappige rundvlees patty met verse sla, tomaat en gesnipperde ui, geserveerd op een zacht broodje. Eenvoud op zijn best.', 'Onze klassieke hamburger: een sappige burger van rundvlees met verse sla, tomaat en gesnipperde ui, geserveerd op een zacht broodje. Eenvoud op zijn best.'),
            ...self::texts('chickenburger', 'Crispy chicken filet met ijsbergsla, mayonaise, ui, tomaat en augurk op een zacht broodje.', 'Krokante kipfilet met ijsbergsla, mayonaise, ui, tomaat en augurk op een zacht broodje.'),
            self::intro('patat', 'Verse Belgische frieten, krokant gebakken.', 'Verse Belgische patat, krokant gebakken.'),
            self::text('patat', 'Onze klassieke patat: verse aardappelen, dubbel gefrituurd voor een knapperige buitenkant en zachte binnenkant. Lekker op zichzelf of als bijgerecht. Kies je favoriete saus erbij.', 'Onze klassieke patat: verse aardappelen, dubbel gefrituurd voor een knapperige buitenkant en zachte binnenkant. Lekker op zichzelf of als bijgerecht.'),
            self::intro('patat-met-saus', 'Verse frieten geserveerd met saus naar keuze.', 'Verse Belgische patat met saus.'),
            self::text('patat-met-saus', 'Vers gefrituurde Belgische patat met saus naar keuze. Eenvoudig, knapperig en altijd lekker.', 'Vers gefrituurde Belgische patat met saus. Eenvoudig, knapperig en altijd lekker.'),
            self::intro('patat-speciaal', 'Verse frieten met mayonaise, curry en gehakte ui.', 'Verse patat met mayonaise, curry en gesnipperde ui.'),
            self::text('patat-speciaal', 'Onze klassieke patat speciaal: vers gefrituurde frieten royaal gegarneerd met mayonaise, curry en gesnipperde ui. De Hollandse favoriet, altijd vers bereid.', 'Onze klassieke patat speciaal: vers gefrituurde patat royaal gegarneerd met mayonaise, curry en gesnipperde ui. De Hollandse favoriet, altijd vers bereid.'),
            self::intro('patat-oorlog', 'Verse frieten met mayonaise, pindasaus en gehakte ui.', 'Verse patat met mayonaise, pindasaus en gesnipperde ui.'),
            ...self::name('patat-twisters', 'Patat twisters', 'Patat-twisters'),
            self::intro('patat-twisters', 'Krokante spiraalvormige aardappel-twisters.', 'Krokante patat-twisters in spiraalvorm.'),
            self::text('patat-twisters', 'Knapperige patat-twisters in spiraalvorm, ideaal als snack of bijgerecht. Geserveerd met saus naar keuze.', 'Knapperige patat-twisters in spiraalvorm, ideaal als snack of bijgerecht.'),
            self::intro('chicken-wings-6-st', '6 krokant gebakken kippenvleugels met saus naar keuze.', '6 krokant gebakken kippenvleugels.'),
            self::text('chicken-wings-6-st', '6 krokant gebakken kippenvleugels, knapperig van buiten en mals van binnen. Geserveerd met saus naar keuze.', '6 krokant gebakken kippenvleugels, knapperig van buiten en mals van binnen.'),
            self::intro('chicken-wings-12-st', '12 krokant gebakken kippenvleugels met saus naar keuze.', '12 krokant gebakken kippenvleugels.'),
            self::text('chicken-wings-12-st', '12 krokant gebakken kippenvleugels, knapperig van buiten en mals van binnen. Geserveerd met saus naar keuze.', '12 krokant gebakken kippenvleugels, knapperig van buiten en mals van binnen.'),
            self::intro('kipnuggets', '8 krokant gepaneerde kipnuggets met saus naar keuze.', '8 krokant gepaneerde kipnuggets.'),
            self::text('kipnuggets', '8 krokant gepaneerde kipnuggets, lekker knapperig van buiten. Geserveerd met saus naar keuze.', '8 krokant gepaneerde kipnuggets, lekker knapperig van buiten.'),
            ...self::name('mix-salade', 'Mix salade', 'Mixsalade'),
            self::intro('coca-cola-330-ml', 'Coca-Cola in 330 ml blikje, gekoeld geserveerd.', 'Coca-Cola in een blikje van 330 ml, gekoeld geserveerd.'),
            self::text('coca-cola-330-ml', 'Klassieke Coca-Cola in een 330 ml blikje. Verfrissend, ijskoud uit onze koelkast.', 'Klassieke Coca-Cola in een blikje van 330 ml. Verfrissend en ijskoud uit onze koelkast.'),
            self::intro('coca-cola-zero-sugar-330-ml', 'Coca-Cola Zero Sugar in 330 ml blikje, zonder suiker, gekoeld geserveerd.', 'Coca-Cola Zero Sugar in een blikje van 330 ml, zonder suiker, gekoeld geserveerd.'),
            self::text('coca-cola-zero-sugar-330-ml', 'Suikervrije Coca-Cola Zero Sugar in een 330 ml blikje. Volle Cola-smaak zonder suiker, ijskoud geserveerd.', 'Suikervrije Coca-Cola Zero Sugar in een blikje van 330 ml. Volle colasmaak zonder suiker, ijskoud geserveerd.'),
            self::intro('fanta-orange-330-ml', 'Fanta Orange sinas in 330 ml blikje, gekoeld geserveerd.', 'Fanta Orange, sinas in een blikje van 330 ml, gekoeld geserveerd.'),
            self::text('fanta-orange-330-ml', 'Klassieke Fanta met sinaasappelsmaak in een 330 ml blikje. Bruisend en verfrissend, ijskoud geserveerd.', 'Klassieke Fanta met sinaasappelsmaak in een blikje van 330 ml. Bruisend en verfrissend, ijskoud geserveerd.'),
            self::intro('fanta-cassis-330-ml', 'Fanta Cassis in 330 ml blikje, gekoeld geserveerd.', 'Fanta Cassis in een blikje van 330 ml, gekoeld geserveerd.'),
            self::text('fanta-cassis-330-ml', 'Fanta Cassis met intense zwartebessensmaak in een 330 ml blikje. Bruisend en verfrissend, ijskoud geserveerd.', 'Fanta Cassis met intense zwartebessensmaak in een blikje van 330 ml. Bruisend en verfrissend, ijskoud geserveerd.'),
            self::intro('fanta-exotic-330-ml', 'Fanta Exotic in 330 ml blikje, gekoeld geserveerd.', 'Fanta Exotic in een blikje van 330 ml, gekoeld geserveerd.'),
            self::text('fanta-exotic-330-ml', 'Fanta Exotic met een tropische fruitmix in een 330 ml blikje. Bruisend en zoet, ijskoud uit onze koelkast.', 'Fanta Exotic met een tropische fruitmix in een blikje van 330 ml. Bruisend en zoet, ijskoud uit onze koelkast.'),
            self::intro('fanta-strawberry-kiwi-330-ml', 'Fanta Strawberry & Kiwi in 330 ml blikje, gekoeld geserveerd.', 'Fanta Strawberry & Kiwi in een blikje van 330 ml, gekoeld geserveerd.'),
            self::text('fanta-strawberry-kiwi-330-ml', 'Fanta met aardbei- en kiwismaak in een 330 ml blikje. Fruitig, bruisend en verfrissend.', 'Fanta met aardbeien- en kiwismaak in een blikje van 330 ml. Fruitig, bruisend en verfrissend.'),
            self::intro('sprite-330-ml', 'Sprite met citroen-limoensmaak in 330 ml blikje.', 'Sprite met citroen-limoensmaak in een blikje van 330 ml, gekoeld geserveerd.'),
            self::text('sprite-330-ml', 'Verfrissende Sprite met heldere citroen-limoensmaak in een 330 ml blikje. Ijskoud uit onze koelkast.', 'Verfrissende Sprite met heldere citroen-limoensmaak in een blikje van 330 ml. IJskoud uit onze koelkast.'),
            self::intro('lipton-ice-tea-peach-330-ml', 'Lipton Ice Tea met perziksmaak in 330 ml blikje.', 'Lipton Ice Tea met perziksmaak in een blikje van 330 ml, gekoeld geserveerd.'),
            self::text('lipton-ice-tea-peach-330-ml', 'Verfrissende Lipton Ice Tea met perziksmaak in een 330 ml blikje. Licht bruisend en ijskoud geserveerd.', 'Verfrissende Lipton Ice Tea met perziksmaak in een blikje van 330 ml. Zonder bubbels en ijskoud geserveerd.'),
            self::intro('spa-intense', 'Spa Intense bruisend mineraalwater.', 'Spa Intense, bruisend mineraalwater, gekoeld geserveerd.'),
            ...self::name('ayran-ciftlik', 'Ayran Çiftlik', 'Ayran Çiftlik 250 ml'),
            self::intro('ayran-ciftlik', 'Turkse yoghurtdrank Çiftlik, gekoeld geserveerd.', 'Turkse yoghurtdrank van Çiftlik in een beker van 250 ml, gekoeld geserveerd.'),
            self::text('ayran-ciftlik', 'Ayran van het merk Çiftlik: een romige Turkse yoghurtdrank, licht gezouten. De perfecte begeleider bij pittige gerechten.', 'Ayran van het merk Çiftlik in een beker van 250 ml: een romige Turkse yoghurtdrank, licht gezouten. De perfecte begeleider bij pittige gerechten.'),
            self::intro('chocomel-250-ml', 'Chocomel halfvolle chocolademelk in 250 ml pak.', 'Chocomel, chocolademelk in een blikje van 250 ml, gekoeld geserveerd.'),
            self::text('chocomel-250-ml', 'De rijke smaak van Chocomel, halfvolle chocolademelk, in een 250 ml pak. Romig en ijskoud uit onze koelkast.', 'De rijke smaak van Chocomel in een blikje van 250 ml. Romige chocolademelk, ijskoud uit onze koelkast.'),
            self::intro('fristi-250-ml', 'Fristi roodvruchten-yoghurtdrank in 250 ml pak.', 'Fristi, yoghurtdrank met rood fruit in een blikje van 250 ml, gekoeld geserveerd.'),
            self::text('fristi-250-ml', 'Fristi: de bekende roodvruchten-yoghurtdrank in een 250 ml pak. Fruitig, fris en ijskoud geserveerd.', 'Fristi: de bekende yoghurtdrank met de smaak van rood fruit in een blikje van 250 ml. Fruitig, fris en ijskoud geserveerd.'),
            self::intro('aa-drink-330-ml', 'AA Drink isotone sportdrank in 330 ml flesje.', 'AA Drink, sportdrank in een flesje van 330 ml, gekoeld geserveerd.'),
            self::text('aa-drink-330-ml', 'AA Drink: dorstlessende isotone sportdrank in een 330 ml flesje. Ideaal na een actieve dag.', 'AA Drink: dorstlessende sportdrank in een flesje van 330 ml. Ideaal na een actieve dag.'),
            self::intro('red-bull-250-ml', 'Red Bull Energy Drink, 250 ml blikje.', 'Red Bull, energiedrank in een blikje van 250 ml, gekoeld geserveerd.'),
            self::text('red-bull-250-ml', 'Red Bull Energy Drink in een 250 ml blikje, ijskoud geserveerd.', 'Red Bull, energiedrank in een blikje van 250 ml, ijskoud geserveerd.'),
            self::intro('red-bull-spring-edition-250-ml', 'Red Bull Spring Edition energy drink in 250 ml blikje.', 'Red Bull Spring Edition, energiedrank in een blikje van 250 ml, gekoeld geserveerd.'),
            self::text('red-bull-spring-edition-250-ml', 'Red Bull Spring Edition: een seizoenseditie met fruitige smaak, in een 250 ml blikje. Geeft je vleugels.', 'Red Bull Spring Edition: een seizoenseditie met fruitige smaak in een blikje van 250 ml. Geeft je vleugels.'),
            self::intro('baklava-100-g', 'Traditionele Turkse baklava met pistachenoten en honingstroop (100 gram).', 'Traditionele Turkse baklava met pistachenoten en honingstroop.'),
            self::text('baklava-100-g', 'Onze baklava: krokante laagjes filodeeg gevuld met pistachenoten en doordrenkt met honingstroop. Een zoete afsluiter van Turkse traditie. Per 100 gram.', 'Onze baklava: krokante laagjes filodeeg gevuld met pistachenoten en doordrenkt met honingstroop. Een zoete afsluiter van Turkse traditie.'),
        ];
    }

    /**
     * @return list<TextChange>
     */
    private static function name(string $slug, string $old, string $new): array
    {
        return [
            TextChange::whole(new PostText(self::dish($slug), PostField::Title), $old, $new),
            TextChange::whole(new PhotoAltText(self::dish($slug), '_thumbnail_id'), $old, $new),
        ];
    }

    /**
     * @return list<TextChange>
     */
    private static function texts(string $slug, string $old, string $new): array
    {
        return [self::intro($slug, $old, $new), self::text($slug, $old, $new)];
    }

    private static function intro(string $slug, string $old, string $new): TextChange
    {
        return TextChange::whole(new PostText(self::dish($slug), PostField::Excerpt), $old, $new);
    }

    private static function text(string $slug, string $old, string $new): TextChange
    {
        return TextChange::whole(new PostText(self::dish($slug), PostField::Content), $old, $new);
    }

    private static function dish(string $slug): KnownPost
    {
        return new KnownPost(PostType::Product->value, $slug);
    }
}
