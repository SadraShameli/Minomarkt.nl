<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat;

use App\Admin\Interaction\UnmigratedInteractionHandler;

interface ChatPlatformModule
{
    public function platform(): ChatPlatform;

    public function presenter(): ChatPresenter;

    public function transport(): ChatTransport;

    public function webhookAdapter(): ChatWebhookAdapter;

    public function commandSyncer(): ChatCommandSyncer;

    public function webhookRegistrar(): ChatWebhookRegistrar;

    /**
     * @return list<ChatNotifierInterface>
     */
    public function notifiers(): array;

    /**
     * @return list<UnmigratedInteractionHandler>
     */
    public function unmigratedHandlers(): array;
}
