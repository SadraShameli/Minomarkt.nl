<?php

declare(strict_types=1);

namespace App\Admin\Interaction;

use App\Admin\Action\ActionArguments;
use App\Admin\Action\AdminAction;
use App\Admin\Action\AdminActionExecutor;
use App\Admin\Action\AdminActionInput;
use App\Admin\Action\AdminActionRegistry;
use App\Admin\Action\ConfirmationOutcome;
use App\Admin\Action\ConfirmationScreenProvider;
use App\Admin\Action\ConfirmationToken;
use App\Admin\Action\InvalidAdminActionInput;
use App\Admin\Action\OffersSelectionScreen;
use App\Admin\Action\OpensConfirmedResultScreen;
use App\Admin\Action\PermissionGate;
use App\Admin\Action\ProvidesInputForm;
use App\Admin\Action\RefreshesSourceScreen;
use App\Admin\Actor\ActorIdentity;
use App\Admin\Actor\AdminRole;
use App\Admin\Actor\AdministratorRegistry;
use App\Admin\Audit\AuditLogEntry;
use App\Admin\Audit\AuditOutcome;
use App\Admin\Audit\AuditSubject;
use App\Admin\Command\CommandCatalog;
use App\Admin\Command\CommandDescriptor;
use App\Admin\Command\CommandInvocation;
use App\Admin\Command\CommandParameterType;
use App\Admin\Screen\ButtonTarget;
use App\Admin\Screen\ChatScreen;
use App\Admin\Screen\ChatSummary;
use App\Admin\Screen\Screen;
use App\Admin\Screen\ScreenRegistry;
use App\Admin\Screen\ScreenRequest;
use App\Admin\Screen\ScreenRoute;
use App\Admin\Screen\Visibility;
use App\Core\Cache\Cache;
use App\Core\Cache\CacheGroup;
use App\Core\RateLimit\FixedWindowLimiter;
use App\Core\RateLimit\RateLimitScope;
use App\ThirdParty\Notifications\Chat\ChatNotificationPayload;
use App\ThirdParty\Notifications\Chat\ChatNotificationRegistry;
use App\ThirdParty\Notifications\Chat\ChatPresenterRegistry;
use App\ThirdParty\Notifications\Chat\ChatTopic;
use App\ThirdParty\Notifications\Chat\ChatTransportRegistry;

final class InteractionRouter
{
    private const DEDUP_TTL = HOUR_IN_SECONDS;

    private const LOOKUP_ARGUMENT_FIELD = 'argument';

    private const LOOKUP_PAGE_FIELD = 'page';

    private const UNRESOLVED_COMMAND_LOG = '[Mino chat] /%s targets %s, which is not registered in the screen or action registry.';

    /** @var list<string> */
    private const FORM_CANCEL_WORDS = ['stop', 'annuleer', 'annuleren', 'cancel'];

    /** @var list<UnmigratedInteractionHandler> */
    private array $unmigrated = [];

    public function __construct(
        private readonly AdministratorRegistry $administrators,
        private readonly PermissionGate $permissionGate,
        private readonly AdminActionRegistry $actions,
        private readonly ScreenRegistry $screens,
        private readonly AdminActionExecutor $executor,
        private readonly ChatPresenterRegistry $presenters,
        private readonly ChatTransportRegistry $transports,
        private readonly ChatNotificationRegistry $notifications,
    ) {
    }

    public function delegateUnmigrated(UnmigratedInteractionHandler $handler): self
    {
        $this->unmigrated[] = $handler;

        return $this;
    }

