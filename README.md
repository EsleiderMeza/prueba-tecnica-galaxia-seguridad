# Prueba técnica · Galaxia Seguridad

Sistema de gestión de soporte técnico e inventario tecnológico: app móvil React Native (Expo) conectada a una API REST Laravel publicada, con base de datos PostgreSQL persistente.

## Entrega (30 de noviembre de 2026)

| Entregable | Dónde |
|---|---|
| App instalable (APK Android) | Descarga directa: https://expo.dev/artifacts/eas/fTE_L7lalqMk1cQ6ejHRvIPkZQJGuh9x6hlNgmTtcBs.apk (página del build con código QR: https://expo.dev/accounts/esleidermeza/projects/galaxia-soporte/builds/fdb0531a-4f34-41a4-992e-03d5a7eeac4c) |
| URL pública del backend | https://galaxia-soporte-api.onrender.com/api (salud: [`/up`](https://galaxia-soporte-api.onrender.com/up)) |
| Credenciales de prueba | Contraseña `password` para todas: `admin@galaxia.com` (administrador), `tecnico@galaxia.com` y `tecnico2@galaxia.com` (técnicos), `usuario@galaxia.com` (usuario) |
| Documentación completa | [`docs/README.md`](docs/README.md): manual técnico, de instalación y de usuario, API, diagrama entidad-relación, despliegue y evidencias |
| Código fuente React Native | [`app-movil/`](app-movil/) (Expo SDK 58, TypeScript, Expo Router) |
| Código fuente Laravel | [`backend/`](backend/) (Laravel 13 + Sanctum, PHP 8.3) |
| Base de datos y migraciones | [`backend/database/migrations/`](backend/database/migrations/) y datos iniciales en [`backend/database/seeders/`](backend/database/seeders/) |
| Evidencias de pruebas | [`docs/EVIDENCIAS.md`](docs/EVIDENCIAS.md) |

> El servidor gratuito de Render se duerme tras 15 minutos sin uso: la primera petición puede tardar hasta un minuto.

## Estructura

| Carpeta | Contenido |
|---|---|
| [`app-movil/`](app-movil/) | App móvil React Native |
| [`backend/`](backend/) | API REST Laravel, migraciones, seeders y pruebas automáticas |
| [`docs/`](docs/) | Documentación de la entrega |
| [`render.yaml`](render.yaml) | Despliegue del backend en Render |
| [`mock-api/`](mock-api/) | API simulada que se usó solo al inicio del desarrollo (no hace falta para la entrega) |

## Probar rápido

1. **En el teléfono**: instalar el APK del enlace de arriba e iniciar sesión con una cuenta de prueba ([manual de instalación, opción A](docs/MANUAL_INSTALACION.md#a-instalar-el-apk-en-android)).
2. **API desde PowerShell**:
   ```powershell
   $r = Invoke-RestMethod -Method Post -Uri https://galaxia-soporte-api.onrender.com/api/login -ContentType "application/json" -Body '{"email":"admin@galaxia.com","password":"password"}'
   Invoke-RestMethod -Uri https://galaxia-soporte-api.onrender.com/api/equipos -Headers @{ Authorization = "Bearer $($r.token)"; Accept = "application/json" }
   ```
3. **Prueba completa de la API** (necesita Node.js 18 o superior): `node docs/pruebas/prueba-api.mjs` recorre login, equipos, solicitudes, asignación, diagnóstico, estados e historial contra la API publicada.
4. **Todo en local**: ver [manual de instalación, opción C](docs/MANUAL_INSTALACION.md#c-instalación-local-completa).
