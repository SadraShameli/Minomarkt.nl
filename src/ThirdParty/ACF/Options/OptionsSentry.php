<?php

declare(strict_types=1);

namespace App\ThirdParty\ACF\Options;

use App\Core\Config\Section\SentryField;
use App\ThirdParty\ACF\Base\BaseOptions;

final class OptionsSentry extends BaseOptions
{
    public static string $pageTitle = 'Sentry';

    public static string $menuTitle = 'Sentry';

    public static string $menuSlug = 'sentry';

    protected bool $isMain = false;

    protected function getParentSlug(): string
    {
        return OptionsGeneral::$menuSlug;
    }

    protected function addFields(): void
    {
        $this->fields
            ->addTab('general', [
                'label' => 'General',
                'placement' => 'left',
            ])
            ->addTrueFalse(SentryField::Enabled->value, [
                'label' => 'Sentry inschakelen',
                'instructions' => 'Toggle Sentry error tracking aan/uit',
                'ui' => 1,
                'default_value' => 1,
            ])
            ->addText(SentryField::Environment->value, [
                'label' => 'Omgeving',
                'instructions' => 'Overschrijft WP_ENVIRONMENT_TYPE. Leeg laten om automatisch te detecteren.',
                'placeholder' => 'production',
            ])
            ->addTrueFalse(SentryField::SendPii->value, [
                'label' => 'Stuur PII mee',
                'instructions' => 'Voeg gebruikers-ID en e-mailadres toe aan foutrapportages.',
                'ui' => 1,
                'default_value' => 0,
            ])

            ->addTab('php', [
                'label' => 'PHP',
                'placement' => 'left',
            ])
            ->addText(SentryField::PhpDsn->value, [
                'label' => 'PHP DSN',
                'instructions' => 'Sentry DSN voor server-side PHP foutregistratie.',
                'placeholder' => 'https://<key>@<org>.ingest.sentry.io/<project>',
            ])
            ->addNumber(SentryField::TracesSampleRate->value, [
                'label' => 'Traces sample rate',
                'instructions' => 'PHP performance tracing (0.0 – 1.0).',
                'min' => 0,
                'max' => 1,
                'step' => 0.01,
                'placeholder' => '0.1',
            ])

            ->addTab('browser', [
                'label' => 'Browser',
                'placement' => 'left',
            ])
            ->addText(SentryField::BrowserDsn->value, [
                'label' => 'Browser DSN',
                'instructions' => 'Sentry DSN voor client-side JavaScript. Leeg laten om PHP DSN te gebruiken.',
                'placeholder' => 'https://<key>@<org>.ingest.sentry.io/<project>',
            ])
            ->addNumber(SentryField::BrowserTracesSampleRate->value, [
                'label' => 'Browser traces sample rate',
                'instructions' => 'Browser performance tracing (0.0 – 1.0).',
                'min' => 0,
                'max' => 1,
                'step' => 0.01,
                'placeholder' => '0.1',
            ])
            ->addNumber(SentryField::BrowserReplaysSessionRate->value, [
                'label' => 'Session replay rate',
                'instructions' => 'Kans dat een sessie wordt opgenomen (0.0 – 1.0).',
                'min' => 0,
                'max' => 1,
                'step' => 0.01,
            ])
            ->addNumber(SentryField::BrowserReplaysErrorRate->value, [
                'label' => 'Error replay rate',
                'instructions' => 'Kans dat een sessie bij een fout wordt opgenomen (0.0 – 1.0). Leeg laten om uit te schakelen.',
                'min' => 0,
                'max' => 1,
                'step' => 0.01,
                'default_value' => 1,
            ])
        ;
    }
}
