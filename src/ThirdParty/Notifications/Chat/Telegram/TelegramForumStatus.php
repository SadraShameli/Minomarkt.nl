<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat\Telegram;

enum TelegramForumStatus: string
{
    case Ready = 'ready';

    case NotForum = 'not_forum';

    case MissingRights = 'missing_rights';

    case Unreachable = 'unreachable';

    public function label(): string
    {
        return match ($this) {
            self::Ready => __('forumtopics actief', 'minomarkt'),
            self::NotForum => __('geen forum, berichten zonder topic', 'minomarkt'),
            self::MissingRights => __('bot mist beheerrecht "Topics beheren", berichten zonder topic', 'minomarkt'),
            self::Unreachable => __('chat niet bereikbaar', 'minomarkt'),
        };
    }
}
