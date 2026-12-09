<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Blocks\MenuBook;

enum TrifoldField: string implements LayoutField
{
    case FlapEyebrow = 'trifold_flap_eyebrow';
    case FlapTitle = 'trifold_flap_title';
    case FlapCategories = 'trifold_flap_categories';
    case OrderTitle = 'trifold_order_title';
    case AddressNote = 'trifold_address_note';
    case QrLabel = 'trifold_qr_label';
    case QrTitle = 'trifold_qr_title';
    case QrRating = 'trifold_qr_rating';
    case QrNote = 'trifold_qr_note';
    case CoverTitle = 'trifold_cover_title';
    case CoverAccent = 'trifold_cover_accent';
    case CoverIntro = 'trifold_cover_intro';
    case CoverTagline = 'trifold_cover_tagline';
    case LeftEyebrow = 'trifold_left_eyebrow';
    case LeftTitle = 'trifold_left_title';
    case LeftCategories = 'trifold_left_categories';
    case LeftNote = 'trifold_left_note';
    case MiddleEyebrow = 'trifold_middle_eyebrow';
    case MiddleTitle = 'trifold_middle_title';
    case MiddleCategories = 'trifold_middle_categories';
    case MiddlePanelTitle = 'trifold_middle_panel_title';
    case MiddlePanelProducts = 'trifold_middle_panel_products';
    case RightEyebrow = 'trifold_right_eyebrow';
    case RightTitle = 'trifold_right_title';
    case RightCategories = 'trifold_right_categories';
    case RightBoxTitle = 'trifold_right_box_title';
    case RightBoxProducts = 'trifold_right_box_products';

    public function kind(): LayoutFieldKind
    {
        return match ($this) {
            self::FlapCategories, self::LeftCategories, self::MiddleCategories,
            self::RightCategories => LayoutFieldKind::Categories,
            self::MiddlePanelProducts, self::RightBoxProducts => LayoutFieldKind::Products,
            default => LayoutFieldKind::Text,
        };
    }

    public function label(): string
    {
        return match ($this) {
            self::FlapEyebrow => 'Buitenkant links · Bovenregel',
            self::FlapTitle => 'Buitenkant links · Titel (leeg = eerste categorie)',
            self::FlapCategories => 'Buitenkant links · Categorieën',
            self::OrderTitle => 'Buitenkant · Bestellen titel',
            self::AddressNote => 'Buitenkant · Adres toelichting',
            self::QrLabel => 'Buitenkant · QR-kaart label',
            self::QrTitle => 'Buitenkant · QR-kaart titel',
            self::QrRating => 'Buitenkant · QR-kaart beoordeling (leeg = verbergen)',
            self::QrNote => 'Buitenkant · QR-kaart notitie',
            self::CoverTitle => 'Voorkant · Titel',
            self::CoverAccent => 'Voorkant · Titel accent',
            self::CoverIntro => 'Voorkant · Intro',
            self::CoverTagline => 'Voorkant · Slogan',
            self::LeftEyebrow => 'Binnenkant links · Bovenregel',
            self::LeftTitle => 'Binnenkant links · Titel (leeg = eerste categorie)',
            self::LeftCategories => 'Binnenkant links · Categorieën',
            self::LeftNote => 'Binnenkant links · Notitie onder stijl',
            self::MiddleEyebrow => 'Binnenkant midden · Bovenregel',
            self::MiddleTitle => 'Binnenkant midden · Titel (leeg = eerste categorie)',
            self::MiddleCategories => 'Binnenkant midden · Categorieën',
            self::MiddlePanelTitle => 'Binnenkant midden · Donker paneel titel',
            self::MiddlePanelProducts => 'Binnenkant midden · Donker paneel producten',
            self::RightEyebrow => 'Binnenkant rechts · Bovenregel',
            self::RightTitle => 'Binnenkant rechts · Titel (leeg = eerste categorie)',
            self::RightCategories => 'Binnenkant rechts · Categorieën',
            self::RightBoxTitle => 'Binnenkant rechts · Kader titel',
            self::RightBoxProducts => 'Binnenkant rechts · Kader producten',
        };
    }

    public function defaultValue(): string
    {
        return match ($this) {
            self::FlapEyebrow => 'Snel en lekker',
            self::OrderTitle => 'Zo bestel je.',
            self::AddressNote => 'ruim gratis parkeren',
            self::QrLabel => 'QR · Thuisbezorgd',
            self::QrTitle => 'Laat bezorgen via Thuisbezorgd',
            self::CoverTitle => 'Elke dag',
            self::CoverAccent => 'vers.',
            self::CoverIntro => 'Afhalen, bezorgen en catering in Alkmaar.',
            self::CoverTagline => 'Pizza · Döner · Kapsalon · Schotels · 100% halal',
            self::LeftEyebrow => 'Uit de oven',
            self::LeftNote => 'Het complete menu staat op minomarkt.nl',
            self::MiddleEyebrow => '100% halal',
            self::MiddlePanelTitle => 'Spareribs',
            self::RightEyebrow => 'Dagelijks vers',
            self::RightBoxTitle => 'Döner box',
            default => '',
        };
    }
}
