<?php

declare(strict_types=1);

namespace App\Forms;

use App\Core\Bootable;
use App\ThirdParty\GravityForms\SiteFormReader;
use App\ThirdParty\GravityForms\SiteFormSubmitter;
use Timber\Timber;

final class FormHandler implements Bootable
{
    public function __construct(private readonly SiteFormSubmitter $submitter = new SiteFormSubmitter())
    {
    }

    public function boot(): void
    {
        add_action('template_redirect', [$this, 'handle'], 1);
    }

    public function handle(): void
    {
        $request = FormRequest::current();
        $form = $request !== null ? SiteFormReader::find($request->formId) : null;
        if ($request === null || $form === null) {
            return;
        }

        nocache_headers();
        $outcome = $this->outcome($request, $form);
        SubmittedForm::remember($request, $outcome);

        if ($request->wantsJson) {
            wp_send_json([
                'status' => $outcome->status->value,
                'redirectUrl' => $outcome->redirectUrl,
                'html' => Timber::compile('components/site-form.twig', ['form' => SiteFormReader::find($form->id)]),
            ]);
        }

        if ($outcome->redirectUrl !== '') {
            wp_redirect($outcome->redirectUrl);
            exit;
        }
    }

    private function outcome(FormRequest $request, SiteForm $form): FormOutcome
    {
        return $request->isProven || $request->isTrapped
            ? $this->submitter->submit($request, $form)
            : FormOutcome::rejected(__('Versturen kan alleen met JavaScript aan. Zet het aan of bel ons.', 'minomarkt'));
    }
}
