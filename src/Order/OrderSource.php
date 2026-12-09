<?php

declare(strict_types=1);

namespace App\Order;

enum OrderSource: string
{
    case GoogleBusiness = 'google_business';
    case GoogleAds = 'google_ads';
    case SearchEngine = 'search';
    case Instagram = 'instagram';
    case Facebook = 'facebook';
    case TikTok = 'tiktok';
    case QrCode = 'qr';
    case Email = 'email';
    case ReorderLink = 'reorder_link';
    case Campaign = 'campaign';
    case Referral = 'referral';
    case Direct = 'direct';
    case Admin = 'admin';
    case Unknown = 'unknown';

    public function label(): string
    {
        return match ($this) {
            self::GoogleBusiness => __('Google Bedrijfsprofiel', 'minomarkt'),
            self::GoogleAds => __('Google Ads', 'minomarkt'),
            self::SearchEngine => __('Zoekmachine', 'minomarkt'),
            self::Instagram => __('Instagram', 'minomarkt'),
            self::Facebook => __('Facebook', 'minomarkt'),
            self::TikTok => __('TikTok', 'minomarkt'),
            self::QrCode => __('QR-code', 'minomarkt'),
            self::Email => __('E-mail', 'minomarkt'),
            self::ReorderLink => __('Opnieuw-bestellen-link', 'minomarkt'),
            self::Campaign => __('Campagne', 'minomarkt'),
            self::Referral => __('Verwijzende website', 'minomarkt'),
            self::Direct => __('Direct', 'minomarkt'),
            self::Admin => __('Beheer', 'minomarkt'),
            self::Unknown => __('Onbekend', 'minomarkt'),
        };
    }
}