    public function resolve(IncomingInteraction $interaction): ?Ack
    {
        if ($interaction->kind === InteractionKind::Ping) {
            return Ack::silent();
        }

        if ($interaction->kind === InteractionKind::FormSubmit && $interaction->formSubmission === null && !$this->hasOpenForm($interaction)) {
            return null;
        }

        if (!$this->claim($interaction)) {
            return null;
        }

        $actor = ActorIdentity::fromChat(
            $interaction->actor->platform,
            $interaction->actor->externalId,
            $interaction->actor->displayName,
            $this->administrators->roleForAccount($interaction->actor->platform, $interaction->actor->externalId),
        );

        if (!$interaction->conversationAllowed) {
            return $this->rejectConversation($interaction);
        }

        return match ($interaction->kind) {
            InteractionKind::Command => $this->resolveCommand($interaction, $actor),
            InteractionKind::ButtonTap, InteractionKind::Select => $this->resolveReference($interaction, $actor),
            InteractionKind::FormSubmit => $this->resolveForm($interaction, $actor),
        };
    }

    public function acknowledgeSystemNotice(ChatSystemNotice $notice): void
    {
        error_log(sprintf(
            '[Mino %s] %s · %s → %s',
            $notice->conversation->platform->label(),
            $notice->kind->name,
            $notice->conversation->conversationId,
            $notice->replacementConversationId ?? '-',
        ));

        $this->notifications->dispatch(ChatNotificationPayload::staffBroadcast(SystemScreens::systemNotice($notice), ChatTopic::Alerts));
    }

    private function resolveCommand(IncomingInteraction $interaction, ActorIdentity $actor): ?Ack
    {
        ChatFormSessionStore::clear($actor);

        $descriptor = $interaction->command !== null ? CommandCatalog::forKey($interaction->command) : null;
        if ($descriptor === null) {
            return Ack::replyPrivately(SystemScreens::unknownCommand(
                $interaction->commandName,
                CommandCatalog::suggest($interaction->commandName, $actor->role ?? AdminRole::Staff),
            ));
        }

        $ack = $this->dispatchCommand($descriptor, $interaction, $actor);
        if (!$descriptor->isLegacyAlias($interaction->commandName) || !$this->permissionGate->allows($actor, $descriptor->minRole)) {
            return $ack;
        }

        return $ack?->withFootnote($descriptor->legacyHint($interaction->commandName));
    }

    private function dispatchCommand(CommandDescriptor $descriptor, IncomingInteraction $interaction, ActorIdentity $actor): ?Ack
    {
        $invocation = $descriptor->invocation($interaction->commandArguments);

        $route = $invocation->target->route;
        $screen = $route !== null ? $this->screens->get($route) : null;
        if ($screen !== null) {
            $descriptor->assertTargetRole($invocation->target, $screen->minRole());

            return $this->permissionGate->allows($actor, $descriptor->minRole)
                ? $this->showScreen($screen, $interaction, $actor, $this->commandArguments($invocation)->argument, 0)
                : $this->deny(AuditSubject::screen($screen), $actor);
        }

        $actionKey = $invocation->target->actionKey;
        $action = $actionKey !== null ? $this->actions->get($actionKey) : null;
        if ($action !== null) {
            $descriptor->assertTargetRole($invocation->target, $action->requiredRole());

            return $this->permissionGate->allows($actor, $descriptor->minRole)
                ? $this->invoke($action, $interaction, $actor, $this->commandArguments($invocation), $invocation->usage)
                : $this->deny(AuditSubject::action($action), $actor);
        }

        error_log(sprintf(self::UNRESOLVED_COMMAND_LOG, $descriptor->name, $invocation->target->target()->name));

        if (!$this->permissionGate->allows($actor, $descriptor->minRole)) {
            return $this->deny(AuditSubject::command($descriptor, $this->handlerFor($interaction)?->touchesPersonalData($interaction) === true), $actor);
        }

        return $this->delegateOr($interaction, $actor, InteractionNotice::NotAvailable, $descriptor);
    }

