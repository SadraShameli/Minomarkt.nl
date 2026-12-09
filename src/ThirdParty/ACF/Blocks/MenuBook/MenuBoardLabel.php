<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks\MenuBook;

enum MenuBoardLabel: string
{
    case BoardAll = 'board_all';
    case BoardCombination = 'board_combination';
    case BoardDownloadVisible = 'board_download_visible';
    case BoardSelectionEmpty = 'board_selection_empty';
    case BoardTheme = 'board_theme';
    case BoardThemeLight = 'board_theme_light';
    case BoardThemeDark = 'board_theme_dark';
    case ScreenView = 'screen_view';
    case ScreenDownload = 'screen_download';
    case ScreenActions = 'screen_actions';
    case ScreenFormatPdf = 'screen_format_pdf';
    case ScreenFormatPng = 'screen_format_png';
    case ScreenCaptureFailed = 'screen_capture_failed';
    case ScreenClose = 'screen_close';
    case ScreenPreparing = 'screen_preparing';
    case SideOutside = 'side_outside';
    case SideInside = 'side_inside';
    case SideFront = 'side_front';
    case SideBack = 'side_back';
    case TableGrillCard = 'table_grill_card';
    case TableKapsalonCard = 'table_kapsalon_card';
    case Vegetarian = 'vegetarian';
    case Spicy = 'spicy';
    case OpeningHours = 'opening_hours';
    case EveryDay = 'every_day';
    case Closed = 'closed';
    case DayThrough = 'day_through';
    case DayAnd = 'day_and';
    case Monday = 'monday';
    case Tuesday = 'tuesday';
    case Wednesday = 'wednesday';
    case Thursday = 'thursday';
    case Friday = 'friday';
    case Saturday = 'saturday';
    case Sunday = 'sunday';
    case Pickup = 'pickup';
    case Delivery = 'delivery';
    case PickupOrVisit = 'pickup_or_visit';
    case Call = 'call';
    case InStore = 'in_store';
    case PickupVia = 'pickup_via';
    case DeliveryVia = 'delivery_via';
    case CallNumber = 'call_number';
    case Address = 'address';
    case Continued = 'continued';
    case AndMore = 'and_more';
    case OverflowEyebrow = 'overflow_eyebrow';
    case OrderOnline = 'order_online';
    case OrderAndPickup = 'order_and_pickup';
    case OrderViaDelivery = 'order_via_delivery';
    case AlsoOrderVia = 'also_order_via';
    case ChooseGlaze = 'choose_glaze';
    case PriceFrom = 'price_from';
    case LogoAlt = 'logo_alt';
    case Halal = 'halal';
    case HalalRim = 'halal_rim';
    case HalalPromise = 'halal_promise';
    case Allergens = 'allergens';

    public function text(): string
    {
        return match ($this) {
            self::BoardAll => __('Alles', 'minomarkt'),
            self::BoardCombination => __('Combinatie', 'minomarkt'),
            self::BoardDownloadVisible => __('Download zichtbare schermen', 'minomarkt'),
            self::BoardSelectionEmpty => __('Vink schermen aan in Alles of een variant om ze hier te combineren.', 'minomarkt'),
            self::BoardTheme => __('Achtergrond', 'minomarkt'),
            self::BoardThemeLight => __('Licht', 'minomarkt'),
            self::BoardThemeDark => __('Donker', 'minomarkt'),
            self::ScreenView => __('Bekijken', 'minomarkt'),
            self::ScreenDownload => __('Download', 'minomarkt'),
            self::ScreenActions => __('Acties', 'minomarkt'),
            self::ScreenFormatPdf => __('PDF', 'minomarkt'),
            self::ScreenFormatPng => __('PNG', 'minomarkt'),
            self::ScreenCaptureFailed => __('Het scherm kon niet als bestand worden gemaakt.', 'minomarkt'),
            self::ScreenClose => __('Sluiten', 'minomarkt'),
            self::ScreenPreparing => __('Even geduld, het bestand wordt gemaakt.', 'minomarkt'),
            self::SideOutside => __('Buitenkant', 'minomarkt'),
            self::SideInside => __('Binnenkant', 'minomarkt'),
            self::SideFront => __('Voorkant', 'minomarkt'),
            self::SideBack => __('Achterkant', 'minomarkt'),
            self::TableGrillCard => __('Grillkaart', 'minomarkt'),
            self::TableKapsalonCard => __('Kapsalonkaart', 'minomarkt'),
            self::Vegetarian => __('Vegetarisch', 'minomarkt'),
            self::Spicy => __('Pittig', 'minomarkt'),
            self::OpeningHours => __('Openingstijden', 'minomarkt'),
            self::EveryDay => __('dagelijks', 'minomarkt'),
            self::Closed => __('gesloten', 'minomarkt'),
            self::DayThrough => __('t/m', 'minomarkt'),
            self::DayAnd => __('en', 'minomarkt'),
            self::Monday => __('ma', 'minomarkt'),
            self::Tuesday => __('di', 'minomarkt'),
            self::Wednesday => __('wo', 'minomarkt'),
            self::Thursday => __('do', 'minomarkt'),
            self::Friday => __('vr', 'minomarkt'),
            self::Saturday => __('za', 'minomarkt'),
            self::Sunday => __('zo', 'minomarkt'),
            self::Pickup => __('Afhalen', 'minomarkt'),
            self::Delivery => __('Bezorgen', 'minomarkt'),
            self::PickupOrVisit => __('Afhalen of langskomen', 'minomarkt'),
            self::Call => __('Bellen', 'minomarkt'),
            self::InStore => __('In de winkel', 'minomarkt'),
            self::PickupVia => __('Afhalen via', 'minomarkt'),
            self::DeliveryVia => __('Bezorgen via', 'minomarkt'),
            self::CallNumber => __('Bel', 'minomarkt'),
            self::Address => __('Adres', 'minomarkt'),
            self::Continued => __('vervolg', 'minomarkt'),
            self::AndMore => __('meer', 'minomarkt'),
            self::OverflowEyebrow => __('Ook op de kaart', 'minomarkt'),
            self::OrderOnline => __('Online bestellen en afhalen', 'minomarkt'),
            self::OrderAndPickup => __('Bestellen en afhalen', 'minomarkt'),
            self::OrderViaDelivery => __('Of bestel via', 'minomarkt'),
            self::AlsoOrderVia => __('Bestel ook via', 'minomarkt'),
            self::ChooseGlaze => __('Kies je glazuur', 'minomarkt'),
            self::PriceFrom => __('vanaf', 'minomarkt'),
            self::LogoAlt => __('Mino', 'minomarkt'),
            self::Halal => __('HALAL', 'minomarkt'),
            self::HalalRim => __('100% HALAL', 'minomarkt'),
            self::HalalPromise => __('100% halal', 'minomarkt'),
            self::Allergens => __('Allergenen', 'minomarkt'),
        };
    }

    /**
     * @return array<string, string>
     */
    public static function payload(): array
    {
        $labels = [];
        foreach (self::cases() as $label) {
            $labels[$label->value] = $label->text();
        }

        return $labels;
    }
}
