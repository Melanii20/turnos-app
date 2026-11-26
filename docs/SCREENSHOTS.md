# Galería visual

Capturas reales del producto, generadas con Playwright sobre la aplicación en
ejecución. Todas las imágenes viven en [`screenshots/`](screenshots) y se
muestran directamente en GitHub.

---

## 1. Landing y acceso

| Landing pública — propuesta y agenda del día | Login con autocompletado de cuentas demo |
| -------------------------------------------- | ---------------------------------------- |
| ![Landing](screenshots/01-landing.png)       | ![Login](screenshots/02-login.png)       |

La landing consulta los servicios, profesionales y los primeros turnos del día
en el servidor. El login trae botones para entrar como admin, staff o cliente.

---

## 2. Reserva en cuatro pasos

| Paso 1 — elegir servicio                         | Paso 2 — elegir profesional                        |
| ------------------------------------------------ | -------------------------------------------------- |
| ![Servicios](screenshots/03-booking-service.png) | ![Profesionales](screenshots/04-booking-staff.png) |

| Paso 3 — grilla de horarios reales               | Paso 4 — confirmación                               |
| ------------------------------------------------ | --------------------------------------------------- |
| ![Horarios](screenshots/05-booking-schedule.png) | ![Confirmación](screenshots/06-booking-confirm.png) |

| Resultado                                                 |
| --------------------------------------------------------- |
| ![Reserva confirmada](screenshots/07-booking-success.png) |

La grilla se calcula con el motor de disponibilidad (buffers, lead time,
ventanas laborales y ausencias). Si otro cliente ocupa el horario mientras se
reserva, la interfaz refresca los slots en vez de crear un turno inválido.

---

## 3. Agenda del cliente

| Próximos turnos, historial y cancelación                   |
| ---------------------------------------------------------- |
| ![Agenda del cliente](screenshots/08-client-dashboard.png) |

El cliente ve solo sus turnos y puede cancelar hasta 2 horas antes del inicio.

---

## 4. Panel del equipo

| Resumen operativo (KPIs)                    | Agenda y tabla de turnos con filtros             |
| ------------------------------------------- | ------------------------------------------------ |
| ![Panel](screenshots/09-admin-overview.png) | ![Turnos](screenshots/10-admin-appointments.png) |

| ABM de servicios                                | Profesionales y horarios                  |
| ----------------------------------------------- | ----------------------------------------- |
| ![Servicios](screenshots/11-admin-services.png) | ![Equipo](screenshots/12-admin-staff.png) |

Las transiciones de estado están validadas: confirmar, completar, cancelar y
marcar ausencia. Cada cambio queda registrado en `AuditLog`.

---

## 5. Versión mobile

| Landing en viewport de teléfono              |
| -------------------------------------------- |
| ![Mobile](screenshots/13-mobile-landing.png) |

---

## Regenerar las capturas

```bash
# 1. Servidor corriendo y base sembrada
docker compose up -d db
npm run db:deploy
npm run db:seed
npm run dev

# 2. En otra terminal
npm run screenshots
```

El script recorre el flujo real con un usuario de prueba, toma las 13 imágenes
en `docs/screenshots/` y cancela la reserva que creó, para no dejar datos
espurios en la agenda.
