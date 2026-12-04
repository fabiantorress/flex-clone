# Login como en customer-360: Regular Web App, el BFF maneja la sesión con cookie

El login funciona igual que en `customer-360`. Cada tenant de Auth0 tiene una aplicación **Regular Web Application** para el clon, y el BFF hace el flujo completo (`/auth/login`, `/auth/callback`, `/auth/logout`), con authorization code, PKCE y el client secret en el servidor. La sesión vive en una cookie `HttpOnly` cifrada con `AUTH0_SECRET`. Las variables se llaman igual que en `customer-360`: `AUTH0_DOMAIN`, `AUTH0_CLIENT_ID`, `AUTH0_CLIENT_SECRET`, `AUTH0_SECRET` y `APP_BASE_URL`.

Roles, company y team no viajan en el token. El BFF los lee del `app_metadata` con la aplicación Machine-to-Machine que ya usa el serverless `auth0`, así que no hace falta instalar ninguna Action, y un cambio de roles se aplica en la siguiente sesión sin volver a loguearse.

La web y el BFF se sirven en el **mismo dominio**: en producción, CloudFront manda `/api/*` y `/auth/*` al BFF; en local, el proxy de Vite. Así la cookie es de primera parte. Las rutas `/api/*` exigen además el header `X-Requested-With: flex-clone` contra CSRF.

## Considered Options

- **SPA con `@auth0/auth0-react`, una API (audience) en Auth0 y una Action que agrega claims.** Era el diseño inicial. Lo descartamos porque exigía crear tres objetos en Auth0 por tenant, dejaba el token en el navegador y era un modelo distinto del que el equipo ya opera en `customer-360`.

## Consequences

- El BFF guarda el client secret de la aplicación y `AUTH0_SECRET` (Secrets Manager en AWS).
- La infraestructura debe servir la web y el BFF bajo el mismo dominio.
