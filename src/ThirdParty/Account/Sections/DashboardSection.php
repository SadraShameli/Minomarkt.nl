<?php

declare(strict_types=1);

namespace App\ThirdParty\Account\Sections;

use App\Helpers\DashboardContext;
use App\ThirdParty\Account\AbstractAccountSection;
use App\ThirdParty\Account\View\SectionHeading;

final class DashboardSection extends AbstractAccountSection
{
    public function slug(): string
    {
        return '';
    }

    public function label(): string
    {
        return __('Overzicht', 'minomarkt');
    }

    public function icon(): string
    {
        return 'user';
    }

    public function priority(): int
    {
        return 10;
    }

    public function heading(): SectionHeading
    {
        $user = wp_get_current_user();

        return new SectionHeading(
            sprintf(
                /* translators: %s: customer display name */
                __('Hi, %s', 'minomarkt'),
                (string) $user->display_name,
            ),
            '',
            __('Account', 'minomarkt'),
        );
    }

    public function render(string $subpath): string
    {
        return $this->view('woocommerce/myaccount/dashboard-section.twig', [
            'account' => DashboardContext::build(),
        ]);
    }
}
