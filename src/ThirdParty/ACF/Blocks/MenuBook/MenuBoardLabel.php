<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks\MenuBook;

enum MenuBoardLabel: string
{
    case BoardTheme = 'board_theme';
    case BoardThemeLight = 'board_theme_light';
    case BoardThemeDark = 'board_theme_dark';
    case BoardJump = 'board_jump';
    case GroupTv = 'group_tv';
    case GroupPrint = 'group_print';
    case GroupFold = 'group_fold';
    case SizeTv = 'size_tv';
    case SizeA4Landscape = 'size_a4_landscape';
    case SizeA4Portrait = 'size_a4_portrait';
    case SizeA5Portrait = 'size_a5_portrait';
    case SizeA4Folded = 'size_a4_folded';
    case ScreenOne = 'screen_one';
    case ScreenMany = 'screen_many';
    case PageOne = 'page_one';
    case PageMany = 'page_many';
    case ScreenView = 'screen_view';
    case ScreenDownload = 'screen_download';
    case ScreenCaptureFailed = 'screen_capture_failed';
    case ScreenClose = 'screen_close';
    case CardPrevious = 'card_previous';
    case CardNext = 'card_next';
    case CardPosition = 'card_position';
    case CardAdd = 'card_add';
    case CardAddAll = 'card_add_all';
    case CardAddBoth = 'card_add_both';
    case CardRemove = 'card_remove';
    case CardAddScreen = 'card_add_screen';
    case CardAddPage = 'card_add_page';
    case CardRemoveScreen = 'card_remove_screen';
    case CardRemovePage = 'card_remove_page';
    case CardOnReceipt = 'card_on_receipt';
    case CardOnly = 'card_only';
    case CardWhole = 'card_whole';
    case ReceiptTitle = 'receipt_title';
    case ReceiptEmpty = 'receipt_empty';
    case ReceiptCount = 'receipt_count';
    case ReceiptHint = 'receipt_hint';
    case ReceiptWhole = 'receipt_whole';
    case ReceiptPart = 'receipt_part';
    case ReceiptRemove = 'receipt_remove';
    case ReceiptRemoved = 'receipt_removed';
    case ReceiptClear = 'receipt_clear';
    case ReceiptCleared = 'receipt_cleared';
    case ReceiptAgain = 'receipt_again';
    case ReceiptFormats = 'receipt_formats';
    case DownloadAll = 'download_all';
    case DownloadAllShort = 'download_all_short';
    case DownloadSome = 'download_some';
    case DownloadBusy = 'download_busy';
    case DownloadStop = 'download_stop';
    case DownloadStopped = 'download_stopped';
    case DownloadRetry = 'download_retry';
    case DownloadFailed = 'download_failed';
    case DownloadDone = 'download_done';
    case DownloadDoneMany = 'download_done_many';
    case FailedPhoto = 'failed_photo';
    case FailedPhotoOf = 'failed_photo_of';
    case FailedOffline = 'failed_offline';
    case FailedOther = 'failed_other';
    case ViewerPrevious = 'viewer_previous';
    case ViewerNext = 'viewer_next';
    case ViewerSmaller = 'viewer_smaller';
    case ViewerLarger = 'viewer_larger';
    case ViewerFit = 'viewer_fit';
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
    case OverflowSubtitle = 'overflow_subtitle';
    case OrderOnline = 'order_online';
    case OrderAndPickup = 'order_and_pickup';
    case OrderViaDelivery = 'order_via_delivery';
    case AlsoOrderVia = 'also_order_via';
    case ChooseGlaze = 'choose_glaze';
    case PriceFrom = 'price_from';
    case PriceWith = 'price_with';
    case PriceExtra = 'price_extra';
    case LogoAlt = 'logo_alt';
    case Halal = 'halal';
    case HalalRim = 'halal_rim';
    case HalalPromise = 'halal_promise';
    case Allergens = 'allergens';

