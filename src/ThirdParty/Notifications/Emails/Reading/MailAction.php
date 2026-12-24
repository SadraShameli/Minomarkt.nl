<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Emails\Reading;

enum MailAction: string
{
    case SetPassword = '/[?&]action=(?:rp|resetpass)\b/';
    case ConfirmRequest = '/[?&]action=confirmaction\b/';
    case ConfirmEmail = '/[?&](?:newuseremail|adminhash)=/';
    case StartRecovery = '/[?&]action=enter_recovery_mode\b/';
    case DownloadData = '/\/wp-personal-data-exports\//';
    case Approve = '/\/comment\.php\?action=approve\b/';
    case Trash = '/\/comment\.php\?action=(?:trash|delete)\b/';
    case Spam = '/\/comment\.php\?action=spam\b/';
    case PendingReviews = '/[?&]comment_status=moderated\b/';
    case AllReviews = '/#comments$/';
    case Review = '/#comment-\d+$/';
    case DataRequests = '/\/wp-admin\/(?:export|erase)-personal-data\.php/';
    case Plugins = '/\/wp-admin\/plugins\.php/';
    case Themes = '/\/wp-admin\/themes\.php/';
    case Updates = '/\/wp-admin\/update-core\.php/';
    case WordPressVersion = '/\/wp-admin\/about\.php/';
    case Forums = '/wordpress\.org\/support\/forums/';
    case EditScreen = '/\/wp-admin\/post\.php\?post=\d+/';

    public static function fromUrl(string $url): ?self
    {
        return array_find(self::cases(), static fn (self $action): bool => preg_match($action->value, $url) === 1);
    }

    public function label(): ?string
    {
        return match ($this) {
            self::SetPassword => __('Wachtwoord instellen', 'minomarkt'),
            self::ConfirmRequest => __('Verzoek bevestigen', 'minomarkt'),
            self::ConfirmEmail => __('E-mailadres bevestigen', 'minomarkt'),
            self::StartRecovery => __('Herstelmodus starten', 'minomarkt'),
            self::DownloadData => __('Gegevens downloaden', 'minomarkt'),
            self::Approve => __('Goedkeuren', 'minomarkt'),
            self::Trash => __('Naar de prullenbak', 'minomarkt'),
            self::Spam => __('Als spam markeren', 'minomarkt'),
            self::PendingReviews => __('Reacties die op goedkeuring wachten', 'minomarkt'),
            self::AllReviews => __('Alle reacties bekijken', 'minomarkt'),
            self::Review => __('Reactie bekijken', 'minomarkt'),
            self::DataRequests => __('Verzoeken bekijken', 'minomarkt'),
            self::Plugins => __('Plugins bekijken', 'minomarkt'),
            self::Themes => __('Thema’s bekijken', 'minomarkt'),
            self::Updates => __('Updates bekijken', 'minomarkt'),
            self::WordPressVersion => __('Over deze versie', 'minomarkt'),
            self::Forums => __('Naar de WordPress-forums', 'minomarkt'),
            self::EditScreen => null,
        };
    }

    public function isMain(): bool
    {
        return !in_array($this, [self::Trash, self::Spam, self::PendingReviews, self::AllReviews, self::WordPressVersion, self::Forums], true);
    }
}