    private function resolveReference(IncomingInteraction $interaction, ActorIdentity $actor): ?Ack
    {
        $reference = $interaction->actionRef;

        if ($reference === null) {
            return $this->delegateOr($interaction, $actor, InteractionNotice::InvalidAction);
        }

        if ($reference->isDismiss) {
            return Ack::dismiss();
        }

        if ($reference->confirmationToken !== null) {
            return $reference->isCancel
                ? $this->cancel($reference->confirmationToken, $actor)
                : $this->confirm($reference->confirmationToken, $interaction, $actor);
        }

        if ($reference->actionKey !== null) {
            $action = $this->actions->get($reference->actionKey);

            return $action !== null
                ? $this->invoke($action, $interaction, $actor, new ActionArguments($reference->argument))
                : $this->notice(InteractionNotice::NotAvailable);
        }

        if ($reference->route !== null) {
            $screen = $this->screens->get($reference->route);

            return $screen !== null
                ? $this->showScreen($screen, $interaction, $actor, $reference->argument, $reference->page)
                : $this->notice(InteractionNotice::NotAvailable);
        }

        return $this->notice(InteractionNotice::InvalidAction);
    }

    private function showScreen(ChatScreen $screen, IncomingInteraction $interaction, ActorIdentity $actor, string $argument, int $page): Ack
    {
        $subject = AuditSubject::screen($screen);

        if (!$this->permissionGate->allows($actor, $screen->minRole())) {
            return $this->deny($subject, $actor);
        }

        if ($screen->touchesPersonalData() && $this->exceedsLimit(RateLimitScope::AdminPersonalData, $actor, $screen->route()->name)) {
            return $this->notice(InteractionNotice::RateLimited);
        }

        try {
            $built = $screen->build(new ScreenRequest($actor, $interaction->conversation, $screen->route(), $argument, $page));
        } catch (\Throwable $e) {
            error_log(sprintf('[Mino chat screen %s] %s: %s', $screen->route()->name, $e::class, $e->getMessage()));

            return Ack::replyPrivately(SystemScreens::result(
                ChatSummary::of(__('Dit overzicht kon niet worden geladen. Open het menu en probeer het opnieuw.', 'minomarkt')),
                ButtonTarget::navigate(ScreenRoute::Home),
            ));
        }
        $this->record(AuditLogEntry::forOutcome($subject, $actor, AuditOutcome::Success, $built->title, [
            self::LOOKUP_ARGUMENT_FIELD => $argument,
            self::LOOKUP_PAGE_FIELD => (string) $page,
        ]));

        return $this->deliverScreen($screen->touchesPersonalData() ? $built->confidential() : $built, $interaction);
    }

    private function invoke(AdminAction $action, IncomingInteraction $interaction, ActorIdentity $actor, ActionArguments $arguments, ?string $usage = null): ?Ack
    {
        if (!$this->permissionGate->can($action, $actor)) {
            return $this->deny(AuditSubject::action($action), $actor);
        }

        if ($this->exceedsActionLimit($action, $actor)) {
            return $this->notice(InteractionNotice::RateLimited);
        }

        if ($action instanceof OffersSelectionScreen) {
            $target = $action->selectionTarget($arguments);
            if ($target?->route !== null && ($picker = $this->screens->get($target->route)) !== null) {
                return $this->showScreen($picker, $interaction, $actor, $target->argument, $target->page);
            }
        }

        if ($action instanceof ProvidesInputForm) {
            $form = $action->inputForm($arguments);
            if ($form !== null) {
                return $this->openForm($form, $interaction, $actor);
            }
        }

        try {
            $input = $action->inputFrom($arguments);
        } catch (InvalidAdminActionInput $e) {
            return $usage !== null
                ? Ack::alert(sprintf(__("%1\$s\nGebruik deze opdracht: %2\$s", 'minomarkt'), $this->invalidMessage($e), $usage))
                : Ack::alert($this->invalidMessage($e));
        }

        if ($action->requiresConfirmation()) {
            return $this->requestConfirmation($action, $input, $interaction, $actor);
        }

        return $this->execute($action, $interaction, $actor, $input, false);
    }

