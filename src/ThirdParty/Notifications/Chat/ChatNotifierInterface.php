<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat;

interface ChatNotifierInterface
{
    public function platform(): ChatPlatform;

    public function isConfigured(): bool;

    public function isEnabled(): bool;

    public function deliver(ChatNotificationPayload $payload): ChatNotifierOutcome;
}
