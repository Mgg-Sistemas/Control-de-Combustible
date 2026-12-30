# SQL — qué falta correr

> **Actualizado y verificado en producción el 30/12/2026 (`ddcwqmuqdqnsrtpticpx`).**
>
> **Creado el 28/08/2026.** Es la **única** lista buena. Antes había **tres**, en tres documentos
> distintos, y **se contradecían entre sí**:
>
> | Dónde estaba | Fecha | Problema |
> |---|---|---|
> | `docs/HANDOFF-CLAUDE.md` §8 | 14-ago | Marcaba un bloqueante que las otras dos ni mencionan |
> | `docs/CONTEXTO-PARA-NUEVO-CHAT.md` §8 | 17-ago | Conjunto **distinto**; se saltaba el bloqueante |
> | `docs/MANUAL-USUARIO.md` §4.25 | — | Una **tercera** lista, y directivas sueltas en 21 líneas más |
>
> Las tres quedan **anuladas por este archivo**. Si encuentras otra lista, está vieja.

---

## ⚠️ Lo primero que hay que entender

**Editar un `.sql` no lo aplica.** Estos archivos no se ejecutan solos: hay que abrirlos, copiarlos
y correrlos a mano en **Supabase → SQL Editor**. Un archivo perfecto sin correr no sirve de nada.

**No hay tabla de migraciones.** Son 175 archivos en `supabase/`, sin numerar y sin registro de
ejecución. La única forma de saber si algo se corrió es **preguntárselo a la base**. Por eso cada
fila de abajo trae su consulta de comprobación.

---

## 🟠 Único pendiente técnico vigente (NO es SQL)

### Despliegue de la Edge Function `admin-create-user`

El enum `user_role` ya incluye los 8 roles desde el 28/08/2026 (`rol_coordinador_inspectores_enum.sql`
verificado), pero la Edge Function `admin-create-user` sigue en **`v12` (junio 2026)** sin
`coordinador_inspectores`, y **el CI no la publica**:

```bash
supabase functions deploy admin-create-user --project-ref ddcwqmuqdqnsrtpticpx
```

> **No es bloqueante:** la pantalla ya reenvía el rol después de crear al usuario, así que el bug
> está tapado aunque la función desplegada siga siendo la vieja. Desplegarla cierra la causa de raíz.

---

## ⚠️ Revisión puntual (NO correr sin respaldo ni autorización)

### `payloaders_noche_0_y_tope_24h.sql`

Script histórico del **12/08/2026** que ejecuta `UPDATE`/`DELETE` sobre `machine_rounds` y
`machine_work_segments` (corrige payloaders de esa noche y aplica un tope histórico de 24 h).
**No debe correrse a ciegas.**

- **Hallazgo de la auditoría del 30/12/2026:** siguen existiendo **13 filas** en `public.machine_rounds`
  con `coalesce(day_hours, 0) + coalesce(night_hours, 0) > 24.01`. Conviene listarlas primero en
  solo lectura antes de decidir si se corrigen.

### `auto_close_jornadas.sql` — ⛔ NO re-correr el archivo viejo del repo

En producción, `public.auto_close_jornadas()` **ya tiene una versión más nueva (26/09/2026)** que
respeta el interruptor manual `jornadas_cierre_config.cierre_automatico = true` además de
`least(12, ...)`, y el cron `auto-close-jornadas` (`*/10 * * * *`) está **`active = true`**.
Re-correr el `.sql` viejo del repo **pisaría** la versión más reciente y rompería el interruptor de
cierre manual.

### ⛔ `recuperar_jornadas_sin_cerrar.sql` — NO CORRER

**Infla los pagos.** Cierra jornadas viejas contando horas que nadie trabajó. Está escrito y se
conserva, pero **no se corre** sin hablarlo antes con el cliente.

---

## ⚪ No requeridos hoy (sin uso en la app actual)

| Archivo | Estado real al 30/12/2026 |
|---|---|
| `servicio_maquinaria_tabla_propia.sql` | La tabla `servicio_registros` **no existe** en producción y `src/` tiene **`0` referencias** a ella (la app nunca migró a esa tabla). |
| `diagnostico_crons_y_jornadas_abiertas.sql` | Solo lectura: lista `cron.job`. No es una migración. |

### Obras Públicas — módulo retirado

`op_external_machines.sql` · `op_realtime.sql` · `op_edificio_removidos.sql` ·
`op_edificio_reporte_fase2.sql` · `op_daily_reports.sql`

Ninguna tabla `op_*` de Obras Públicas existe en producción (`edificios.sub_sector` y
`ubicaciones_obra` en `supabase_realtime` **sí** existen). En `src/`, esas tablas solo aparecen
como diccionario histórico en `src/lib/auditModulos.ts` (módulo retirado).

---

## ❓ Citados en la documentación pero **el archivo no existe**

Si alguien te manda correr uno de estos, no lo busques: no está.

