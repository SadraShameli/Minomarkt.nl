<?php

declare(strict_types=1);

namespace App\Cli;

use App\Core\EnvironmentType;
use App\ThirdParty\Newsletter\NewsletterInvitation;
use App\ThirdParty\Newsletter\NewsletterProviderResolver;

final class NewsletterTemplateCommand extends Command
{
    private const string SAMPLE_LINK = 'https://example.com/';

    protected string $name = 'mino newsletter template';

    protected string $shortDesc = 'Zet de bevestigingsmail van de nieuwsbrief bij de e-mailprovider, of werkt hem bij. Kan vaker worden gedraaid. --export toont de mail zonder iets te versturen.';

    public function handle(array $args, array $assoc): void
    {
        if ((bool) \WP_CLI\Utils\get_flag_value($assoc, 'export', false)) {
            \WP_CLI::line(NewsletterInvitation::html(self::SAMPLE_LINK));

            return;
        }
        if (EnvironmentType::current() !== EnvironmentType::Production) {
            \WP_CLI::error('Alleen op de live site: de links en afbeeldingen in de mail wijzen naar deze site. Gebruik --export om de mail te bekijken.');
        }

        $provider = NewsletterProviderResolver::make();
        if ($provider === null) {
            \WP_CLI::error('De nieuwsbrief staat uit of heeft geen API-sleutel.');

            return;
        }
        $id = $provider->prepareInvitation();
        \WP_CLI::success(sprintf('%s-template %d staat klaar.', $provider->label(), $id));
    }
}
