<?php

declare(strict_types=1);

namespace App\Forms;

use App\Core\Bootable;
use App\Core\Feedback\FormReply;
use App\Core\Feedback\ToastQueue;
use App\Core\Http\ClientAddress;
use App\Core\RateLimit\FixedWindowLimiter;
use App\Core\RateLimit\RateLimitScope;
use App\Helpers\Toast;
use App\ThirdParty\Newsletter\NewsletterSignup;
use App\ThirdParty\Newsletter\SignupStatus;
use Timber\Timber;

final class FormHandler implements Bootable
{
    private const string LOG_FORMAT = '[Mino Forms] form=%d error=%s';

    public function __construct(
        private readonly ToastQueue $toasts,
        private readonly FormEntryStore $store = new FormEntryStore(),
        private readonly FormSubmissionNotifier $notifier = new FormSubmissionNotifier(),
        private readonly NewsletterSignup $signup = new NewsletterSignup(),
    ) {
    }

    public function boot(): void
    {
        add_action('template_redirect', [$this, 'handle'], 1);
    }

    public function handle(): void
    {
        $request = FormRequest::current();
        if ($request === null) {
            return;
        }

        nocache_headers();
        $outcome = $this->outcome($request);
        SubmittedForm::remember($request, $outcome);
        $form = new SiteForm($request->kind);
        $toast = $outcome->message !== '' ? Toast::error($outcome->message) : null;

        if (FormReply::isAwaited()) {
            $html = (string) Timber::compile('components/site-form.twig', ['form' => $form]);
            ($outcome->confirmation !== null ? FormReply::sent($html) : FormReply::rejected($html, $toast))->send();
        }
        if ($outcome->confirmation !== null) {
            wp_safe_redirect(add_query_arg(SubmittedForm::PARAMETER, SubmittedForm::keyOf($request->kind, $outcome->confirmation)) . '#' . $form->elementId(), 303);
            exit;
        }
        if ($toast !== null) {
            $this->toasts->add($toast);
        }
    }

    private function outcome(FormRequest $request): FormOutcome
    {
        $fields = $request->kind->definition()->fields();
        $errors = [];
        $answers = [];
        foreach ($fields as $field) {
            $value = $request->values[$field->id] ?? '';
            $errors[$field->id] = $field->error($value);
            $answers[$field->id] = $errors[$field->id] === '' ? $field->answer($value) : '';
        }
        $errors = array_filter($errors, static fn (string $error): bool => $error !== '');
        if ($errors !== []) {
            return FormOutcome::rejected('', $errors);
        }

        if (FixedWindowLimiter::tooManyRequests(RateLimitScope::SiteForm, ClientAddress::forRateLimiting() . '_' . $request->kind->value)) {
            return FormOutcome::rejected(RateLimitScope::SiteForm->message());
        }

        try {
            $submission = $this->store->add(new FormSubmission(
                kind: $request->kind,
                answers: array_filter($answers, static fn (string $answer): bool => $answer !== ''),
                sourceUrl: self::sourceUrl(),
                submittedAt: current_datetime(),
                updatedAt: current_datetime(),
                status: $request->status,
            ));
        } catch (FormEntryStorageUnavailable $error) {
            error_log(sprintf(self::LOG_FORMAT, $request->kind->value, $error->getMessage()));

            return FormOutcome::rejected(__('Versturen is niet gelukt. Probeer het opnieuw of bel ons.', 'minomarkt'));
        }

        return $this->completed($submission);
    }

    private function completed(FormSubmission $submission): FormOutcome
    {
        if ($submission->status !== FormEntryStatus::Spam) {
            $this->notifier->notify($submission);
        }
        if ($submission->status !== FormEntryStatus::Active) {
            return $submission->kind === FormKind::Newsletter
                ? SignupStatus::Pending->outcome()
                : FormOutcome::sent($submission->kind->definition()->confirmation());
        }

        return $submission->kind === FormKind::Newsletter
            ? $this->signup->subscribe($submission)->outcome()
            : FormOutcome::sent($submission->kind->definition()->confirmation());
    }

    private static function sourceUrl(): string
    {
        return home_url((string) wp_parse_url((string) ($_SERVER['REQUEST_URI'] ?? '/'), PHP_URL_PATH));
    }
}
