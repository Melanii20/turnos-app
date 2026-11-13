# Política de seguridad

## Reportar una vulnerabilidad

Si encontrás un problema de seguridad, **no abras un issue público**. Escribí a
`seguridad@aurea.studio` (o al contacto del autor en GitHub) con:

- Descripción del problema y componente afectado.
- Pasos para reproducirlo.
- Impacto estimado.
- Versión o commit donde lo observaste.

Compromiso de respuesta: acuse de recibo en 48 h y evaluación en 5 días hábiles. No se
aplican represalias por reportes de buena fe.

---

## Versiones soportadas

| Versión         | Soporte                    |
| --------------- | -------------------------- |
| `main`          | ✅                         |
| Tags anteriores | ❌ (proyecto de portfolio) |

---

## Medidas implementadas

### Autenticación

- Contraseñas con **bcrypt** (12 rondas); nunca se almacenan en claro.
- JWT **HS256** firmado con `AUTH_SECRET` de al menos 32 caracteres.
- Cookie `httpOnly`, `SameSite=Lax`, `Secure` en producción, expiración de 7 días.
- Validación de sesión en `src/proxy.ts` antes de renderizar rutas privadas.
- Guards de rol en API y páginas (`requireUser`, `requireRole`).

### Autorización

- Roles `ADMIN`, `STAFF`, `CLIENT` con matriz explícita.
- Un cliente solo accede a sus turnos; staff solo a los de su perfil.
- Las mutaciones de turnos validan propiedad y transiciones permitidas.

### CSRF

- Validación de `Origin` contra `Host` en todas las mutaciones.
- Cookie `SameSite=Lax` como segunda barrera.
- No se usan formularios cross-site con estado.

### Entrada y salida

- **Zod** valida body, query y params antes de tocar la base.
- Prisma parametriza consultas; no hay SQL concatenado con input.
- React escapa la salida; no se usa `dangerouslySetInnerHTML`.
- Errores 500 devuelven un mensaje genérico; el detalle queda en logs.

### Fuerza bruta y abuso

- Rate limit en login (10 por IP+email / 15 min), registro (5 por IP / hora) y reservas
  (20 por usuario / hora).
- En producción con varias instancias, usar Upstash Redis para límites compartidos.

### Cabeceras

`next.config.ts` agrega:

- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Permissions-Policy: camera=(), microphone=(), geolocation=()`

### Secretos

- `.env` está en `.gitignore`; solo se versiona `.env.example` con placeholders.
- En AWS, `DATABASE_URL`, `AUTH_SECRET` y `CRON_SECRET` viven en Secrets Manager.
- GitHub Actions usa OIDC; no hay access keys de AWS en el repositorio.

### Base de datos

- RDS privado (sin IP pública), cifrado en reposo y backups automáticos.
- Constraint `appointment_no_overlap` como garantía de integridad.
- Principio de mínimo privilegio en security groups e IAM.

### Dependencias

- `npm audit` se revisa antes de cada release. El único advisory de severidad
  alta en la cadena de Prisma (`deepmerge-ts`) se corrige con un `override`
  a la versión parcheada en `package.json`.
- Los avisos moderados restantes viven en el tooling de ESLint
  (`minimatch` vía `typescript-eslint`), no se incluyen en la imagen de
  producción y todavía no tienen versión parcheada publicada.

---

## Riesgos conocidos y mitigaciones

| Riesgo                                      | Estado    | Mitigación                                                           |
| ------------------------------------------- | --------- | -------------------------------------------------------------------- |
| JWT no revocable antes de expirar           | Aceptado  | Expiración corta relativa (7 días), rotación de `AUTH_SECRET`, HTTPS |
| Sin verificación de email                   | Pendiente | Roadmap: token de verificación                                       |
| Sin recuperación de contraseña              | Pendiente | Roadmap: flujo con token de un solo uso                              |
| Rate limit en memoria con varias instancias | Mitigado  | Upstash Redis opcional                                               |
| Sin WAF                                     | Pendiente | AWS WAF delante del ALB en producción                                |
| Sin CSP estricta                            | Pendiente | Evaluar `Content-Security-Policy` con nonces                         |
| Advisory de `minimatch` en tooling ESLint   | Aceptado  | Solo dev; sin fix upstream; no entra en la imagen de producción      |

---

## Buenas prácticas para contribuir

- No commitear secretos ni datos reales de clientes.
- Ejecutar `npm audit` y los tests antes de un PR.
- Reportar dependencias vulnerables por el canal privado.
- Usar datos sintéticos en seeds, tests y capturas.
