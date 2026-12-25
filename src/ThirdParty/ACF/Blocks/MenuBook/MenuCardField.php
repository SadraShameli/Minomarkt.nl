<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks\MenuBook;

enum MenuCardField: string implements LayoutField
{
    case CoverTitle = 'menucard_cover_title';
    case CoverIntro = 'menucard_cover_intro';
    case CoverPhoto = 'menucard_cover_photo';
    case CoverServices = 'menucard_cover_services';
    case PizzaTitle = 'menucard_pizza_title';
    case PizzaCategories = 'menucard_pizza_categories';
    case GrillTitle = 'menucard_grill_title';
    case GrillLeftCategories = 'menucard_grill_left_categories';
    case GrillRightCategories = 'menucard_grill_right_categories';
    case GrillPhoto = 'menucard_grill_photo';
    case HalalTitle = 'menucard_halal_title';
    case HalalNote = 'menucard_halal_note';
    case BackCategories = 'menucard_back_categories';
    case BackSplitCategories = 'menucard_back_split_categories';
    case BackPhoto = 'menucard_back_photo';
    case PromiseTitle = 'menucard_promise_title';
    case PromiseNote = 'menucard_promise_note';
    case OrderTitle = 'menucard_order_title';
    case PickupNote = 'menucard_pickup_note';
    case DeliveryNote = 'menucard_delivery_note';
    case AddressNote = 'menucard_address_note';
    case CateringTitle = 'menucard_catering_title';
    case CateringText = 'menucard_catering_text';
    case ExtraNote = 'menucard_extra_note';
    case DescribedCategories = 'menucard_described_categories';

    public function kind(): LayoutFieldKind
    {
        return match ($this) {
            self::PizzaCategories, self::GrillLeftCategories, self::GrillRightCategories,
            self::BackCategories, self::BackSplitCategories, self::DescribedCategories => LayoutFieldKind::Categories,
            self::CoverPhoto, self::GrillPhoto, self::BackPhoto => LayoutFieldKind::Products,
            default => LayoutFieldKind::Text,
        };
    }

    public function label(): string
    {
        return match ($this) {
            self::CoverTitle => 'Voorkant · Titel',
            self::CoverIntro => 'Voorkant · Intro',
            self::CoverPhoto => 'Voorkant · Foto met prijsbadge (product)',
            self::CoverServices => 'Voorkant · Bovenregel onderbalk',
            self::PizzaTitle => 'Pizzapagina · Titel',
            self::PizzaCategories => 'Pizzapagina · Categorieën (lopen door over twee kolommen)',
            self::GrillTitle => 'Grillpagina · Titel',
            self::GrillLeftCategories => 'Grillpagina · Linkerkolom categorieën',
            self::GrillRightCategories => 'Grillpagina · Rechterkolom categorieën (onder de foto)',
            self::GrillPhoto => 'Grillpagina · Foto met prijsbadge (product)',
            self::HalalTitle => 'Grillpagina · Halal kop',
            self::HalalNote => 'Grillpagina · Halal regel',
            self::BackCategories => 'Achterkant · Categorieën',
            self::BackSplitCategories => 'Achterkant · Categorieën in twee kolommen (zoals dranken)',
            self::BackPhoto => 'Achterkant · Foto in het donkere paneel (product)',
            self::PromiseTitle => 'Achterkant · Halal belofte kop',
            self::PromiseNote => 'Achterkant · Halal belofte regel',
            self::OrderTitle => 'Achterkant · Bestellen titel',
            self::PickupNote => 'Achterkant · Afhalen toelichting',
            self::DeliveryNote => 'Achterkant · Bezorgen toelichting',
            self::AddressNote => 'Achterkant · Adres toelichting',
            self::CateringTitle => 'Achterkant · Catering titel',
            self::CateringText => 'Achterkant · Catering tekst',
            self::ExtraNote => 'Achterkant · Slotregel met vinkje (leeg = verbergen)',
            self::DescribedCategories => 'Categorieën met hun beschrijving onder de titel',
        };
    }

    public function defaultValue(): string
    {
        return match ($this) {
            self::CoverTitle => 'Vers van de grill.',
            self::CoverIntro => 'Pizza, döner, kapsalon en schotels. Elke dag vers bereid met 100% halal vlees en kip.',
            self::CoverServices => 'Afhalen · Bezorgen · Catering',
            self::PizzaTitle => 'Pizza’s',
            self::GrillTitle => 'Grill en kapsalon',
            self::HalalTitle => '100% halal vlees',
            self::HalalNote => 'Dagelijks vers bereid',
            self::PromiseTitle => '100% halal gecertificeerd vlees',
            self::PromiseNote => 'Dagelijks vers bereid, sinds 2019',
            self::OrderTitle => 'Zo bestel je',
            self::PickupNote => 'Bestel online en kies je afhaalmoment',
            self::DeliveryNote => 'Zoek op Mino Grill & Toast',
            self::AddressNote => 'ruim gratis parkeren',
            self::CateringTitle => 'Catering',
            self::CateringText => 'Voor kleine en grote groepen, dagelijks 12:00 tot 21:00. Vanaf 5 personen vooraf bestellen aanbevolen.',
            self::ExtraNote => 'DHL- en Mondial Relay-punt',
            default => '',
        };
    }
}
