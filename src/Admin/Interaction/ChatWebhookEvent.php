<?php

declare(strict_types=1);

namespace App\Admin\Interaction;

final readonly class ChatWebhookEvent
{
    private function __construct(
        public ChatWebhookEventKind $kind,
        public ?IncomingInteraction $interaction,
        public ?ChatSystemNotice $systemNotice,
    ) {
    }

    public static function interaction(IncomingInteraction $interaction): self
    {
        return new self(ChatWebhookEventKind::Interaction, $interaction, null);
    }

    public static function systemNotice(ChatSystemNotice $notice): self
    {
        return new self(ChatWebhookEventKind::SystemNotice, null, $notice);
    }

    public static function ignore(): self
    {
        return new self(ChatWebhookEventKind::Ignore, null, null);
    }
}
