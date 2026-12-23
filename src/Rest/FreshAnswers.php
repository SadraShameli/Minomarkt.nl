<?php

declare(strict_types=1);

namespace App\Rest;

use App\Core\Bootable;

final class FreshAnswers implements Bootable
{
    public function boot(): void
    {
        add_filter('rest_post_dispatch', [$this, 'neverStore'], PHP_INT_MAX, 3);
    }

    public function neverStore(\WP_HTTP_Response $response, \WP_REST_Server $server, \WP_REST_Request $request): \WP_HTTP_Response
    {
        if (str_starts_with($request->get_route(), '/' . BaseController::NAMESPACE . '/')) {
            do_action('litespeed_control_set_nocache', 'mino answers are always fresh');
            $response->header('Cache-Control', 'no-store');
        }

        return $response;
    }
}
