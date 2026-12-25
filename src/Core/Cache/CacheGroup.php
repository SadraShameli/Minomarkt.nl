<?php

declare(strict_types=1);

namespace App\Core\Cache;

enum CacheGroup: string
{
    case RateLimit = 'mino_rl';
    case Postcode = 'mino_postcode';
    case MagicToken = 'mino_magic';
    case FlashNotice = 'mino_notice';
    case FormStart = 'mino_form_start';
    case PickupSlots = 'mino_pickup_slots';
    case Bundle = 'mino_bundle_cache';
    case OptionGroups = 'mino_option_groups';
    case MenuSections = 'mino_menu_sections';
    case MenuHtml = 'mino_menu_html';
    case BlockFields = 'mino_block_fields';
    case CartExtras = 'mino_cart_extras';
    case AdminConfirm = 'mino_admin_confirm';
    case ChatUpdateDedup = 'mino_chat_update';
    case ChatBotIdentity = 'mino_chat_bot_identity';
    case SearchField = 'mino_search_field';
    case SiteSearch = 'mino_site_search';
    case Analytics = 'mino_analytics';
    case SettingNames = 'mino_setting_names';

    public function holdsState(): bool
    {
        return match ($this) {
            self::RateLimit, self::MagicToken, self::FlashNotice, self::FormStart, self::AdminConfirm, self::ChatUpdateDedup => true,
            self::Postcode, self::PickupSlots, self::Bundle, self::OptionGroups, self::MenuSections, self::MenuHtml,
            self::BlockFields, self::CartExtras, self::ChatBotIdentity, self::SearchField, self::SiteSearch, self::Analytics, self::SettingNames => false,
        };
    }

    public function needsObjectCache(): bool
    {
        return $this === self::SearchField;
    }
}