    private function resolveForm(IncomingInteraction $interaction, ActorIdentity $actor): ?Ack
    {
        if ($interaction->formSubmission !== null) {
            return $this->submitCompleteForm($interaction->formSubmission, $interaction, $actor);
        }

        $session = ChatFormSessionStore::find($actor);
        if ($session === null) {
            return null;
        }

        $action = $this->actions->get($session->action);
        if (!$action instanceof ProvidesInputForm) {
            ChatFormSessionStore::clear($actor);

            return $this->notice(InteractionNotice::NotAvailable);
        }

        if (!$this->permissionGate->can($action, $actor)) {
            ChatFormSessionStore::clear($actor);

            return $this->deny(AuditSubject::action($action), $actor);
        }

        $raw = trim((string) $interaction->formValue);
        if (in_array(mb_strtolower($raw), self::FORM_CANCEL_WORDS, true)) {
            ChatFormSessionStore::clear($actor);

            return Ack::replyPrivately(SystemScreens::result(ChatSummary::of(InteractionNotice::Cancelled->message()), ActionReturn::forForm($session->action, $session->context)));
        }

        $form = $action->inputForm(new ActionArguments($session->context));
        $step = $form !== null ? $session->nextStep($form) : null;
        $field = $step !== null ? $form?->field($step) : null;
        if ($form === null || $step === null || $field === null) {
            ChatFormSessionStore::clear($actor);

            return $this->notice(InteractionNotice::InvalidAction);
        }

        $value = $field->normalize($raw);
        if ($value === null) {
            return Ack::openForm($form, $step, $this->fieldMessage($field));
        }

        $session = $session->with($field->key, $value);
        $next = $session->nextStep($form);
        if ($next !== null) {
            ChatFormSessionStore::save($actor, $session);

            return Ack::openForm($form, $next);
        }

        ChatFormSessionStore::clear($actor);

        return $this->submitForm($action, $form, $session->submission(), $interaction, $actor);
    }

    private function submitCompleteForm(FormSubmission $submission, IncomingInteraction $interaction, ActorIdentity $actor): ?Ack
    {
        $action = $this->actions->get($submission->action);
        if (!$action instanceof ProvidesInputForm) {
            return $this->notice(InteractionNotice::NotAvailable);
        }

        if (!$this->permissionGate->can($action, $actor)) {
            return $this->deny(AuditSubject::action($action), $actor);
        }

        $form = $action->inputForm(new ActionArguments($submission->context));
        if ($form === null) {
            return $this->notice(InteractionNotice::InvalidAction);
        }

        $normalized = $form->submit($submission->values);
        if ($normalized instanceof FormField) {
            return Ack::alert($this->fieldMessage($normalized));
        }

        return $this->submitForm($action, $form, $normalized, $interaction, $actor);
    }

    private function submitForm(AdminAction&ProvidesInputForm $action, ChatForm $form, FormSubmission $submission, IncomingInteraction $interaction, ActorIdentity $actor): ?Ack
    {
        if ($this->exceedsActionLimit($action, $actor)) {
            return $this->notice(InteractionNotice::RateLimited);
        }

        try {
            $input = $action->inputFromForm($submission);
        } catch (InvalidAdminActionInput $e) {
            return $this->reopenForm($form, $submission, $e, $interaction, $actor);
        }

        if ($action->requiresConfirmation()) {
            return $this->requestConfirmation($action, $input, $interaction, $actor);
        }

        return $this->execute($action, $interaction, $actor, $input, false);
    }

    private function openForm(ChatForm $form, IncomingInteraction $interaction, ActorIdentity $actor): Ack
    {
        $capabilities = $interaction->conversation->platform->capabilities();

        if (!$capabilities->supportsModals) {
            if (!$capabilities->supportsFreeTextReplies) {
                return $this->notice(InteractionNotice::NotAvailable);
            }

            ChatFormSessionStore::save($actor, ChatFormSession::start($form));
        }

        return Ack::openForm($form);
    }

