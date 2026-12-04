# Preparar la instancia ACuba-dev (pasos manuales)

Lo hace una persona con acceso a Auth0 y Twilio de ACuba-dev. Las demás instancias se preparan igual, cambiando los nombres.

## 1. Auth0: registrar la aplicación del clon

Es lo mismo que se hizo para `customer-360`, pero en el tenant de **ACuba-dev**. Es el mismo tenant donde inician sesión hoy los agentes de ACuba-dev y el que usa el serverless `auth0` (`serverless/auth0/.env.acuba.dev`).

### 1.1 Crear la aplicación
*Applications → Applications → **+ Create Application***

| Campo | Valor |
|---|---|
| Name | `Flex Clone (ACuba dev)` |
| Choose an application type | **Regular Web Applications** |

**Create**. Si pregunta qué tecnología usas, salta ese paso.

### 1.2 Pestaña *Settings*
En la sección *Application URIs*:

| Campo | Valor |
|---|---|
| Application Login URI | *(vacío)* |
| Allowed Callback URLs | `http://localhost:5173/auth/callback` |
| Allowed Logout URLs | `http://localhost:5173` |
| Allowed Web Origins | *(vacío)* |
| Allowed Origins (CORS) | *(vacío)* |

Abajo del todo, **Save Changes**.

Cuando haya dominio de dev, se agrega a las dos listas separado por coma, por ejemplo `http://localhost:5173/auth/callback, https://<dominio-dev>/auth/callback`.

### 1.3 Pestaña *Credentials*
| Campo | Valor |
|---|---|
| Authentication Method | **Client Secret (Post)** (suele venir así por defecto) |

### 1.4 Pestaña *Connections*
- Activar **Username-Password-Authentication**, la misma que usan hoy los agentes. Es la que usa `serverless/auth0/create-user.js`.
- Desactivar las demás si aparecen (Google, etc.), salvo que los agentes también entren con ellas.

### 1.5 Pestaña *Organizations* (si aparece)
| Campo | Valor |
|---|---|
| Types of users | **Individuals** |

Si hoy el login de Flex obliga a elegir organización, avísame y lo ajustamos.

### 1.6 Llevar las credenciales al clon (sin pasármelas)
En la pestaña *Settings* están el **Client ID** y el **Client Secret**. Cópialos tú en `apps/bff/.env.local`, que está en `.gitignore` y yo no leo:

```bash
cp apps/bff/.env.example apps/bff/.env.local
```

```ini
AUTH0_CLIENT_ID=<Client ID>
AUTH0_CLIENT_SECRET=<Client Secret>
AUTH0_SECRET=<resultado de: openssl rand -hex 32>
```

Nada más en Auth0: no hace falta API ni Action. Roles, company y team los lee el BFF del `app_metadata` con la aplicación M2M del serverless `auth0` (ADR 0012).

## 2. Twilio: nada que crear

El BFF lee de los `.env` actuales las variables que ya existen. Están configuradas en `apps/bff/.env.local` con `ENV_FILES` y `AUTH0_M2M_ENV_FILE`:

| Variable | Sale de |
|---|---|
| `ACCOUNT_SID`, `WORKSPACE_SID`, `FLEX_AGENT_CONNECTION_SYNC_SERVICE_SID` | `serverless/serverlesscallcentrever2/.env.acuba.dev` |
| `TWILIO_API_KEY`, `TWILIO_API_SECRET` | `serverless/serverless-agent-stats/.env.acuba.dev` |
| `WORKERCOMPANY`, `URL_GLOBAL_SERVICE` | `flex/callcentrever2/.env.acuba-dev` |
| `AUTH0_DOMAIN` y la M2M (`AUTH0_M2M_CLIENT_ID/SECRET`) | `serverless/auth0/.env.acuba.dev` (su `AUTH0_CLIENT_ID/SECRET`) |

Ya comprobé que en ACuba-dev existen todas y tienen el formato esperado. Lo hice con un script que solo dice si cada variable existe; ningún valor pasó por mí. Para prod conviene una API key de Twilio propia del clon.

### 2.1 Comprobaciones (hechas)
- La actividad a la que pasa el agente al cerrar sesión es **`Not Ready`**, porque el workspace no tiene "Offline". Está en `OFFLINE_ACTIVITY_NAME`.
- El formato de identity de los workers nuevos coincide con el de los que crea el SSO de Flex (`client:usuario_40gmail_2Ecom`).

### 2.2 Un agente de prueba
Una persona en Auth0 ACuba-dev que:
- tenga `app_metadata` con `company`, `flex.roles` y `flex.team`;
- ya exista como worker;
- tenga al menos un team con skills en `company-v3.json` (por ejemplo `envios` o `mercado`).

## 3. Correr en local

Se asume que este repo está al lado de `twilio/`, como hoy (`twonary/flex-clone` y `twonary/twilio`).

```bash
pnpm install
pnpm --filter @flex-clone/web make-config --instance acuba-dev   # genera public/config.json (logo y colores) desde el .env de callcentrever2
pnpm dev:bff    # BFF en :8787
pnpm dev:web    # abrir http://localhost:5173
```

Al abrir la app te manda al login de Auth0 y vuelve ya con sesión. Si falta alguna variable, el BFF lo dice al arrancar, nombrando las variables y nunca sus valores.

## 4. AWS (para el paso 9: despliegue)

No hace falta todavía.
- Cuenta y región: propongo `us-east-1`, como lo demás.
- Un perfil o rol con permisos para CDK, y `cdk bootstrap` hecho en esa región.
- El **dominio** de dev del clon y quién maneja su DNS, para el certificado de CloudFront. La web y el BFF van en ese mismo dominio.
- El secreto de Secrets Manager con las variables secretas, con los mismos nombres: credenciales de Twilio, `AUTH0_CLIENT_SECRET`, `AUTH0_SECRET` y `AUTH0_M2M_CLIENT_SECRET`.
