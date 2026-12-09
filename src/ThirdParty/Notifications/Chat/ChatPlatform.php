<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat;

use App\Admin\Actor\AdministratorRegistry;
use App\ThirdParty\Notifications\Chat\Telegram\TelegramPlatformModule;

enum ChatPlatform: string
{
    case Telegram = 'telegram';

    public function label(): string
    {
        return match ($this) {
            self::Telegram => 'Telegram',
        };
    }

    public function capabilities(): ChatPlatformCapabilities
    {
        return match ($this) {
            self::Telegram => new ChatPlatformCapabilities(
                maxMessageLength: 4096,
                maxButtonsPerRow: 8,
                maxButtonRows: 100,
                maxCallbackIdLength: 64,
                supportsEditing: true,
                supportsEphemeralReplies: true,
                supportsThreads: true,
                supportsSelects: false,
                supportsModals: false,
                supportsFreeTextReplies: true,
                requiresDeferredAcknowledgement: false,
            ),
        };
    }

    public function module(AdministratorRegistry $administrators): ChatPlatformModule
    {
        return match ($this) {
            self::Telegram => TelegramPlatformModule::create($administrators),
        };
    }

    /**
     * @return list<ChatPlatformModule>
     */
    public static function modules(AdministratorRegistry $administrators): array
    {
        return array_map(static fn (self $platform): ChatPlatformModule => $platform->module($administrators), self::cases());
    }

    /**
     * @return array<string, string>
     */
    public static function choices(): array
    {
        $choices = [];
        foreach (self::cases() as $platform) {
            $choices[$platform->value] = $platform->label();
        }

        return $choices;
    }
}
