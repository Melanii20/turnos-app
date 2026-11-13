# ADR-0001 · Next.js fullstack con TypeScript

- **Estado:** aceptado
- **Fecha:** 2026-11-13

## Contexto

El proyecto debía demostrar habilidades fullstack reales (frontend, backend, base de
datos, deploy) y ser fácil de correr y revisar por un reclutador o un equipo técnico.
También tenía que sostener autenticación, rutas protegidas y una API.

## Decisión

Usar **Next.js 16 con App Router, React 19 y TypeScript estricto** como única
aplicación:

- Páginas renderizadas en el servidor para datos sensibles (agenda, panel).
- Route Handlers para la API REST.
- `proxy.ts` para sesión y autorización por rol.
- Un solo artefacto de deploy (imagen standalone) para ECS.

## Consecuencias

**Positivas**

- Un solo lenguaje y un solo deploy: menos superficie operativa.
- Server Components permiten leer la base sin exponer credenciales al cliente.
- El tipado extremo a extremo reduce errores de contrato.
- Fácil de correr en local (`npm run dev`).

**Negativas**

- El acoplamiento al framework es alto; migrar el frontend a otra tecnología implicaría
  reescribir las rutas.
- El runtime de Next impone convenciones (params como Promise, cookies async, proxy en
  lugar de middleware) que hay que respetar.

## Alternativas consideradas

- **React + Express/NestJS separados:** más “clásico”, pero duplica configuración,
  deploy y tipos compartidos.
- **Remix / SvelteKit:** buenas opciones, con menos ecosistema de ejemplo para el
  objetivo del portfolio.

## Referencias

- `src/app`, `src/proxy.ts`, `next.config.ts`
- [Documentación de Next.js 16](https://nextjs.org/docs)