    private function reopenForm(ChatForm $form, FormSubmission $submission, InvalidAdminActionInput $error, IncomingInteraction $interaction, ActorIdentity $actor): Ack
    {
        $step = $form->stepOf($error->field());
        $field = $step !== null ? $form->field($step) : null;
        $capabilities = $interaction->conversation->platform->capabilities();

        if ($step === null || $field === null || $capabilities->supportsModals || !$capabilities->supportsFreeTextReplies) {
            return Ack::replyPrivately(SystemScreens::result(ChatSummary::of($this->invalidMessage($error, $field)), ActionReturn::forForm($form->submitAction, $form->context)));
        }

        ChatFormSessionStore::save($actor, (new ChatFormSession($submission->action, $submission->context, $submission->values))->without($field->key));

        return Ack::openForm($form, $step, $this->invalidMessage($error, $field));
    }

    private function fieldMessage(FormField $field): string
    {
        return sprintf(__('Je antwoord bij ‘%1$s’ is niet geldig. Stuur %2$s.', 'minomarkt'), $field->label, $field->hint());
    }

    private function invalidMessage(InvalidAdminActionInput $error, ?FormField $field = null): string
    {
        $reason = $error->reason();
        if ($reason === '') {
            return $field !== null ? $this->fieldMessage($field) : InteractionNotice::InvalidAction->message();
        }

        return $field !== null
            ? sprintf(__('Controleer je antwoord bij ‘%1$s’. %2$s.', 'minomarkt'), $field->label, $reason)
            : sprintf('%s %s.', InteractionNotice::InvalidAction->message(), $reason);
    }

    private function hasOpenForm(IncomingInteraction $interaction): bool
    {
        $actor = ActorIdentity::fromChat($interaction->actor->platform, $interaction->actor->externalId, $interaction->actor->displayName, null);

        return ChatFormSessionStore::find($actor) !== null;
    }

    private function exceedsActionLimit(AdminAction $action, ActorIdentity $actor): bool
    {
        return $this->exceedsLimit(RateLimitScope::AdminInteraction, $actor, $action->key()->value);
    }

    private function exceedsLimit(RateLimitScope $scope, ActorIdentity $actor, string $subject): bool
    {
        return FixedWindowLimiter::tooManyRequests($scope, $actor->key() . '|' . $subject);
    }

    private function requestConfirmation(AdminAction $action, AdminActionInput $input, IncomingInteraction $interaction, ActorIdentity $actor): Ack
    {
        $token = ConfirmationToken::issue($action, $actor, $input);
        $claim = ConfirmationToken::peek($token, $this->actions);

        if ($claim === null) {
            return $this->notice(InteractionNotice::Failed);
        }

        $screen = $action instanceof ConfirmationScreenProvider
            ? $action->confirmationScreen($claim, $token)
            : SystemScreens::confirmation($action, $claim, $token);

        return $this->deliverScreen($action->touchesPersonalData() ? $screen->confidential() : $screen, $interaction);
    }

    private function confirm(string $token, IncomingInteraction $interaction, ActorIdentity $actor): ?Ack
    {
        $result = ConfirmationToken::consume($token, $actor, $this->actions);
        $claim = $result->claim;
        $action = $claim !== null ? $this->actions->get($claim->action) : null;

        if ($claim === null || $action === null || !$result->isConsumed()) {
            if ($claim !== null && $action !== null) {
                $outcome = $result->outcome === ConfirmationOutcome::Expired ? AuditOutcome::Expired : AuditOutcome::Denied;
                $this->record(AuditLogEntry::forOutcome(AuditSubject::action($action), $actor, $outcome, $action->describe($claim->input)->plainText()));
                if ($claim->issuedBy->isSameActor($actor)) {
                    return Ack::updateSource(SystemScreens::result(ChatSummary::of(InteractionNotice::ConfirmationInvalid->message()), ActionReturn::forInput($claim->input, $action->key())));
                }
            }

            return $this->notice(InteractionNotice::ConfirmationInvalid);
        }

        if (!$this->permissionGate->can($action, $actor)) {
            $this->record(AuditLogEntry::forOutcome(AuditSubject::action($action), $actor, AuditOutcome::Denied, $action->describe($claim->input)->plainText()));

            return $this->notice(InteractionNotice::NotAllowed);
        }

        return $this->execute($action, $interaction, $actor, $claim->input, true);
    }

