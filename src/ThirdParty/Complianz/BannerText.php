<?php

declare(strict_types=1);

namespace App\ThirdParty\Complianz;

enum BannerText: string
{
    case Header = 'header';
    case AcceptOptin = 'accept_optin';
    case AcceptOptout = 'accept_optout';
    case ManageConsent = 'manage_consent';
    case ManageOptions = 'manage_options';
    case SaveSettings = 'save_settings';
    case Dismiss = 'dismiss';
    case MessageOptin = 'message_optin';
    case MessageOptout = 'message_optout';
    case CategoryFunctional = 'category_functional';
    case CategoryPreferences = 'category_preferences';
    case CategoryStatistics = 'category_statistics';
    case CategoryMarketing = 'category_marketing';
    case FunctionalText = 'functional_text';
    case PreferencesText = 'preferences_text';
    case StatisticsText = 'statistics_text';
    case StatisticsTextAnonymous = 'statistics_text_anonymous';
    case MarketingText = 'marketing_text';
}
