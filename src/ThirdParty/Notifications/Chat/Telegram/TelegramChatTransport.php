<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat\Telegram;

use App\Admin\Interaction\ChatConversation;
use App\Admin\Interaction\ContinuationHandle;
use App\Admin\Interaction\InteractionHandle;
use App\ThirdParty\Notifications\Chat\ChatDocument;
use App\ThirdParty\Notifications\Chat\ChatDeliveryResult;
use App\ThirdParty\Notifications\Chat\ChatPlatform;
use App\ThirdParty\Notifications\Chat\ChatTransport;
use App\ThirdParty\Notifications\Chat\MessageRef;
use App\ThirdParty\Notifications\Chat\PlatformAck;
use App\ThirdParty\Notifications\Chat\PlatformMessage;

final readonly class TelegramChatTransport implements ChatTransport
{
    private const NOT_MODIFIED = 'message is not modified';

    private const TARGET_MISSING = 'message to edit not found';

    private const STATUS_TOO_MANY_REQUESTS = 429;

    /** @var list<int> */
    private const PERMANENT_STATUSES = [400, 403, 404];

    public function __construct(
        private TelegramChannelRegistry $channels,
        private TelegramForumTopics $topics,
    ) {
    }

    public function platform(): ChatPlatform
    {
        return ChatPlatform::Telegram;
    }

    public function send(ChatConversation $conversation, PlatformMessage $message): ChatDeliveryResult
    {
        $channel = $this->channelFor($conversation->botId, $conversation->conversationId);
        if ($channel === null || !$message instanceof TelegramOutboundMessage) {
            return ChatDeliveryResult::failed(true);
        }

        $client = new TelegramClient($channel->botToken);
        $thread = $this->threadId($conversation->threadId);
        $result = $client->sendMessage($conversation->conversationId, $message->text, $message->replyMarkup(), $message->options->inThread($thread));

        if ($thread !== null && is_wp_error($result) && TelegramForumTopics::isThreadMissing($result)) {
            $this->topics->forget($channel, $conversation->conversationId, $thread);
            $result = $client->sendMessage($conversation->conversationId, $message->text, $message->replyMarkup(), $message->options->inThread(null));
            $thread = null;
        }

        return $this->deliveryResult($result, $channel, $conversation->conversationId, $thread !== null ? (string) $thread : null);
    }

    public function edit(ChatConversation $conversation, MessageRef $target, PlatformMessage $message): ChatDeliveryResult
    {
        $channel = $this->channelFor($target->botId !== '' ? $target->botId : $conversation->botId, $conversation->conversationId);
        if ($channel === null || !$message instanceof TelegramOutboundMessage) {
            return ChatDeliveryResult::failed(true);
        }

        $result = (new TelegramClient($channel->botToken))->editMessageText(
            $target->conversationId,
            (int) $target->messageId,
            $message->text,
            $message->replyMarkup(),
        );

        if (is_wp_error($result)) {
            $error = $result->get_error_message();

            if (stripos($error, self::NOT_MODIFIED) !== false) {
                return ChatDeliveryResult::ok($target);
            }

            if (stripos($error, self::TARGET_MISSING) !== false) {
                return ChatDeliveryResult::targetMissing();
            }
        }

        return $this->deliveryResult($result, $channel, $target->conversationId, $target->threadId);
    }

    public function answer(InteractionHandle $handle, PlatformAck $ack): void
    {
        if (!$handle instanceof TelegramInteractionHandle || !$ack instanceof TelegramAck) {
            return;
        }

        $client = $handle->client();
        if ($ack->document !== null) {
            $this->sendDownload($handle, $client, $ack->document);

            return;
        }

        $notice = $ack->delivery === TelegramAckDelivery::Direct && !$handle->isPrivateChat()
            ? __('Ik heb je een bericht gestuurd in je privéchat met de Mino-bot.', 'minomarkt')
            : $ack->notice;

        if ($handle->isCallback()) {
            $client->answerCallbackQuery($handle->callbackQueryId, $notice, $ack->showAlert);
        } elseif ($notice !== '') {
            $this->postInSource($handle, new TelegramOutboundMessage(esc_html($notice), null));
        }

        if ($ack->delivery === TelegramAckDelivery::Dismiss) {
            $this->dismissSource($handle);

            return;
        }

        if ($ack->message === null) {
            return;
        }

        match ($ack->delivery) {
            TelegramAckDelivery::None => false,
            TelegramAckDelivery::SourceChat => $this->postInSource($handle, $ack->message),
            TelegramAckDelivery::EditSource => $this->editSource($handle, $ack->message),
            TelegramAckDelivery::Private => $this->postPrivately($handle, $ack->message),
            TelegramAckDelivery::Direct => $this->postDirect($handle, $ack->message),
        };
    }

    private function sendDownload(TelegramInteractionHandle $handle, TelegramClient $client, ChatDocument $document): void
    {
        $receiver = $handle->receiverId();
        if (!$handle->isCallback() || $receiver <= 0) {
            return;
        }

        $sent = $client->sendDocument((string) $receiver, $document);
        $delivered = is_array($sent) && ($sent['ok'] ?? false) === true;
        $detail = is_wp_error($sent) ? $sent->get_error_data() : null;
        $status = is_array($detail) ? (int) ($detail['status'] ?? 0) : 0;
        $chatMissing = $status === 400 && is_wp_error($sent) && stripos($sent->get_error_message(), 'chat not found') !== false;
        $notice = match (true) {
            $delivered && $handle->isPrivateChat() => __('Bestand verstuurd.', 'minomarkt'),
            $delivered => __('Het bestand staat in je privéchat met de Mino-bot.', 'minomarkt'),
            $status === 403 || $chatMissing => __('Open je privéchat met de Mino-bot, tik op Start en probeer opnieuw.', 'minomarkt'),
            default => __('Het bestand kon niet worden verstuurd. Probeer het opnieuw.', 'minomarkt'),
        };
        $client->answerCallbackQuery($handle->callbackQueryId, $notice, !$delivered);
    }

    public function defer(InteractionHandle $handle): ContinuationHandle
    {
        if (!$handle instanceof TelegramInteractionHandle) {
            throw new \InvalidArgumentException('The Telegram transport only defers Telegram interactions.');
        }

        if ($handle->isCallback()) {
            $handle->client()->answerCallbackQuery($handle->callbackQueryId);
        }

        return new TelegramContinuationHandle($handle->channel, $handle->chatId, $handle->threadId);
    }

    public function complete(ContinuationHandle $handle, PlatformMessage $message): ChatDeliveryResult
    {
        if (!$handle instanceof TelegramContinuationHandle || !$message instanceof TelegramOutboundMessage) {
            return ChatDeliveryResult::failed(true);
        }

        $result = (new TelegramClient($handle->channel->botToken))->sendMessage(
            $handle->chatId,
            $message->text,
            $message->replyMarkup(),
            $message->options->inThread($handle->threadId),
        );

        return $this->deliveryResult($result, $handle->channel, $handle->chatId, $handle->threadId !== null ? (string) $handle->threadId : null);
    }

    private function postInSource(TelegramInteractionHandle $handle, TelegramOutboundMessage $message): bool
    {
        if ($handle->isEphemeralSource()) {
            return $this->postPrivately($handle, $message);
        }

        return $this->succeeded($handle->client()->sendMessage($handle->chatId, $message->text, $message->replyMarkup(), $message->options->inThread($handle->threadId)));
    }

    private function editSource(TelegramInteractionHandle $handle, TelegramOutboundMessage $message): bool
    {
        if (!$handle->isCallback()) {
            return $this->postInSource($handle, $message);
        }

        $client = $handle->client();

        if ($handle->isEphemeralSource()) {
            return $this->succeeded($client->editEphemeralMessageText($handle->chatId, $handle->receiverId(), $handle->ephemeralMessageId, $message->text, $message->replyMarkup()));
        }

        if ($handle->messageId > 0) {
            return $this->succeeded($client->editMessageText($handle->chatId, $handle->messageId, $message->text, $message->replyMarkup()));
        }

        return $this->postInSource($handle, $message);
    }

    private function postPrivately(TelegramInteractionHandle $handle, TelegramOutboundMessage $message): bool
    {
        $client = $handle->client();

        if ($handle->isPrivateChat()) {
            return $this->succeeded($client->sendMessage($handle->chatId, $message->text, $message->replyMarkup(), $message->options));
        }

        $receiver = $handle->receiverId();
        if ($receiver <= 0) {
            return false;
        }

        if ($handle->isCallback() && $handle->isEphemeralSource() && !$message->options->protectContent) {
            return $this->succeeded($client->editEphemeralMessageText($handle->chatId, $receiver, $handle->ephemeralMessageId, $message->text, $message->replyMarkup()));
        }

        $ephemeral = $handle->isCallback()
            ? new EphemeralMessageParameters($receiver, $handle->callbackQueryId, true)
            : new EphemeralMessageParameters($receiver);
        $reply = $handle->isEphemeralSource() ? ReplyParameters::toEphemeral($handle->ephemeralMessageId) : null;

        $options = $message->options->inThread($handle->threadId)->asEphemeral($ephemeral, $reply);
        if ($this->succeeded($client->sendMessage($handle->chatId, $message->text, $message->replyMarkup(), $options))) {
            return true;
        }

        if ($this->succeeded($client->sendMessage((string) $receiver, $message->text, $message->replyMarkup(), $message->options))) {
            return true;
        }

        return $this->askToStartBot($handle);
    }

    private function postDirect(TelegramInteractionHandle $handle, TelegramOutboundMessage $message): bool
    {
        $client = $handle->client();

        if ($handle->isPrivateChat()) {
            return $this->succeeded($client->sendMessage($handle->chatId, $message->text, $message->replyMarkup(), $message->options));
        }

        $receiver = $handle->receiverId();
        if ($receiver > 0 && $this->succeeded($client->sendMessage((string) $receiver, $message->text, $message->replyMarkup(), $message->options))) {
            return true;
        }

        return $this->askToStartBot($handle);
    }

    private function askToStartBot(TelegramInteractionHandle $handle): bool
    {
        $this->succeeded($handle->client()->sendMessage(
            $handle->chatId,
            esc_html(sprintf(__('%s, open de privéchat met de Mino-bot en stuur daar /start. Probeer de opdracht daarna opnieuw.', 'minomarkt'), $handle->from->displayName())),
            null,
            (new SendOptions(disableNotification: true))->inThread($handle->threadId),
        ));

        return false;
    }

    private function dismissSource(TelegramInteractionHandle $handle): bool
    {
        if (!$handle->isCallback()) {
            return false;
        }

        $client = $handle->client();

        if ($handle->isEphemeralSource()) {
            return $this->succeeded($client->deleteEphemeralMessage($handle->chatId, $handle->receiverId(), $handle->ephemeralMessageId));
        }

        if (!$handle->isPrivateChat() || $handle->messageId <= 0) {
            return false;
        }

        return $this->succeeded($client->deleteMessage($handle->chatId, $handle->messageId))
            || $this->succeeded($client->editMessageText($handle->chatId, $handle->messageId, esc_html(__('Gesloten.', 'minomarkt'))));
    }

    private function channelFor(string $botId, string $conversationId): ?TelegramChannelConfig
    {
        if ($botId !== '') {
            $channel = $this->channels->findByChannelId($botId);

            return $channel !== null && $channel->isReady() ? $channel : null;
        }

        foreach ($this->channels->findByChatId($conversationId) as $channel) {
            if ($channel->isReady()) {
                return $channel;
            }
        }

        return null;
    }

    private function threadId(?string $threadId): ?int
    {
        return $threadId !== null && ctype_digit($threadId) ? (int) $threadId : null;
    }

    /**
     * @param array<string, mixed>|\WP_Error $result
     */
    private function deliveryResult(array|\WP_Error $result, TelegramChannelConfig $channel, string $conversationId, ?string $threadId): ChatDeliveryResult
    {
        if (is_wp_error($result)) {
            $data = $result->get_error_data();
            $status = is_array($data) ? (int) ($data['status'] ?? 0) : 0;
            $retryAfter = is_array($data) ? (int) ($data['retry_after'] ?? 0) : 0;

            if ($status === self::STATUS_TOO_MANY_REQUESTS && $retryAfter > 0) {
                return ChatDeliveryResult::retry($retryAfter);
            }

            return ChatDeliveryResult::failed(in_array($status, self::PERMANENT_STATUSES, true));
        }

        $sent = is_array($result['result'] ?? null) ? $result['result'] : [];
        $messageId = (int) ($sent['message_id'] ?? 0);
        if ($messageId <= 0) {
            return ChatDeliveryResult::failed();
        }

        return ChatDeliveryResult::ok(new MessageRef(ChatPlatform::Telegram, $conversationId, $threadId, (string) $messageId, $channel->channelId()));
    }

    /**
     * @param array<string, mixed>|\WP_Error $result
     */
    private function succeeded(array|\WP_Error $result): bool
    {
        if (is_wp_error($result)) {
            error_log(sprintf('[Mino Telegram send] %s', $result->get_error_message()));

            return false;
        }

        return true;
    }
}