    private function cancel(string $token, ActorIdentity $actor): Ack
    {
        $claim = ConfirmationToken::peek($token, $this->actions);
        $action = $claim !== null ? $this->actions->get($claim->action) : null;

        if (ConfirmationToken::cancel($token, $actor) && $claim !== null && $action !== null) {
            $this->record(AuditLogEntry::forOutcome(AuditSubject::action($action), $actor, AuditOutcome::Cancelled, $action->describe($claim->input)->plainText()));

            return Ack::updateSource(SystemScreens::result(ChatSummary::of(InteractionNotice::Cancelled->message()), ActionReturn::forInput($claim->input, $action->key())));
        }

        return Ack::dismiss(InteractionNotice::Cancelled->message());
    }

    private function execute(AdminAction $action, IncomingInteraction $interaction, ActorIdentity $actor, AdminActionInput $input, bool $confirmed): ?Ack
    {
        $platform = $interaction->conversation->platform;
        $continuation = $action->requiresDeferredAcknowledgement()
            ? $this->transports->for($platform)->defer($interaction->handle)
            : null;

        try {
            $result = $this->executor->run($action, $actor, $input);
            $summary = $result->summary;
            $target = $confirmed && $action instanceof OpensConfirmedResultScreen ? $action->resultTarget($result) : null;
            $screen = $target?->route !== null ? $this->screens->get($target->route) : null;
            $ack = match (true) {
                $result->document !== null => Ack::download($result->document),
                $screen !== null && $target !== null => $this->showScreen($screen, $interaction, $actor, $target->argument, $target->page)->withFootnote($summary->plainText()),
                $confirmed => Ack::updateSource(SystemScreens::result($summary, ActionReturn::forInput($input, $action->key()))),
                !$result->success => Ack::replyPrivately(SystemScreens::result($summary, ActionReturn::forInput($input, $action->key()))),
                default => $this->refreshedSource($action, $input, $interaction, $actor, $summary) ?? Ack::toast($summary->plainText()),
            };
        } catch (\Throwable $e) {
            error_log(sprintf('[Mino admin action %s] %s: %s', $action->key()->value, $e::class, $e->getMessage()));
            $summary = null;
            $ack = Ack::replyPrivately(SystemScreens::result(ChatSummary::of(InteractionNotice::Failed->message()), ActionReturn::forInput($input, $action->key())));
        }

        if ($continuation === null) {
            return $ack;
        }

        $this->transports->for($platform)->complete(
            $continuation,
            $this->presenters->for($platform)->present(SystemScreens::outcome($ack->message ?? $summary?->plainText() ?? '')),
        );

        return null;
    }

    private function refreshedSource(AdminAction $action, AdminActionInput $input, IncomingInteraction $interaction, ActorIdentity $actor, ChatSummary $summary): ?Ack
    {
        if (!$action instanceof RefreshesSourceScreen || ($interaction->actionRef?->fromOverlay !== true && $interaction->kind !== InteractionKind::FormSubmit)) {
            return null;
        }

        $target = $action->sourceScreen($input);
        $screen = $target->route !== null ? $this->screens->get($target->route) : null;
        if ($screen === null || !$this->permissionGate->allows($actor, $screen->minRole())) {
            return null;
        }

        $built = $screen->build(new ScreenRequest($actor, $interaction->conversation, $screen->route(), $target->argument, $target->page));

        $built = $screen->touchesPersonalData() ? $built->confidential() : $built;

        return $interaction->kind === InteractionKind::FormSubmit
            ? Ack::replyPrivately($built->withFootnote($summary->plainText()))
            : Ack::updateSource($built, $summary->plainText());
    }

