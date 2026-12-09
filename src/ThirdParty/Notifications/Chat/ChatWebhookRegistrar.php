<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat;

interface ChatWebhookRegistrar
{
    public function platform(): ChatPlatform;

    /**
     * @return list<ChatEndpointStatus>
     */
    public function status(): array;

    /**
     * @return list<ChatEndpointStatus>
     */
    public function sync(): array;
}