| Citado en | Archivo | Qué pasó |
|---|---|---|
| `docs/plan-mejoras.html:239` | `desactivar_maquinas_faltantes.sql` | Se borró a propósito (`034c2118`), **pero el HTML sigue diciendo "✓ Hecho"**. Hay lógica viva en producción sin archivo que la describa. |
| `sos_la_guaira_full_backfill_y_noche_viva.sql:141` | `completar_jornadas_full_maquinas_faltantes.sql` | **Nunca existió** en ninguna rama |
| `src/types/database.ts:142` | `vehiculos_en_espera.sql` | Nunca existió. **Verificado el 30/12/2026:** la columna `vehicles.en_espera` **sí existe** en producción aunque el SQL no esté versionado. |

También: la definición de `truck_yard_logs` **solo existe en producción** (**verificado el
30/12/2026:** la tabla `public.truck_yard_logs` **sí existe** en producción; `docs/plan-mejoras.html:697`
lo reconoce).

---

## ✅ Corridos y verificados en producción

| Archivo | Cuándo |
|---|---|
| `machine_rounds_jornada_marked_by.sql` | **30/12/2026** (era 🔴 bloqueante) — verificado `machine_rounds.jornada_marked_by: uuid` y `upsert_machine_round` actualizado con `jornada_marked_by` |
| `quitar_adopcion_automatica_placeholder.sql` | **30/12/2026** — verificado **`0` crons `*placeholder*`** en `cron.job` y **`0` máquinas** en `MAQUINAS FALTANTES` |
| `auto_close_jornadas.sql` (y `reconciliar_horas_ronda`) | **30/12/2026** — verificado `least(12, ...)`, versión del **26/09/2026** con `jornadas_cierre_config.cierre_automatico` y 4 crons de jornadas `active = true` (`auto-close-jornadas`, `clear-stale-declarations`, `expire-paradas-no-trabajo`, `reconciliar-horas-ronda`). **NO re-correr el archivo viejo** |
| `mangueras_cobrar_todos_encargados.sql` | **30/12/2026** — verificado **`31` cuentas `por_cobrar`** de mangueras en `public.cuentas` |
| `mangueras_orden_gerente_general.sql` | **30/12/2026** — verificado **`hose_services.orden_gg`** en producción |
| `empleados_varios_contactos_emergencia.sql` | **08/09/2026** — la comprobación devolvió **`emergency_contacts \| jsonb`**. Cada trabajador ya puede tener varios contactos de emergencia; el nº 1 se sigue espejando en las tres columnas viejas que leen la vista de nómina y el PDF |
| `auditoria_reencender_tablas_humanas.sql` | **07/09/2026** — verificado en `pg_trigger`: **42 `trg_audit` encendidos**, solo `machine_rounds` sigue apagado a propósito (tiene `trg_audit_humano`). Reenciende la bitácora en 32 tablas que estaban apagadas desde el **09/08** (el apagón por los crons no fue solo de jornadas). Medido antes: 440–830 filas/día, ~0,4 MB/día. **Válvula pendiente:** el 08/09 contar filas por tabla en 24 h (la consulta está al final del archivo); si alguna sube a miles, es un cron y se apaga esa sola |
| `inventory_movements_vehiculo.sql` | **07/09/2026** — la comprobación devolvió **1 fila: `vehicle_id`**. La nota de salida ya guarda el vehículo vinculado, no solo en el texto |
| `rol_coordinador_inspectores_enum.sql` | **28/08/2026** — `quedo_registrado = true`, 8 roles en el enum |
| `servicio_editar.sql` | 26/08/2026 — verificación 7/7 en verde |
| `vaciar_obras_publicas.sql` | semana del 14/08 |
| `expira_paradas_no_trabajo_al_cerrar_turno.sql` | semana del 14/08 |
| `machine_segments_source_finish_early.sql` | semana del 14/08 |
| `horas_maquinas_4014_2268_desde_7am.sql` | semana del 14/08 |

---

## 📋 Orden obligatorio en Compras directas

Los cuatro se pisan **las mismas funciones**. Si se recorre uno de los primeros, hay que volver a
correr los siguientes:

```
1º  compras_directas.sql
2º  compras_directas_editar.sql
3º  compras_directas_sin_cuenta.sql     ← quita la cuenta por pagar
```

## 📋 Mangueras

- `mangueras_cobrar_todos_encargados.sql` — ✅ **verificado el 30/12/2026** (`31` cuentas por cobrar de mangueras).
- `mangueras_orden_gerente_general.sql` — ✅ **verificado el 30/12/2026** (`hose_services.orden_gg` existe).

```sql
-- Comprobación rápida:
select count(*) from public.cuentas
where tipo = 'por_cobrar' and concepto ilike '%manguera%';
```

---

## Cómo mantener este archivo

1. Cuando corras un `.sql`, **muévelo aquí a "Corridos"** con la fecha.
2. Cuando escribas uno nuevo que haya que correr, **anótalo aquí**, no en otro documento.
3. Si dudas de si algo se corrió, **pregúntaselo a la base** con la consulta de la fila. La
   memoria de nadie cuenta como verificación.

> **Nota sobre los crons:** si algún día se restaura un respaldo, los trabajos de `pg_cron` pueden
> desprogramarse. Al 30/12/2026 los 4 crons de jornadas están activos (`active = true`); el cron
> `sos_auto_backup_15m` está `active = false` (respaldo gestionado fuera de ese cron).