    private function deliverScreen(Screen $screen, IncomingInteraction $interaction): Ack
    {
        $fromOverlay = $interaction->actionRef?->fromOverlay === true;

        return match ($screen->visibility) {
            Visibility::Public => Ack::updateSource($screen),
            Visibility::InvokerOnly => $fromOverlay ? Ack::updateSource($screen) : Ack::replyPrivately($screen),
            Visibility::PrivateMessage => Ack::replyPrivately($screen),
        };
    }

    private function rejectConversation(IncomingInteraction $interaction): Ack
    {
        if ($interaction->kind !== InteractionKind::Command) {
            return $this->notice(InteractionNotice::NotAuthorized);
        }

        $canRegister = !$interaction->conversation->isGroup
            && $interaction->conversation->conversationId !== ''
            && $interaction->actor->externalId !== '';

        return $canRegister
            ? Ack::replyPrivately(SystemScreens::registration($interaction->actor->platform, $interaction->actor->externalId))
            : Ack::silent();
    }

    private function delegateOr(IncomingInteraction $interaction, ActorIdentity $actor, InteractionNotice $fallback, ?CommandDescriptor $descriptor = null): ?Ack
    {
        $handler = $this->handlerFor($interaction);
        if ($handler === null) {
            return $this->notice($fallback);
        }

        $handler->handle($interaction, $actor);

        if ($descriptor !== null && $handler->touchesPersonalData($interaction)) {
            $this->record(AuditLogEntry::forOutcome(
                AuditSubject::command($descriptor, true),
                $actor,
                AuditOutcome::Success,
                trim('/' . $descriptor->name . ' ' . ($interaction->commandArguments[0] ?? '')),
            ));
        }

        return null;
    }

    private function handlerFor(IncomingInteraction $interaction): ?UnmigratedInteractionHandler
    {
        foreach ($this->unmigrated as $handler) {
            if ($handler->platform() === $interaction->conversation->platform && $handler->handles($interaction)) {
                return $handler;
            }
        }

        return null;
    }

    private function commandArguments(CommandInvocation $invocation): ActionArguments
    {
        $words = $invocation->words;
        $parameters = [];
        $last = count($invocation->parameters) - 1;

        foreach ($invocation->parameters as $index => $parameter) {
            $value = $index === $last && $parameter->type === CommandParameterType::Text
                ? implode(' ', array_slice($words, $index))
                : ($words[$index] ?? '');

            if ($value !== '') {
                $parameters[$parameter->name] = $value;
            }
        }

        return new ActionArguments(implode(' ', $words), $parameters);
    }

    private function claim(IncomingInteraction $interaction): bool
    {
        if ($interaction->updateId === '') {
            return true;
        }

        return Cache::for(CacheGroup::ChatUpdateDedup)->add(
            $interaction->conversation->platform->value . '_' . $interaction->updateId,
            '1',
            self::DEDUP_TTL,
        );
    }

    private function deny(AuditSubject $subject, ActorIdentity $actor): Ack
    {
        $this->record(AuditLogEntry::forOutcome($subject, $actor, AuditOutcome::Denied, InteractionNotice::NotAllowed->message()));

        return $this->notice(InteractionNotice::NotAllowed);
    }

    private function record(AuditLogEntry $entry): void
    {
        $this->executor->record($entry);
    }

    private function notice(InteractionNotice $notice): Ack
    {
        return Ack::alert($notice->message());
    }
}
