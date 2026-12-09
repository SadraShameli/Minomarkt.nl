<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat\Telegram;

use App\Admin\Command\CommandCatalog;
use App\Admin\Command\CommandKey;
use App\Admin\Interaction\Ack;
use App\Admin\Interaction\ActionRefCodec;
use App\Admin\Interaction\ActionRefSecret;
use App\Admin\Interaction\ChatConversation;
use App\Admin\Interaction\ChatSystemNotice;
use App\Admin\Interaction\ChatSystemNoticeKind;
use App\Admin\Interaction\ChatWebhookEvent;
use App\Admin\Interaction\IncomingActor;
use App\Admin\Interaction\IncomingInteraction;
use App\Admin\Interaction\InteractionKind;
use App\Core\Cache\Cache;
use App\Core\Cache\CacheGroup;
use App\Product\Availability\AvailabilityCatalog;
use App\ThirdParty\Notifications\Chat\ChatPlatform;
use App\ThirdParty\Notifications\Chat\ChatWebhookAdapter;
use App\ThirdParty\Notifications\Chat\ChatWebhookThrottle;

final readonly class TelegramWebhookAdapter implements ChatWebhookAdapter
{
    private const ROUTE_PATTERN = 'telegram/webhook/(?P<channel>[A-Za-z0-9]+)';

    private const CHANNEL_PARAM = 'channel';

    private const SECRET_HEADER = 'x_telegram_bot_api_secret_token';

    private const COMMAND_PREFIX = '/';

    private const START_COMMAND = '/start';

    private const PRIVATE_CHAT_TYPE = 'private';

    /** @var list<string> */
    private const REMOVED_STATUSES = ['left', 'kicked'];

    private const ADMINISTRATOR_STATUS = 'administrator';

    public function __construct(
        private TelegramChannelRegistry $channels,
        private TelegramChatPresenter $presenter,
        private TelegramChatTransport $transport,
        private TelegramForumTopics $topics,
        private AvailabilityCatalog $availability,
    ) {
    }

    public function platform(): ChatPlatform
    {
        return ChatPlatform::Telegram;
    }

    public function routePattern(): string
    {
        return self::ROUTE_PATTERN;
    }

    public function guard(\WP_REST_Request $request): ?\WP_REST_Response
    {
        if (ChatWebhookThrottle::exceedsVolume($this->platform())) {
            return new \WP_REST_Response(['ok' => false], 429);
        }

        $channel = $this->channel($request);
        if ($channel === null || !$channel->isReady()) {
            return new \WP_REST_Response(['ok' => true], 200);
        }

        if (ChatWebhookThrottle::blocksAuthentication($this->platform())) {
            return new \WP_REST_Response(['ok' => false], 429);
        }

        $providedSecret = (string) $request->get_header(self::SECRET_HEADER);
        if ($channel->secretToken === '' || !hash_equals($channel->secretToken, $providedSecret)) {
            ChatWebhookThrottle::recordAuthenticationFailure($this->platform());

            return new \WP_REST_Response(['ok' => false], 401);
        }

        return null;
    }

    public function normalize(\WP_REST_Request $request): ChatWebhookEvent
    {
        $channel = $this->channel($request);
        $update = $request->get_json_params();

        if ($channel === null || !is_array($update)) {
            return ChatWebhookEvent::ignore();
        }

        $updateId = is_int($update['update_id'] ?? null) ? $channel->channelId() . '_' . $update['update_id'] : '';

        if (is_array($update['callback_query'] ?? null)) {
            return $this->callback($update['callback_query'], $updateId, $channel);
        }

        if (is_array($update['message'] ?? null)) {
            return $this->message($update['message'], $updateId, $channel);
        }

        if (is_array($update['my_chat_member'] ?? null)) {
            return $this->membership($update['my_chat_member'], $channel);
        }

        return ChatWebhookEvent::ignore();
    }

    public function respond(ChatWebhookEvent $event, ?Ack $ack): \WP_REST_Response
    {
        if ($ack !== null && $event->interaction !== null) {
            $this->transport->answer($event->interaction->handle, $this->presenter->presentAck($ack));
        }

        $notice = $event->systemNotice;
        if ($notice !== null && $notice->kind === ChatSystemNoticeKind::BotPromoted) {
            $channel = $this->channels->findByChannelId($notice->conversation->botId);
            if ($channel !== null && $channel->isReady()) {
                $this->topics->ensureTopics($channel);
            }
        }

        return new \WP_REST_Response(['ok' => true], 200);
    }

    /**
     * @param array<string, mixed> $callback
     */
    private function callback(array $callback, string $updateId, TelegramChannelConfig $channel): ChatWebhookEvent
    {
        $callbackId = (string) ($callback['id'] ?? '');
        if ($callbackId === '') {
            return ChatWebhookEvent::ignore();
        }

        $from = TelegramFrom::fromArray(is_array($callback['from'] ?? null) ? $callback['from'] : []);
        $message = is_array($callback['message'] ?? null) ? $callback['message'] : [];
        $chat = is_array($message['chat'] ?? null) ? $message['chat'] : [];
        $data = (string) ($callback['data'] ?? '');
        $handle = new TelegramInteractionHandle(
            channel: $channel,
            from: $from,
            chatId: (string) ($chat['id'] ?? ''),
            chatType: (string) ($chat['type'] ?? ''),
            threadId: $this->threadId($message),
            messageId: (int) ($message['message_id'] ?? 0),
            callbackQueryId: $callbackId,
            commandName: '',
            callbackData: $data,
            ephemeralMessageId: (int) ($message['ephemeral_message_id'] ?? 0),
        );

        return ChatWebhookEvent::interaction(new IncomingInteraction(
            kind: InteractionKind::ButtonTap,
            updateId: $updateId,
            actor: new IncomingActor(ChatPlatform::Telegram, $from->id, $from->displayName()),
            conversation: $this->conversation($handle),
            command: null,
            commandArguments: [],
            actionRef: ActionRefCodec::decode($data, ChatPlatform::Telegram, ActionRefSecret::for(ChatPlatform::Telegram))
                ?? LegacyCallbackTranslator::translate($data, $channel, $this->availability),
            formValue: null,
            handle: $handle,
            conversationAllowed: $this->isAllowed($channel, $from, $handle->chatId),
        ));
    }

    /**
     * @param array<string, mixed> $message
     */
    private function message(array $message, string $updateId, TelegramChannelConfig $channel): ChatWebhookEvent
    {
        $from = TelegramFrom::fromArray(is_array($message['from'] ?? null) ? $message['from'] : []);
        $chat = is_array($message['chat'] ?? null) ? $message['chat'] : [];
        $chatId = (string) ($chat['id'] ?? '');
        $migratedTo = $message['migrate_to_chat_id'] ?? null;

        if (is_int($migratedTo) || is_string($migratedTo)) {
            return $channel->isAuthorizedChat($chatId)
                ? ChatWebhookEvent::systemNotice(new ChatSystemNotice(
                    kind: ChatSystemNoticeKind::ConversationMigrated,
                    conversation: new ChatConversation(ChatPlatform::Telegram, $chatId, null, true, $channel->channelId()),
                    replacementConversationId: (string) $migratedTo,
                ))
                : ChatWebhookEvent::ignore();
        }

        $text = trim((string) ($message['text'] ?? ''));
        if (!str_starts_with($text, self::COMMAND_PREFIX)) {
            return $text !== '' && (string) ($chat['type'] ?? '') === self::PRIVATE_CHAT_TYPE
                ? $this->formReply($message, $text, $updateId, $channel, $from, $chatId)
                : ChatWebhookEvent::ignore();
        }

        $parts = preg_split('/\s+/', $text) ?: [];
        [$commandName, $botSuffix] = array_pad(explode('@', (string) ($parts[0] ?? ''), 2), 2, null);
        $allowed = $this->isAllowed($channel, $from, $chatId);

        if ($allowed && $botSuffix !== null && !$this->matchesBotUsername((string) $botSuffix, $channel)) {
            return ChatWebhookEvent::ignore();
        }

        $name = strtolower((string) $commandName);
        $handle = new TelegramInteractionHandle(
            channel: $channel,
            from: $from,
            chatId: $chatId,
            chatType: (string) ($chat['type'] ?? ''),
            threadId: $this->threadId($message),
            messageId: (int) ($message['message_id'] ?? 0),
            callbackQueryId: '',
            commandName: $name,
            callbackData: '',
            ephemeralMessageId: (int) ($message['ephemeral_message_id'] ?? 0),
        );

        return ChatWebhookEvent::interaction(new IncomingInteraction(
            kind: InteractionKind::Command,
            updateId: $updateId,
            actor: new IncomingActor(ChatPlatform::Telegram, $from->id, $from->displayName()),
            conversation: $this->conversation($handle),
            command: $name === self::START_COMMAND ? CommandKey::Menu : CommandCatalog::find($name)?->key,
            commandArguments: array_values(array_slice($parts, 1)),
            actionRef: null,
            formValue: null,
            handle: $handle,
            conversationAllowed: $allowed,
            commandName: ltrim($name, self::COMMAND_PREFIX),
        ));
    }

    /**
     * @param array<string, mixed> $message
     */
    private function formReply(array $message, string $text, string $updateId, TelegramChannelConfig $channel, TelegramFrom $from, string $chatId): ChatWebhookEvent
    {
        $handle = new TelegramInteractionHandle(
            channel: $channel,
            from: $from,
            chatId: $chatId,
            chatType: self::PRIVATE_CHAT_TYPE,
            threadId: null,
            messageId: (int) ($message['message_id'] ?? 0),
            callbackQueryId: '',
            commandName: '',
            callbackData: '',
        );

        return ChatWebhookEvent::interaction(new IncomingInteraction(
            kind: InteractionKind::FormSubmit,
            updateId: $updateId,
            actor: new IncomingActor(ChatPlatform::Telegram, $from->id, $from->displayName()),
            conversation: $this->conversation($handle),
            command: null,
            commandArguments: [],
            actionRef: null,
            formValue: $text,
            handle: $handle,
            conversationAllowed: $this->isAllowed($channel, $from, $chatId),
        ));
    }

    /**
     * @param array<string, mixed> $update
     */
    private function membership(array $update, TelegramChannelConfig $channel): ChatWebhookEvent
    {
        $chat = is_array($update['chat'] ?? null) ? $update['chat'] : [];
        $chatId = (string) ($chat['id'] ?? '');
        $old = is_array($update['old_chat_member'] ?? null) ? $update['old_chat_member'] : [];
        $new = is_array($update['new_chat_member'] ?? null) ? $update['new_chat_member'] : [];
        $oldStatus = (string) ($old['status'] ?? '');
        $newStatus = (string) ($new['status'] ?? '');

        if ($chatId === '' || !$channel->isAuthorizedChat($chatId) || $oldStatus === $newStatus) {
            return ChatWebhookEvent::ignore();
        }

        $kind = match (true) {
            in_array($newStatus, self::REMOVED_STATUSES, true) => ChatSystemNoticeKind::BotRemoved,
            $newStatus === self::ADMINISTRATOR_STATUS => ChatSystemNoticeKind::BotPromoted,
            default => null,
        };

        if ($kind === null) {
            return ChatWebhookEvent::ignore();
        }

        return ChatWebhookEvent::systemNotice(new ChatSystemNotice(
            kind: $kind,
            conversation: new ChatConversation(
                ChatPlatform::Telegram,
                $chatId,
                null,
                (string) ($chat['type'] ?? '') !== self::PRIVATE_CHAT_TYPE,
                $channel->channelId(),
            ),
            replacementConversationId: null,
        ));
    }

    private function channel(\WP_REST_Request $request): ?TelegramChannelConfig
    {
        return $this->channels->findByChannelId((string) $request->get_param(self::CHANNEL_PARAM));
    }

    private function conversation(TelegramInteractionHandle $handle): ChatConversation
    {
        return new ChatConversation(
            platform: ChatPlatform::Telegram,
            conversationId: $handle->chatId,
            threadId: $handle->threadId !== null ? (string) $handle->threadId : null,
            isGroup: !$handle->isPrivateChat(),
            botId: $handle->channel->channelId(),
        );
    }

    /**
     * @param array<string, mixed> $message
     */
    private function threadId(array $message): ?int
    {
        $threadId = $message['message_thread_id'] ?? null;

        return is_int($threadId) && $threadId > 0 ? $threadId : null;
    }

    private function isAllowed(TelegramChannelConfig $channel, TelegramFrom $from, string $chatId): bool
    {
        return $channel->isAuthorizedChat($from->id) || $channel->isAuthorizedChat($chatId);
    }

    private function matchesBotUsername(string $suffix, TelegramChannelConfig $channel): bool
    {
        $expected = $this->botUsername($channel);

        return $expected === null || strcasecmp($expected, $suffix) === 0;
    }

    private function botUsername(TelegramChannelConfig $channel): ?string
    {
        return Cache::for(CacheGroup::ChatBotIdentity, HOUR_IN_SECONDS)->remember(
            $this->platform()->value . '_username_' . $channel->channelId(),
            static function () use ($channel): ?string {
                $me = (new TelegramClient($channel->botToken))->getMe();
                if (is_wp_error($me)) {
                    return null;
                }

                $result = is_array($me['result'] ?? null) ? $me['result'] : [];
                $username = trim((string) ($result['username'] ?? ''));

                return $username !== '' ? $username : null;
            },
        );
    }
}