    public function text(): string
    {
        return match ($this) {
            self::BoardTheme => __('Achtergrond', 'minomarkt'),
            self::BoardThemeLight => __('Licht', 'minomarkt'),
            self::BoardThemeDark => __('Donker', 'minomarkt'),
            self::BoardJump => __('Ga naar', 'minomarkt'),
            self::GroupTv => __('Voor de tv', 'minomarkt'),
            self::GroupPrint => __('Om te printen', 'minomarkt'),
            self::GroupFold => __('Om te vouwen', 'minomarkt'),
            self::SizeTv => __('1920 × 1080', 'minomarkt'),
            self::SizeA4Landscape => __('A4 liggend', 'minomarkt'),
            self::SizeA4Portrait => __('A4 staand', 'minomarkt'),
            self::SizeA5Portrait => __('A5 staand', 'minomarkt'),
            self::SizeA4Folded => __('A4 gevouwen', 'minomarkt'),
            self::ScreenOne => __('scherm', 'minomarkt'),
            self::ScreenMany => __('schermen', 'minomarkt'),
            self::PageOne => __('pagina', 'minomarkt'),
            self::PageMany => __("pagina's", 'minomarkt'),
            self::ScreenView => __('Bekijk %s', 'minomarkt'),
            self::ScreenDownload => __('Download', 'minomarkt'),
            self::ScreenCaptureFailed => __('Het scherm kon niet als bestand worden gemaakt.', 'minomarkt'),
            self::ScreenClose => __('Sluiten', 'minomarkt'),
            self::CardPrevious => __('Vorige van %s', 'minomarkt'),
            self::CardNext => __('Volgende van %s', 'minomarkt'),
            self::CardPosition => __('%1$s van %2$s', 'minomarkt'),
            self::CardAdd => __('Zet op de bon', 'minomarkt'),
            self::CardAddAll => __('Alle %s op de bon', 'minomarkt'),
            self::CardAddBoth => __('Beide op de bon', 'minomarkt'),
            self::CardRemove => __('Haal van de bon', 'minomarkt'),
            self::CardAddScreen => __('Alleen dit scherm', 'minomarkt'),
            self::CardAddPage => __('Alleen deze pagina', 'minomarkt'),
            self::CardRemoveScreen => __('Dit scherm eraf', 'minomarkt'),
            self::CardRemovePage => __('Deze pagina eraf', 'minomarkt'),
            self::CardOnReceipt => __('Op de bon', 'minomarkt'),
            self::CardOnly => __('Alleen %s.', 'minomarkt'),
            self::CardWhole => __('Het hele menu staat erop.', 'minomarkt'),
            self::ReceiptTitle => __('Jouw bon', 'minomarkt'),
            self::ReceiptEmpty => __('leeg', 'minomarkt'),
            self::ReceiptCount => __('%s gekozen', 'minomarkt'),
            self::ReceiptHint => __('Nog leeg. Kies "%s" bij een ontwerp, of download alles in één keer.', 'minomarkt'),
            self::ReceiptWhole => __('alle %s', 'minomarkt'),
            self::ReceiptPart => __('%1$s van %2$s', 'minomarkt'),
            self::ReceiptRemove => __('%s van de bon halen', 'minomarkt'),
            self::ReceiptRemoved => __('%s van de bon gehaald', 'minomarkt'),
            self::ReceiptClear => __('Bon leegmaken', 'minomarkt'),
            self::ReceiptCleared => __('Bon leeggemaakt', 'minomarkt'),
            self::ReceiptAgain => __('Zelfde als vorige keer', 'minomarkt'),
            self::ReceiptFormats => __('Printen als', 'minomarkt'),
            self::DownloadAll => __('Download alles (%s)', 'minomarkt'),
            self::DownloadAllShort => __('Alles (%s)', 'minomarkt'),
            self::DownloadSome => __('Download %s', 'minomarkt'),
            self::DownloadBusy => __('Even geduld, %1$s van %2$s klaar', 'minomarkt'),
            self::DownloadStop => __('Stoppen', 'minomarkt'),
            self::DownloadStopped => __('Gestopt, er is niets gedownload.', 'minomarkt'),
            self::DownloadRetry => __('Opnieuw proberen', 'minomarkt'),
            self::DownloadFailed => __('Niet alles is gelukt', 'minomarkt'),
            self::DownloadDone => __('%s is gedownload.', 'minomarkt'),
            self::DownloadDoneMany => __('%1$s bestanden gedownload, samen in %2$s.', 'minomarkt'),
            self::FailedPhoto => __('een foto laadt niet.', 'minomarkt'),
            self::FailedPhotoOf => __('de foto van %s laadt niet.', 'minomarkt'),
            self::FailedOffline => __('er is geen internet.', 'minomarkt'),
            self::FailedOther => __('het bestand kon niet worden gemaakt.', 'minomarkt'),
            self::ViewerPrevious => __('Vorige', 'minomarkt'),
            self::ViewerNext => __('Volgende', 'minomarkt'),
            self::ViewerSmaller => __('Kleiner', 'minomarkt'),
            self::ViewerLarger => __('Groter', 'minomarkt'),
            self::ViewerFit => __('Passend maken', 'minomarkt'),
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
            self::OverflowSubtitle => __('Ook op de kaart', 'minomarkt'),
            self::OrderOnline => __('Online bestellen en afhalen', 'minomarkt'),
            self::OrderAndPickup => __('Bestellen en afhalen', 'minomarkt'),
            self::OrderViaDelivery => __('Of bestel via', 'minomarkt'),
            self::AlsoOrderVia => __('Bestel ook via', 'minomarkt'),
            self::ChooseGlaze => __('Kies je glazuur', 'minomarkt'),
            self::PriceFrom => __('vanaf', 'minomarkt'),
            self::PriceWith => __('met %1$s + %2$s', 'minomarkt'),
            self::PriceExtra => __('%1$s + %2$s', 'minomarkt'),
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
