<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat\Telegram;

use App\ThirdParty\Notifications\Chat\ChatPlatform;
use App\ThirdParty\Notifications\Chat\ChatDocument;
use App\ThirdParty\Notifications\Chat\PlatformAck;

final readonly class TelegramAck implements PlatformAck
{
    private function __construct(
        public string $notice,
        public bool $showAlert,
        public ?TelegramOutboundMessage $message,
        public TelegramAckDelivery $delivery,
        public ?ChatDocument $document = null,
    ) {
    }

    public static function notice(string $notice, bool $showAlert): self
    {
        return new self($notice, $showAlert, null, TelegramAckDelivery::None);
    }

    public static function message(TelegramOutboundMessage $message, TelegramAckDelivery $delivery, string $notice = ''): self
    {
        return new self($notice, false, $message, $delivery);
    }

    public static function dismiss(string $notice): self
    {
        return new self($notice, false, null, TelegramAckDelivery::Dismiss);
    }

    public static function download(ChatDocument $document): self
    {
        return new self('', false, null, TelegramAckDelivery::None, $document);
    }

    public function platform(): ChatPlatform
    {
        return ChatPlatform::Telegram;
    }
}
