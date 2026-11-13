# Architecture Decision Records

Registro de las decisiones técnicas importantes y su contexto. Formato basado en
[Michael Nygard](https://cognitect.com/blog/2011/11/15/documenting-architecture-decisions).

| ADR                                   | Decisión                                        | Estado                   |
| ------------------------------------- | ----------------------------------------------- | ------------------------ |
| [0001](0001-nextjs-fullstack.md)      | Next.js fullstack con TypeScript                | Aceptado                 |
| [0002](0002-postgresql-prisma.md)     | PostgreSQL + Prisma como fuente de verdad       | Aceptado                 |
| [0003](0003-autenticacion-jwt.md)     | Autenticación propia con JWT en cookie httpOnly | Aceptado                 |
| [0004](0004-doble-reserva.md)         | Tres capas contra la doble reserva              | Aceptado                 |
| [0005](0005-outbox-notificaciones.md) | Outbox para notificaciones por email            | Aceptado                 |
| [0006](0006-infraestructura-aws.md)   | Infraestructura AWS con Terraform y OIDC        | Documentado, no aplicado |

## Cuándo crear un ADR

- Cambios de arquitectura o de tecnología.
- Decisiones con trade-offs que alguien podría cuestionar en el futuro.
- Reglas de negocio con impacto técnico (por ejemplo, ventana de cancelación).

## Plantilla

```markdown
# ADR-XXXX · Título

- **Estado:** propuesto | aceptado | reemplazado | obsoleto
- **Fecha:** YYYY-MM-DD

## Contexto

¿Qué problema hay que resolver? ¿Qué restricciones existen?

## Decisión

¿Qué se decidió hacer?

## Consecuencias

Positivas y negativas.

## Alternativas consideradas

Qué se evaluó y por qué se descartó.

## Referencias

Archivos, issues o documentación.
```
