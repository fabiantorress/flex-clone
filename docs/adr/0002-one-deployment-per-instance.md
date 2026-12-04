# Un despliegue por instancia (tenant × entorno)

La app se despliega cuatro veces, una por instancia: ACuba-dev, ACuba-prod, Cuballama-dev y Cuballama-prod. Cada despliegue usa su propio tenant de Auth0 y su propia cuenta de Twilio. El tenant lo fija el despliegue y no se elige al iniciar sesión. Elegimos esto porque la infraestructura actual ya separa así Auth0 y Twilio. Juntar los tenants en un solo despliegue obligaría a unir los tenants de Auth0 o a manejar varios issuers en un mismo despliegue.

Al principio se había decidido "un solo despliegue y el tenant sale del login". Se revirtió al confirmar que hay cuatro tenants de Auth0.

## Consequences

- Hay un solo build. Cada despliegue sirve su propia configuración en tiempo de ejecución (Auth0, URL del BFF, logo, colores) y nada de la instancia queda fijado en el build.

- Una persona que trabaja en dos tenants inicia sesión por separado en cada despliegue.
- Tenant y company siguen siendo conceptos distintos: el tenant lo fija el despliegue, y la company filtra lo que ve un agente dentro de él.
