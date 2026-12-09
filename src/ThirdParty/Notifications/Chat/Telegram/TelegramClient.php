<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat\Telegram;

use App\Core\Http\JsonHttpClient;
use App\Core\Http\JsonHttpRequest;
use App\Core\Http\MultipartUpload;
use App\ThirdParty\Notifications\Chat\ChatDocument;

final class TelegramClient
{
    private const API_BASE = 'https://api.telegram.org/bot%s/%s';

    public function __construct(
        private readonly string $botToken,
        private readonly JsonHttpClient $http = new JsonHttpClient(),
    ) {
    }

    /**
     * @param array<string, mixed>|null $replyMarkup
     * @return array<string, mixed>|\WP_Error
     */
    public function sendMessage(string $chatId, string $text, ?array $replyMarkup = null, ?SendOptions $options = null): array|\WP_Error
    {
        $payload = $this->applySendOptions([
            'chat_id' => $chatId,
            'text' => $text,
            'parse_mode' => 'HTML',
        ], $options);

        if ($replyMarkup !== null) {
            $payload['reply_markup'] = $replyMarkup;
        }

        return $this->call('sendMessage', $payload);
    }

    /** @return array<string, mixed>|\WP_Error */
    public function sendDocument(string $chatId, ChatDocument $document): array|\WP_Error
    {
        return $this->call('sendDocument', [], new MultipartUpload(
            fields: ['chat_id' => $chatId, 'disable_notification' => 'true'],
            part: 'document',
            filename: $document->filename,
            mimeType: $document->mimeType,
            bytes: $document->bytes,
        ));
    }

    /**
     * @param array<string, mixed>|null $replyMarkup
     * @return array<string, mixed>|\WP_Error
     */
    public function editMessageText(string $chatId, int $messageId, string $text, ?array $replyMarkup = null, ?SendOptions $options = null): array|\WP_Error
    {
        $payload = $this->applySendOptions([
            'chat_id' => $chatId,
            'message_id' => $messageId,
            'text' => $text,
            'parse_mode' => 'HTML',
        ], $options);

        if ($replyMarkup !== null) {
            $payload['reply_markup'] = $replyMarkup;
        }

        return $this->call('editMessageText', $payload);
    }

    /**
     * @param array<string, mixed>|null $replyMarkup
     * @return array<string, mixed>|\WP_Error
     */
    public function editMessageReplyMarkup(string $chatId, int $messageId, ?array $replyMarkup = null): array|\WP_Error
    {
        $payload = [
            'chat_id' => $chatId,
            'message_id' => $messageId,
        ];

        if ($replyMarkup !== null) {
            $payload['reply_markup'] = $replyMarkup;
        }

        return $this->call('editMessageReplyMarkup', $payload);
    }

    /**
     * @param array<string, mixed>|null $replyMarkup
     * @return array<string, mixed>|\WP_Error
     */
    public function editEphemeralMessageText(string $chatId, int $receiverUserId, int $ephemeralMessageId, string $text, ?array $replyMarkup = null): array|\WP_Error
    {
        $payload = [
            'chat_id' => $chatId,
            'receiver_user_id' => $receiverUserId,
            'ephemeral_message_id' => $ephemeralMessageId,
            'text' => $text,
            'parse_mode' => 'HTML',
            'link_preview_options' => ['is_disabled' => true],
        ];

        if ($replyMarkup !== null) {
            $payload['reply_markup'] = $replyMarkup;
        }

        return $this->call('editEphemeralMessageText', $payload);
    }

    /**
     * @return array<string, mixed>|\WP_Error
     */
    public function deleteEphemeralMessage(string $chatId, int $receiverUserId, int $ephemeralMessageId): array|\WP_Error
    {
        return $this->call('deleteEphemeralMessage', [
            'chat_id' => $chatId,
            'receiver_user_id' => $receiverUserId,
            'ephemeral_message_id' => $ephemeralMessageId,
        ]);
    }

    /**
     * @return array<string, mixed>|\WP_Error
     */
    public function deleteMessage(string $chatId, int $messageId): array|\WP_Error
    {
        return $this->call('deleteMessage', [
            'chat_id' => $chatId,
            'message_id' => $messageId,
        ]);
    }

    public function answerCallbackQuery(string $callbackQueryId, string $text = '', bool $showAlert = false): bool
    {
        $result = $this->call('answerCallbackQuery', [
            'callback_query_id' => $callbackQueryId,
            'text' => $text,
            'show_alert' => $showAlert,
        ]);

        return !is_wp_error($result);
    }

    /**
     * @return array<string, mixed>|\WP_Error
     */
    public function pinChatMessage(string $chatId, int $messageId, bool $disableNotification = false): array|\WP_Error
    {
        return $this->call('pinChatMessage', [
            'chat_id' => $chatId,
            'message_id' => $messageId,
            'disable_notification' => $disableNotification,
        ]);
    }

    /**
     * @return array<string, mixed>|\WP_Error
     */
    public function unpinChatMessage(string $chatId, ?int $messageId = null): array|\WP_Error
    {
        $payload = ['chat_id' => $chatId];
        if ($messageId !== null) {
            $payload['message_id'] = $messageId;
        }

        return $this->call('unpinChatMessage', $payload);
    }

