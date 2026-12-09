<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat\Telegram;

use App\ThirdParty\Notifications\Chat\ChatPlatform;
use App\ThirdParty\Notifications\Chat\PlatformMessage;

final readonly class TelegramOutboundMessage implements PlatformMessage
{
    public function __construct(
        public string $text,
        public ?TelegramKeyboard $keyboard,
        public SendOptions $options = new SendOptions(),
    ) {
    }

    public function platform(): ChatPlatform
    {
        return ChatPlatform::Telegram;
    }

    /**
     * @return array<string, mixed>|null
     */
    public function replyMarkup(): ?array
    {
        return $this->keyboard?->toPayload();
    }
}
