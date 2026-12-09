<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat\Telegram;

use App\Admin\Actor\AdministratorRegistry;
use App\Admin\Actor\AdminRole;
use App\Admin\Command\CommandCatalog;
use App\Admin\Command\CommandDescriptor;
use App\ThirdParty\Notifications\Chat\ChatCommandSyncer;
use App\ThirdParty\Notifications\Chat\ChatPlatform;

final readonly class TelegramCommandSyncer implements ChatCommandSyncer
{
    private const GROUP_CHAT_PREFIX = '-';

    private const COMMAND_MENU_TYPE = 'commands';

    public function __construct(
        private TelegramChannelRegistry $channels,
        private AdministratorRegistry $administrators,
    ) {
    }

    public function platform(): ChatPlatform
    {
        return ChatPlatform::Telegram;
    }

    public function sync(): void
    {
        foreach ($this->channels->all() as $channel) {
            if (!$channel->isReady() || $channel->secretToken === '') {
                continue;
            }

            $this->syncChannel($channel);
        }
    }

    public function syncChannel(TelegramChannelConfig $channel): void
    {
        $client = new TelegramClient($channel->botToken);

        $staffCommands = $this->toTelegramCommands(CommandCatalog::forRole(AdminRole::Staff));
        $ownerCommands = $this->toTelegramCommands(CommandCatalog::forRole(AdminRole::Owner));
        $owners = $this->ownerTelegramUserIds();

        $this->apply($client, $staffCommands, ['type' => 'default']);
        $this->showCommandMenu($client);

        foreach ($channel->chatIds as $chatId) {
            $isGroupChat = str_starts_with($chatId, self::GROUP_CHAT_PREFIX);
            $isOwnerChat = !$isGroupChat && in_array($chatId, $owners, true);

            $this->apply($client, $isOwnerChat ? $ownerCommands : $staffCommands, $this->chatScope($chatId));

            if (!$isGroupChat) {
                $this->showCommandMenu($client, $chatId);
                continue;
            }

            foreach ($owners as $ownerId) {
                $this->apply($client, $ownerCommands, $this->chatMemberScope($chatId, $ownerId));
            }
        }
    }

    private function showCommandMenu(TelegramClient $client, ?string $chatId = null): void
    {
        $result = $client->setChatMenuButton($chatId, ['type' => self::COMMAND_MENU_TYPE]);
        if (is_wp_error($result)) {
            throw new TelegramCommandSyncFailed('setChatMenuButton', $result);
        }
    }

    /**
     * @param list<array{command: string, description: string, is_ephemeral?: bool}> $commands
     * @param array<string, mixed>                                                   $scope
     */
    private function apply(TelegramClient $client, array $commands, array $scope): void
    {
        $result = $client->setMyCommands($commands, $scope);
        if (is_wp_error($result)) {
            throw new TelegramCommandSyncFailed('setMyCommands', $result);
        }
    }

    /**
     * @param list<CommandDescriptor> $descriptors
     * @return list<array{command: string, description: string, is_ephemeral?: bool}>
     */
    private function toTelegramCommands(array $descriptors): array
    {
        return array_map(
            static fn (CommandDescriptor $descriptor): array => $descriptor->ephemeralInGroup
                ? ['command' => $descriptor->name, 'description' => $descriptor->description, 'is_ephemeral' => true]
                : ['command' => $descriptor->name, 'description' => $descriptor->description],
            $descriptors,
        );
    }

    /**
     * @return array<string, mixed>
     */
    private function chatScope(string $chatId): array
    {
        return ['type' => 'chat', 'chat_id' => $chatId];
    }

    /**
     * @return array<string, mixed>
     */
    private function chatMemberScope(string $chatId, string $userId): array
    {
        return ['type' => 'chat_member', 'chat_id' => $chatId, 'user_id' => (int) $userId];
    }

    /**
     * @return list<string>
     */
    private function ownerTelegramUserIds(): array
    {
        $owners = [];
        foreach ($this->administrators->all() as $administrator) {
            if ($administrator->role !== AdminRole::Owner) {
                continue;
            }

            foreach ($administrator->accounts as $account) {
                if ($account->platform === ChatPlatform::Telegram && !in_array($account->externalId, $owners, true)) {
                    $owners[] = $account->externalId;
                }
            }
        }

        return $owners;
    }
}
