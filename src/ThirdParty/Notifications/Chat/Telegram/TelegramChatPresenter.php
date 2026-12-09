<?php

declare(strict_types=1);

namespace App\ThirdParty\Notifications\Chat\Telegram;

use App\Admin\Interaction\Ack;
use App\Admin\Interaction\AckKind;
use App\Admin\Interaction\ActionRefCodec;
use App\Admin\Interaction\ActionRefSecret;
use App\Admin\Interaction\ChatForm;
use App\Admin\Screen\Button;
use App\Admin\Screen\ButtonKind;
use App\Admin\Screen\ButtonRow;
use App\Admin\Screen\ButtonTarget;
use App\Admin\Screen\ButtonTone;
use App\Admin\Screen\Icon;
use App\Admin\Screen\Notify;
use App\Admin\Screen\Pagination;
use App\Admin\Screen\Screen;
use App\Admin\Screen\ScreenLine;
use App\Admin\Screen\ScreenSection;
use App\Admin\Screen\TextEmphasis;
use App\Admin\Screen\TextSpan;
use App\Admin\Screen\Visibility;
use App\ThirdParty\Notifications\Chat\ChatPlatform;
use App\ThirdParty\Notifications\Chat\ChatPresenter;

final readonly class TelegramChatPresenter implements ChatPresenter
{
    public function platform(): ChatPlatform
    {
        return ChatPlatform::Telegram;
    }

    public function present(Screen $screen): TelegramOutboundMessage
    {
        $delivery = $screen->delivery;

        return new TelegramOutboundMessage(
            text: MessageBudget::trim($this->text($screen), $this->platform()->capabilities()->maxMessageLength),
            keyboard: $this->keyboard($screen),
            options: new SendOptions(
                disableNotification: $delivery->notify === Notify::Silent || ($delivery->topic?->silent() ?? false),
                protectContent: $delivery->protectContent,
            ),
        );
    }

    public function presentAck(Ack $ack): TelegramAck
    {
        return match ($ack->kind) {
            AckKind::Silent => TelegramAck::notice('', false),
            AckKind::Toast => TelegramAck::notice($ack->message ?? '', false),
            AckKind::Alert => TelegramAck::notice($ack->message ?? '', true),
            AckKind::UpdateSource => $ack->screen !== null
                ? TelegramAck::message($this->present($ack->screen), TelegramAckDelivery::EditSource, $ack->message ?? '')
                : TelegramAck::notice('', false),
            AckKind::ReplyPrivately => $ack->screen !== null
                ? TelegramAck::message($this->present($ack->screen), TelegramAckDelivery::Private)
                : TelegramAck::notice('', false),
            AckKind::OpenForm => $ack->form !== null
                ? TelegramAck::message($this->formPrompt($ack->form, $ack->formStep, $ack->message ?? ''), TelegramAckDelivery::Direct)
                : TelegramAck::notice('', false),
            AckKind::Dismiss => TelegramAck::dismiss($ack->message ?? ''),
            AckKind::Download => $ack->document !== null ? TelegramAck::download($ack->document) : TelegramAck::notice('', false),
        };
    }

    private function text(Screen $screen): string
    {
        $blocks = [];

        if ($screen->title !== '') {
            $title = '<b>' . esc_html($screen->title) . '</b>';
            $blocks[] = $screen->icon !== null ? $screen->icon->glyph() . ' ' . $title : $title;
        }

        foreach ($screen->sections as $section) {
            $blocks[] = $this->section($section);
        }

        return implode("\n\n", array_filter($blocks, static fn (string $block): bool => $block !== ''));
    }

    private function section(ScreenSection $section): string
    {
        $body = implode("\n", array_map($this->line(...), $section->lines));

        if ($section->expandable && $body !== '') {
            $body = '<blockquote expandable>' . $body . '</blockquote>';
        }

        if ($section->heading === null || $section->heading === '') {
            return $body;
        }

        $heading = '<b>' . esc_html($section->heading) . '</b>';

        return $body === '' ? $heading : $heading . "\n" . $body;
    }

    private function line(ScreenLine $line): string
    {
        $text = implode('', array_map($this->span(...), $line->spans));

        return $line->icon !== null ? $line->icon->glyph() . ' ' . $text : $text;
    }

    private function span(TextSpan $span): string
    {
        $escaped = esc_html($span->text);

        return match ($span->emphasis) {
            TextEmphasis::Plain => $escaped,
            TextEmphasis::Bold => '<b>' . $escaped . '</b>',
            TextEmphasis::Italic => '<i>' . $escaped . '</i>',
            TextEmphasis::Code => '<code>' . $escaped . '</code>',
        };
    }

    private function keyboard(Screen $screen): ?TelegramKeyboard
    {
        $overlay = $screen->visibility !== Visibility::Public;
        $rows = [];

        foreach ($screen->select->options ?? [] as $option) {
            $rows[] = [$this->targetButton($option->label, $option->target, ButtonTone::Neutral, $overlay)];
        }

        foreach ($screen->rows as $row) {
            $rows[] = $this->buttonRow($row, $overlay);
        }

        if ($screen->pagination !== null && $screen->pagination->isPaged()) {
            $rows[] = $this->paginationRow($screen->pagination, $overlay);
        }

        if ($screen->navigation !== null) {
            $rows[] = $this->buttonRow($screen->navigation, $overlay);
        }

        return TelegramKeyboard::inline($rows);
    }

    /**
     * @return list<TelegramKeyboardButton>
     */
    private function buttonRow(ButtonRow $row, bool $overlay): array
    {
        return array_map(fn (Button $button): TelegramKeyboardButton => $this->button($button, $overlay), $row->buttons);
    }

    /**
     * @return list<TelegramKeyboardButton>
     */
    private function paginationRow(Pagination $pagination, bool $overlay): array
    {
        $row = [];

        if ($pagination->hasPrevious()) {
            $row[] = $this->button(Button::navigate(__('‹ Vorige', 'minomarkt'), $pagination->route, $pagination->argument, $pagination->page - 1), $overlay);
        }

        $row[] = $this->button(Button::disabled(sprintf(__('Pagina %1$d/%2$d', 'minomarkt'), $pagination->page + 1, $pagination->totalPages)), $overlay);

        if ($pagination->hasNext()) {
            $row[] = $this->button(Button::navigate(__('Volgende ›', 'minomarkt'), $pagination->route, $pagination->argument, $pagination->page + 1), $overlay);
        }

        return $row;
    }

    private function button(Button $button, bool $overlay): TelegramKeyboardButton
    {
        return match ($button->kind) {
            ButtonKind::Action, ButtonKind::Navigate => $button->target !== null
                ? $this->targetButton($button->label, $button->target, $button->tone, $overlay)
                : TelegramKeyboardButton::disabled($button->label),
            ButtonKind::Url => TelegramKeyboardButton::url($button->label, (string) $button->url),
            ButtonKind::CopyText => TelegramKeyboardButton::copyText($button->label, (string) $button->copyText),
            ButtonKind::Disabled => TelegramKeyboardButton::disabled($button->label),
        };
    }

    private function targetButton(string $label, ButtonTarget $target, ButtonTone $tone, bool $overlay): TelegramKeyboardButton
    {
        return TelegramKeyboardButton::callback($label, $this->callbackData($target, $overlay), match ($tone) {
            ButtonTone::Primary => TelegramButtonStyle::Primary,
            ButtonTone::Positive => TelegramButtonStyle::Success,
            ButtonTone::Neutral => null,
        });
    }

    private function callbackData(ButtonTarget $target, bool $overlay): string
    {
        $platform = $this->platform();
        $secret = ActionRefSecret::for($platform);

        if ($target->isDismiss) {
            return ActionRefCodec::encodeDismiss($platform, $secret);
        }

        if ($target->confirmationToken !== null) {
            return $target->isCancel
                ? ActionRefCodec::encodeCancel($target->confirmationToken, $platform, $secret, $overlay)
                : ActionRefCodec::encodeConfirm($target->confirmationToken, $platform, $secret, $overlay);
        }

        if ($target->actionKey !== null) {
            return ActionRefCodec::encodeAction($target->actionKey, $target->argument, $platform, $secret, $overlay);
        }

        if ($target->route !== null) {
            return ActionRefCodec::encodeNavigation($target->route, $target->argument, $target->page, $platform, $secret, $overlay);
        }

        throw new \LogicException('A button target needs an action, a route, a confirmation token or a dismissal.');
    }

    private function formPrompt(ChatForm $form, int $step, string $error): TelegramOutboundMessage
    {
        $field = $form->field($step) ?? $form->fields[0];
        $lines = [sprintf(
            '<b>%s</b> · %s',
            esc_html($form->title),
            esc_html(sprintf(__('stap %1$d van %2$d', 'minomarkt'), $step + 1, count($form->fields))),
        )];

        if ($error !== '') {
            $lines[] = Icon::Warning->glyph() . ' ' . esc_html($error);
        }

        $lines[] = '';
        $lines[] = '<b>' . esc_html($field->label) . '</b>';
        if ($field->placeholder !== '') {
            $lines[] = esc_html($field->placeholder);
        }
        if (!$field->required) {
            $lines[] = esc_html(__('Dit veld is optioneel. Antwoord met een streepje (-) om het over te slaan.', 'minomarkt'));
        }

        $lines[] = '';
        $lines[] = '<i>' . esc_html(__('Antwoord op dit bericht om verder te gaan. Stuur stop om het formulier te annuleren.', 'minomarkt')) . '</i>';

        return new TelegramOutboundMessage(
            text: implode("\n", $lines),
            keyboard: TelegramKeyboard::forceReply($field->placeholder !== '' ? $field->placeholder : $field->label),
        );
    }
}
