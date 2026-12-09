<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat\Telegram;

use App\Admin\Actor\AdministratorRegistry;
use App\Product\Availability\AvailabilityCatalog;
use App\ThirdParty\Notifications\Chat\ChatCommandSyncer;
use App\ThirdParty\Notifications\Chat\ChatPlatform;
use App\ThirdParty\Notifications\Chat\ChatPlatformModule;
use App\ThirdParty\Notifications\Chat\ChatPresenter;
use App\ThirdParty\Notifications\Chat\ChatTransport;
use App\ThirdParty\Notifications\Chat\ChatWebhookAdapter;
use App\ThirdParty\Notifications\Chat\ChatWebhookRegistrar;

final readonly class TelegramPlatformModule implements ChatPlatformModule
{
    private TelegramChatPresenter $presenter;

    private TelegramChatTransport $transport;

    private TelegramWebhookAdapter $webhookAdapter;

    private TelegramChatNotifier $notifier;

    private function __construct(
        TelegramChannelRegistry $channels,
        TelegramForumTopics $topics,
        private TelegramCommandSyncer $commandSyncer,
        private TelegramWebhookRegistrar $webhookRegistrar,
        private LegacyTelegramCallbackBridge $legacyCallbacks,
        AvailabilityCatalog $availability,
    ) {
        $this->presenter = new TelegramChatPresenter();
        $this->transport = new TelegramChatTransport($channels, $topics);
        $this->webhookAdapter = new TelegramWebhookAdapter($channels, $this->presenter, $this->transport, $topics, $availability);
        $this->notifier = new TelegramChatNotifier($this->presenter, $this->transport, $channels, $topics);
    }

    public static function create(AdministratorRegistry $administrators): self
    {
        $channels = new TelegramChannelRegistry();
        $topics = new TelegramForumTopics();
        $commandSyncer = new TelegramCommandSyncer($channels, $administrators);
        $availability = new AvailabilityCatalog();

        return new self(
            channels: $channels,
            topics: $topics,
            commandSyncer: $commandSyncer,
            webhookRegistrar: new TelegramWebhookRegistrar($channels, new WebhookManager($channels, $administrators, $commandSyncer, $topics), $topics),
            legacyCallbacks: new LegacyTelegramCallbackBridge(),
            availability: $availability,
        );
    }

    public function platform(): ChatPlatform
    {
        return ChatPlatform::Telegram;
    }

    public function presenter(): ChatPresenter
    {
        return $this->presenter;
    }

    public function transport(): ChatTransport
    {
        return $this->transport;
    }

    public function webhookAdapter(): ChatWebhookAdapter
    {
        return $this->webhookAdapter;
    }

    public function commandSyncer(): ChatCommandSyncer
    {
        return $this->commandSyncer;
    }

    public function webhookRegistrar(): ChatWebhookRegistrar
    {
        return $this->webhookRegistrar;
    }

    public function notifiers(): array
    {
        return [$this->notifier];
    }

    public function unmigratedHandlers(): array
    {
        return [$this->legacyCallbacks];
    }
}
