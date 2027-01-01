<?php

declare(strict_types=1);

namespace Http\Middlewares;

use Core\RequestContext;
use Core\Response;

/**
 * Scope enforcement helper for external API routes authenticated via AuthenticateApiKey.
 *
 * Usage inside a controller action:
 *     RequireApiScope::check('shipments:read');
 */
final class RequireApiScope
{
    public static function check(string $requiredScope): void
    {
        if (!RequestContext::isApiKeyAuth()) {
            Response::unauthorized('API key authentication is required.');
        }

        if (!RequestContext::hasScope($requiredScope)) {
            Response::forbidden(
                "API key does not have the required '{$requiredScope}' permission."
            );
        }
    }
}
