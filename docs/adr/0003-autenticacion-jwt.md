# ADR-0003 · Autenticación propia con JWT en cookie httpOnly

- **Estado:** aceptado
- **Fecha:** 2026-11-13

## Contexto

El producto tiene tres roles (`ADMIN`, `STAFF`, `CLIENT`) y necesita sesiones
persistentes, protección de rutas de página y de API, y tests sin navegador.

## Decisión

Implementar autenticación propia:

- Contraseñas con **bcryptjs** (12 rondas).
- **JWT HS256** firmado con `jose`, con `sub`, `role`, `name`, `email` y expiración de
  7 días.
- Cookie `aurea_session` `httpOnly`, `SameSite=Lax`, `Secure` en producción.
- Guards de servidor: `requireUser`, `requireRole`, `requireAtLeast`.
- `src/proxy.ts` valida la cookie antes de renderizar rutas privadas.

## Consecuencias

**Positivas**

- Control total del flujo y de los claims; fácil de testear (firma/verificación).
- Sin dependencia de un proveedor externo ni de tablas de sesión.
- La sesión es stateless: escala horizontalmente sin sticky sessions.

**Negativas**

- No hay revocación inmediata: rotar `AUTH_SECRET` invalida todas las sesiones.
- Hay que implementar y mantener recuperación de contraseña, refresh y auditoría.
- Un JWT robado es válido hasta su expiración (mitigado con `httpOnly` y HTTPS).

## Alternativas consideradas

- **Auth.js (NextAuth):** más rápido de integrar, pero menos control y más magia en un
  proyecto pensado para demostrar fundamentos.
- **Sesiones en base de datos:** revocables, pero agregan una consulta por request y
  estado compartido.
- **Clerk/Auth0:** excelente para producto, pero no demuestra implementación propia.

## Referencias

- `src/lib/auth/*`
- `src/proxy.ts`
- `tests/unit/auth.test.ts`
