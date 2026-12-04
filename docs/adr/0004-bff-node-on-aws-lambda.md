# Backend propio (BFF) en Node/TypeScript sobre AWS Lambda

El clon tiene su propio backend, un BFF en Node + TypeScript sobre AWS Lambda + API Gateway. Se encarga de:

- manejar el login con Auth0 y la sesión (ADR 0012);
- guardar las credenciales de Twilio en Secrets Manager;
- entregar los tokens del navegador (TaskRouter, Voice, Conversations, Sync);
- hacer las operaciones de servidor: conferencias, monitoreo, transferencias, llamadas salientes, creación de tareas de chat y sincronización de workers.

El navegador habla **solo** con el BFF, que también hace de proxy hacia los Lambdas de AWS que hoy se llaman directo desde el plugin. Las API keys dejan de viajar en el bundle y pasan a Secrets Manager.

Lo pusimos en AWS y no en Twilio Functions porque toda la infraestructura propia (Lambdas, DynamoDB, SQS, Step Functions) ya vive en AWS, y porque Functions limita el runtime, el tiempo de ejecución y el manejo de secretos.