    /**
     * @return array<string, mixed>|\WP_Error
     */
    public function setWebhook(string $url, string $secretToken): array|\WP_Error
    {
        return $this->call('setWebhook', [
            'url' => $url,
            'secret_token' => $secretToken,
            'allowed_updates' => ['message', 'callback_query', 'my_chat_member'],
            'drop_pending_updates' => true,
        ]);
    }

    /**
     * @return array<string, mixed>|\WP_Error
     */
    public function deleteWebhook(): array|\WP_Error
    {
        return $this->call('deleteWebhook', ['drop_pending_updates' => true]);
    }

    /**
     * @param list<array{command: string, description: string, is_ephemeral?: bool}> $commands
     * @param array<string, mixed>|null $scope
     * @return array<string, mixed>|\WP_Error
     */
    public function setMyCommands(array $commands, ?array $scope = null): array|\WP_Error
    {
        $payload = ['commands' => $commands];
        if ($scope !== null) {
            $payload['scope'] = $scope;
        }

        return $this->call('setMyCommands', $payload);
    }

    /**
     * @param array<string, mixed>|null $scope
     * @return array<string, mixed>|\WP_Error
     */
    public function deleteMyCommands(?array $scope = null): array|\WP_Error
    {
        return $this->call('deleteMyCommands', $scope !== null ? ['scope' => $scope] : []);
    }

    /**
     * @param array<string, mixed>|null $menuButton
     * @return array<string, mixed>|\WP_Error
     */
    public function setChatMenuButton(?string $chatId = null, ?array $menuButton = null): array|\WP_Error
    {
        $payload = [];
        if ($chatId !== null) {
            $payload['chat_id'] = $chatId;
        }
        if ($menuButton !== null) {
            $payload['menu_button'] = $menuButton;
        }

        return $this->call('setChatMenuButton', $payload);
    }

    /**
     * @return array<string, mixed>|\WP_Error
     */
    public function createForumTopic(string $chatId, string $name, ?int $iconColor = null): array|\WP_Error
    {
        $payload = [
            'chat_id' => $chatId,
            'name' => $name,
        ];

        if ($iconColor !== null) {
            $payload['icon_color'] = $iconColor;
        }

        return $this->call('createForumTopic', $payload);
    }

    /**
     * @return array<string, mixed>|\WP_Error
     */
    public function getChat(string $chatId): array|\WP_Error
    {
        return $this->call('getChat', ['chat_id' => $chatId]);
    }

    /**
     * @return array<string, mixed>|\WP_Error
     */
    public function getChatMember(string $chatId, int $userId): array|\WP_Error
    {
        return $this->call('getChatMember', ['chat_id' => $chatId, 'user_id' => $userId]);
    }

    /**
     * @return array<string, mixed>|\WP_Error
     */
    public function getWebhookInfo(): array|\WP_Error
    {
        return $this->call('getWebhookInfo', []);
    }

    /**
     * @return array<string, mixed>|\WP_Error
     */
    public function getMe(): array|\WP_Error
    {
        return $this->call('getMe', []);
    }

    /**
     * @param array<string, mixed> $payload
     * @return array<string, mixed>
     */
    private function applySendOptions(array $payload, ?SendOptions $options): array
    {
        $payload['link_preview_options'] = ['is_disabled' => $options === null || $options->linkPreviewDisabled];

        if ($options === null) {
            return $payload;
        }

        if ($options->disableNotification) {
            $payload['disable_notification'] = true;
        }

        if ($options->protectContent) {
            $payload['protect_content'] = true;
        }

        if ($options->messageThreadId !== null) {
            $payload['message_thread_id'] = $options->messageThreadId;
        }

        if ($options->replyParameters !== null) {
            $payload['reply_parameters'] = $options->replyParameters->toPayload();
        }

        if ($options->ephemeral !== null) {
            $payload['ephemeral_message_parameters'] = $options->ephemeral->toPayload();
        }

        return $payload;
    }

    /**
     * @param array<string, mixed> $payload
     * @return array<string, mixed>|\WP_Error
     */
    private function call(string $method, array $payload, ?MultipartUpload $upload = null): array|\WP_Error
    {
        $result = $this->http->send(new JsonHttpRequest(
            method: 'POST',
            url: sprintf(self::API_BASE, $this->botToken, $method),
            body: $upload === null ? $payload : null,
            upload: $upload,
        ));

        if (is_wp_error($result)) {
            return $result;
        }

        if (!$result->isSuccess()) {
            $description = (string) ($result->body['description'] ?? '');
            $message = $description !== '' ? $description : sprintf('Telegram %s returned HTTP %d', $method, $result->status);
            error_log(sprintf('[Mino Telegram %s] HTTP %d · %s', $method, $result->status, $message));

            $parameters = is_array($result->body['parameters'] ?? null) ? $result->body['parameters'] : [];

            return new \WP_Error(
                'telegram_api_error',
                $message,
                ['status' => $result->status, 'method' => $method, 'retry_after' => (int) ($parameters['retry_after'] ?? 0)],
            );
        }

        return $result->body;
    }
}
