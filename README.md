# Flex Clone

Escritorio de contact center propio que reemplaza la interfaz de Twilio Flex para ACuba y Cuballama. Usa Twilio (TaskRouter, Conversations, Voice, Sync) directamente y no depende de nada que solo exista con Flex.

- Vocabulario: [GLOSSARY.md](GLOSSARY.md)
- Decisiones: [docs/adr/](docs/adr)
- Plan del hito actual: [docs/plan/M1.md](docs/plan/M1.md)
- Preparar una instancia: [docs/setup/acuba-dev.md](docs/setup/acuba-dev.md)

## Estructura

| Carpeta | Qué es |
|---|---|
| `apps/web` | App del agente y del supervisor (React, Vite, shadcn/ui, Tailwind) |
| `apps/bff` | Backend del clon (Node/TS sobre AWS Lambda): login con Auth0 y sesión, tokens de Twilio, workers, skills, heartbeat |
| `packages/shared` | Tipos y lógica compartida: config de instancia, claims, contrato del BFF, skills, zonas, acciones |

## Comandos

```bash
pnpm install
pnpm test        # todos los tests
pnpm typecheck
pnpm lint
pnpm dev:bff     # BFF local en :8787 (requiere apps/bff/.env.local; lee los .env de los serverless)
pnpm dev:web     # app en :5173, con proxy al BFF (requiere public/config.json: pnpm --filter @flex-clone/web make-config --instance acuba-dev)
```

## Extender la app

Las funciones extra (los plugins de Flex portados) son módulos en `apps/web/src/modules/` (ADR 0003). Un módulo:
- agrega componentes a zonas con nombre (`SLOTS` en `packages/shared/src/slots.ts`);
- escucha acciones del bus con `before`/`after`, o las reemplaza (`ActionBus` en `apps/web/src/core/actions.ts`);
- puede montar componentes de fondo mientras hay sesión.

Ver `apps/web/src/modules/callcentre/index.ts` como ejemplo.
