import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, ScrollView, FlatList, SectionList, Modal, Pressable, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Screen, Card, SectionTitle, EmptyState, Loading } from '../components/ui';
import { ConfigBanner } from '../components/ConfigBanner';
import UsuariosActividad from '../components/UsuariosActividad';
import { DateField } from '../components/DateField';
import { supabase } from '../lib/supabase';
import { pdfDocument, exportPdf } from '../lib/pdf';
import { norm, cmpText } from '../lib/text';
import { fieldLabel, changesSummary, formatAuditTextValue, formatAuditRowLabel, parseStructuredAuditLabel, diffStructuredAuditValues } from '../lib/auditLabels';
// Los MÓDULOS son las SECCIONES DE LA APP (Control, Inspecciones, Nómina…), no las
// tablas de la base. La regla vive en su librería para poder probarla; ver el archivo.
import { MODULOS_AUDITORIA, etiquetaModulo, etiquetaPastilla, filaEnModulos } from '../lib/auditModulos';
import {
  cambiosEstadoMaquina, esCambioDeEstadoMaquina, conteoPorEstado, acompanantes,
  TABLAS_CON_ESTADO, CambioEstadoMaquina,
} from '../lib/auditMachineState';
// Un serial, código o placa que la máquina YA NO tiene (24-oct-2026): ver el archivo.
import { filtroNombresAnteriores, mezclarPorFecha } from '../lib/auditNombresAnteriores';
import { machineLabel } from '../lib/machineLabel';
import { obtenerVersionEnVivo } from '../lib/version';
import { useAuth } from '../context/AuthContext';
import { AuditLog } from '../types/database';
import { useTheme } from '../theme/ThemeContext';
import { spacing, radius } from '../theme';

const CARACAS_TZ = 'America/Caracas';
function caracasToday(): string {
  const p: any = new Intl.DateTimeFormat('en-CA', { timeZone: CARACAS_TZ, year: 'numeric', month: '2-digit', day: '2-digit' })
    .formatToParts(new Date()).reduce((a: any, x: any) => { a[x.type] = x.value; return a; }, {});
  return `${p.year}-${p.month}-${p.day}`;
}
// ⚠️ `Intl.DateTimeFormat.format()` LANZA "Invalid time value" con una fecha que no
// se puede leer. La bitácora tiene años de filas escritas por versiones viejas del
// sistema: bastaba UNA con la hora mal para que la pantalla completa se cayera al
// pintar la lista (y con ella el PDF y el agrupado). Se devuelve el texto crudo
// antes que reventar — es feo, pero se sigue viendo todo lo demás.
function caracasDT(iso: string): string {
  try {
    return new Intl.DateTimeFormat('es-VE', { timeZone: CARACAS_TZ, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: true }).format(new Date(iso));
  } catch { return String(iso ?? '—'); }
}
// Fecha (YYYY-MM-DD) en huso Caracas de un timestamp, para agrupar "por día" sin que
// una acción de madrugada UTC caiga en el día equivocado. Mismo blindaje que arriba:
// si revienta acá, se cae el agrupado "por día" de toda la bitácora.
function caracasDateISO(iso: string): string {
  try {
    const p: any = new Intl.DateTimeFormat('en-CA', { timeZone: CARACAS_TZ, year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(new Date(iso)).reduce((a: any, x: any) => { a[x.type] = x.value; return a; }, {});
    return `${p.year}-${p.month}-${p.day}`;
  } catch { return String(iso ?? '').slice(0, 10) || '—'; }
}
// Lunes de la semana (Caracas) de una fecha ISO — para el filtro rápido "Esta semana".
function weekStartISO(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number);
  const dow = new Date(Date.UTC(y, m - 1, d)).getUTCDay(); // 0=domingo..6=sábado
  return addDaysISO(iso, dow === 0 ? -6 : -(dow - 1));
}
// Suma/resta N días a una fecha ISO (YYYY-MM-DD) sin problemas de zona horaria.
function addDaysISO(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  const nd = new Date(Date.UTC(y, m - 1, d + n));
  const p = (x: number) => `${x}`.padStart(2, '0');
  return `${nd.getUTCFullYear()}-${p(nd.getUTCMonth() + 1)}-${p(nd.getUTCDate())}`;
}
const dmy = (iso: string) => iso.split('-').reverse().join('/');
// Valor legible para la sección "Cambios" (null/objeto/booleano/fecha → texto).
function fmtVal(x: any): string {
  if (x === null || x === undefined || x === '') return '∅';
  if (typeof x === 'boolean') return x ? 'sí' : 'no';
  if (typeof x === 'string') {
    // Fecha+hora completa (ej. created_at, resolved_at) → hora Caracas legible,
    // no el ISO crudo con "T" y offset que nadie entiende de un vistazo.
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(x)) { try { return caracasDT(x); } catch { return x; } }
    // Fecha simple sin hora (ej. round_date, dispatch_date) → DD/MM/AAAA, SIN pasar
    // por Date/zona horaria (evita que un "09" se corra a "08" por el huso horario).
    if (/^\d{4}-\d{2}-\d{2}$/.test(x)) return dmy(x);
    return formatAuditRowLabel(x);
  }
  if (typeof x === 'object') { try { return JSON.stringify(x); } catch { return String(x); } }
  return String(x);
}
// Tope de filas que traemos de la BD. Paginamos por lotes de 150 para no bajar
// miles de registros (ni `changes` JSONB pesado) en cada consulta.
const AUDIT_LIST_COLS = 'id, at, user_id, user_name, action, table_name, row_id, row_label, detail, device';
const PAGE_SIZE = 150;
const LIMIT_BASE = 2000;
const LIMIT_SEARCH = 5000;
const LIMIT_FULL_HISTORY = 8000;
// "🚜 Estados de máquina" sobre TODO el historial (sin texto de búsqueda). El tope
// es MÁS BAJO que el de una búsqueda porque acá no hay rango de fechas que acote:
// la consulta ya va limitada a `machinery`/`vehicles` (índice), así que a la base
// no le cuesta — lo que hay que cuidar es el teléfono que tiene que pintar la lista.
const LIMIT_ESTADOS_HISTORY = 3000;
// Con 1 letra suelta, casi cualquier tabla/máquina/persona "coincide" — degenera en
// una consulta prácticamente sin filtro (y con "todo el historial" activo, sin
// límite de fecha). Se pide un mínimo antes de resolver nada contra la BD.
const MIN_SEARCH_LEN = 3;
// Tope duro combinado de ids resueltos (máquina+persona+empleado) para el IN() de
// la consulta — cada tabla ya trae hasta 200, pero sumadas podrían pasar de 600
// ids en la URL (riesgo real de "URI demasiado larga"). Con esto de sobra alcanza:
// si una búsqueda de verdad resuelve a cientos de coincidencias, no es una
// búsqueda específica y el respaldo de nivel 2 (texto) igual la cubre.
const MAX_MATCH_IDS = 150;

// Nombre legible de cada tabla y su ícono.
const TABLE_LABEL: Record<string, string> = {
  machinery: 'Máquina', dispatches: 'Surtido de combustible', fuel_intakes: 'Ingreso de combustible',
  transfers: 'Traslado de combustible', maintenance_requests: 'Avería / mantenimiento', machinery_repairs: 'Reparación',
  machine_rounds: 'Jornada', inventory_items: 'Producto de inventario', inventory_movements: 'Movimiento de inventario',
  inventory_transfers: 'Nota de traslado', companies: 'Empresa', profiles: 'Usuario', employees: 'Empleado', payroll_companies: 'Empresa filtro nómina',
  aliados: 'Aliado', company_payments: 'Pago de empresa', truck_yard_logs: 'Entrada/salida de camión', app_roles: 'Rol',
  control_closures: 'Cierre de control', tanks: 'Tanque', authorizations: 'Autorización', price_tariffs: 'Tarifa (tabulador)',
  company_price_tariffs: 'Tarifa por empresa', supervisor_visits: 'Inspección', food_distributions: 'Distribución de comida',
  food_company_meals: 'Comida por empresa', food_extra_items: 'Plato «Otros»',
  comida_precios: 'Precio de comida', comida_cuentas_config: 'Cuenta de comida',
  comida_facturas: 'Factura de comida', comida_factura_renglones: 'Renglón de factura de comida', comida_pagos: 'Pago de comida',
  attendance: 'Asistencia', uniform_deliveries: 'Uniforme',
  operator_assignments: 'Jornada de operador', module_permissions: 'Permiso', purchase_orders: 'Compra',
  purchase_requests: 'Requisición', staff_pay_payments: 'Pago a personal',
  staff_pay_periods: 'Período de nómina', staff_pay_folders: 'Carpeta de nómina', staff_pay_items: 'Renglón de nómina', staff_pay_abonos: 'Abono de nómina',
  vehicles: 'Vehículo', fletes: 'Flete',
  machine_operators: 'Operador asignado a máquina', machine_inspectors: 'Inspector asignado a máquina',
  service_intervention_types: 'Tipo de intervención (taller)',
  machinery_service_orders: 'Servicio de maquinaria', machinery_service_parts: 'Repuesto de un servicio',
  inventory_requirements: 'Requerimiento / Solicitud de compra',
  solicitudes_compra: 'Solicitud rápida de compra',
  cuentas: 'Cuenta por pagar / cobrar',
  cuenta_abonos: 'Abono / Comprobante de pago',
  cuenta_notas_espera: 'Nota de espera (Por Pagar)',
  direct_purchases: 'Compra de contado / urgente',
  suppliers: 'Proveedor',
  servicios: 'Servicio / Orden de servicio',
  aires_acondicionados: 'Equipo de aire acondicionado',
  aires_mantenimientos: 'Mantenimiento de aire acondicionado',
  hose_orders: 'Pedido de manguera',
  contactos: 'Contacto',
  caja_movimientos: 'Movimiento de caja',
  bank_accounts: 'Cuenta bancaria',
  camion_viajes: 'Viaje de camión',
  camion_cubicaje: 'Cubicaje de camión',
  viaje_frentes: 'Frente de trabajo (viajes)',
  viaje_materiales: 'Material de viaje',
  lecturas_horometro_trabajo: 'Lectura de horómetro',
  traslados_maquinaria: 'Traslado de maquinaria',
  actas_recepcion: 'Acta de recepción de equipo',
  cop_movimientos: 'Centro de Operaciones · Movimiento',
  cop_reportes_generales: 'Centro de Operaciones · Reporte general',
  cop_equipos_trituracion: 'Centro de Operaciones · Equipo de trituración',
  cop_produccion: 'Centro de Operaciones · Producción de trituración',
  inspection_records: 'Inspección general',
  whatsapp_directory: 'Directorio de WhatsApp',
  bcv_rates: 'Tasa BCV',
  comida_contactos: 'Contacto de comida',
  comida_empresas_ocultas: 'Empresas ocultas (comida)',
  comida_encargados: 'Encargado de comida',
  camion_responsables: 'Responsable de camión',
  camion_taras: 'Tara de camión',
  contacto_maquinas: 'Máquinas por contacto',
  cop_sitio_accesos: 'Acceso de sitio (CDT)',
  cop_unidades: 'Unidad (CDT)',
  dias_libres_cargo: 'Días libres por cargo',
  edificios: 'Edificio',
  employee_commitment_acts: 'Acta de compromiso (empleado)',
  feature_toggles: 'Interruptor de función',
  ficha_tecnica_documentos: 'Documento de ficha técnica',
  guard_inspector_meta: 'Meta de inspector de guardia',
  guard_shifts: 'Turno de guardia',
  horometro_ajustes: 'Ajuste de horómetro',
  horometro_cambios: 'Cambio de horómetro',
  horometro_fotos: 'Foto de horómetro',
  horometro_precios: 'Precio de horómetro',
  informes_archivos: 'Archivo de informe',
  inventory_stock_requests: 'Solicitud de stock',
  lm_washes: 'Lavado / mantenimiento',
  machinery_precio_historial: 'Historial de precio de máquina',
  machinery_service_edits: 'Edición de servicio de máquina',
  maquinaria_frente_asignaciones: 'Asignación de máquina a frente',
  maquinaria_frentes: 'Frente de maquinaria',
  sales: 'Venta',
  sales_services: 'Servicio de venta',
  service_categories: 'Categoría de servicio',
  service_kinds: 'Tipo de servicio',
  staff_payments: 'Pago de personal',
  stock_movements: 'Movimiento de stock',
  tique_config: 'Configuración de ticket',
  tique_emisiones: 'Emisión de ticket',
  ubicaciones_obra: 'Ubicación de obra',
  viaje_frente_asignaciones: 'Asignación de frente (viajes)',
  viaje_tarifas_peso: 'Tarifa por peso (viajes)',
  viajes_estado_permisos: 'Permisos de estado (viajes)',
};
const tableLabel = (t: string) => TABLE_LABEL[t] ?? t;

// Los MÓDULOS (el filtro "por módulo" y el "agrupar por módulo") viven en
// `src/lib/auditModulos.ts`. Son las SECCIONES DE LA APP —Catálogo, Control,
// Inspecciones, Servicio, Nómina…—, no cajones por tabla de base de datos.
//
// Antes estaban acá, cortados por tabla, y "Maquinaria y flota" se tragaba el
// Catálogo, el Control, el Servicio, el Mantenimiento y la flota en un solo
// grupo (pedido del cliente, 07-sep-2026). Se movieron a la librería para poder
// probar el reparto por comportamiento: `scripts/test-auditoria-modulos.mjs`.

// Tablas relacionadas con DINERO (pagos, tarifas, compras): cruzan varios módulos, por
// eso van aparte y alimentan solo el filtro rápido "💰 Solo cambios de dinero".
const MONEY_TABLES = new Set([
  'company_payments', 'staff_pay_payments', 'staff_pay_periods', 'staff_pay_items', 'staff_pay_abonos',
  'price_tariffs', 'company_price_tariffs', 'purchase_orders', 'purchase_requests',
  'inventory_requirements', 'solicitudes_compra', 'cuentas', 'cuenta_abonos', 'direct_purchases',
  'servicios', 'caja_movimientos', 'fletes', 'comida_facturas', 'comida_pagos',
]);

const ACTION_META: Record<string, { icon: string; label: string; color: string }> = {
  INSERT: { icon: '➕', label: 'creó', color: '#15803D' },
  UPDATE: { icon: '✏️', label: 'modificó', color: '#2563EB' },
  DELETE: { icon: '🗑️', label: 'eliminó', color: '#DC2626' },
  // Eventos de la app (no escriben en tabla): login, escaneo, jornada, parada.
  LOGIN: { icon: '🔑', label: 'inició sesión', color: '#0F766E' },
  LOGOUT: { icon: '🚪', label: 'cerró sesión', color: '#6B7280' },
  SCAN: { icon: '📷', label: 'escaneó', color: '#7C3AED' },
  CHECK: { icon: '✅', label: 'se asignó', color: '#0369A1' },
  JORNADA_INICIO: { icon: '🟢', label: 'inició jornada', color: '#15803D' },
  JORNADA_FIN: { icon: '🏁', label: 'finalizó jornada', color: '#2563EB' },
  PARADA: { icon: '🟡', label: 'marcó PARADA', color: '#D9A200' },
  // ⭐ La corrección EXCEPCIONAL de un viaje: la que toca un día que ya cerró.
  //    Sin esta entrada igual se vería (la línea de abajo cae a un genérico con
  //    la acción en minúsculas), pero el pedido del cliente fue poder
  //    IDENTIFICARLAS FÁCILMENTE — y con nombre y color propios se encuentran de
  //    un vistazo entre miles de filas, además de poderse buscar por su texto.
  //    Ojo: acá NO llegan las correcciones normales del día. Esas las registra
  //    el trigger `trg_audit` de `camion_viajes` como un UPDATE cualquiera, y se
  //    dejó así a propósito para no llenar la bitácora de ruido.
  EDIT_VIAJE_FUERA_JORNADA: { icon: '🚚', label: 'corrigió un viaje de OTRO DÍA', color: '#B45309' },
};
// Eventos de la app: el "objeto" de la acción es el detalle (código de máquina),
// no el nombre de la tabla; y no llevan preposición ("creó Máquina" vs "escaneó CARGADOR 01").
const EVENT_ACTIONS = new Set(['LOGIN', 'LOGOUT', 'SCAN', 'CHECK', 'JORNADA_INICIO', 'JORNADA_FIN', 'PARADA']);
// Las tres acciones que escribe un TRIGGER sobre una tabla (las únicas que traen
// `changes`, o sea las únicas donde puede haber un cambio de estado). Todo lo demás
// son eventos de la app. Ver el comentario de `acotar` más abajo.
const ACCIONES_DE_TABLA = ['INSERT', 'UPDATE', 'DELETE'];
// "Cajón" de tipo de acción para el filtro (agrupa los 7 eventos de app en uno solo:
// a un dueño de negocio no le sirve elegir entre LOGIN/SCAN/PARADA por separado aquí).
const actionBucket = (r: AuditLog): string => (EVENT_ACTIONS.has(r.action) ? 'EVENTOS' : r.action);
const ACTION_BUCKETS: { key: string; label: string }[] = [
  { key: 'INSERT', label: '➕ Creó' },
  { key: 'UPDATE', label: '✏️ Modificó' },
  { key: 'DELETE', label: '🗑️ Eliminó' },
  { key: 'EVENTOS', label: '📋 Eventos de app' },
  // ⭐ SIN ESTA PASTILLA, LA CORRECCIÓN EXCEPCIONAL SE ESCONDÍA.
  //
  //    `actionBucket` devuelve la acción cruda para todo lo que no es evento de
  //    app, así que estas filas caen en un cajón propio. Si el cajón no está
  //    listado pasan dos cosas malas a la vez: no hay forma de pedirlas, y —peor—
  //    al marcar «✏️ Modificó» para buscar ediciones de viajes DESAPARECEN, y
  //    quien busca ve solo el UPDATE genérico del trigger, que parece rutina.
  //
  //    El cliente pidió esto justamente para «poder identificar fácilmente esos
  //    cambios»: un filtro de un toque es la mitad de esa promesa (la otra mitad
  //    es que la fila diga qué camión, con su placa).
  { key: 'EDIT_VIAJE_FUERA_JORNADA', label: '🚚 Viajes de otro día' },
];

// Favorito de auditoría: una combinación COMPLETA de filtros guardada con nombre, para
// re-aplicarla luego con un toque (patrón "Favoritos" tipo Odoo). Se persiste LOCAL
// (AsyncStorage, ya usado en el resto de la app — ThemeContext, offlineQueue —, y
// funciona igual en web y nativo): es personal del dispositivo, no hace falta Supabase.
type AuditFavorite = {
  id: string; name: string;
  from: string; to: string; fullHistory: boolean; q: string;
  userFilter: string; tableFilter: string;
  moduleFilter: string[]; actionFilter: string[]; moneyOnly: boolean;
  groupBy: string;
  /** Opcional: los favoritos guardados ANTES del 20-ago-2026 no lo traen. */
  estadoMaqOnly?: boolean;
};
const FAVORITES_KEY = 'audit_favorites_v1';

// Nombre legible del registro afectado (según su tabla) a partir del row_id, para
// mostrar en el detalle "a qué apunta" la acción (ej. cuál usuario, cuál máquina).
// Mismas columnas que resuelve el trigger audit_row() en la BD (audit_detalle.sql):
// si un día se agrega una columna ahí, agregarla también aquí para no desalinear
// el "en vivo" (filas viejas sin row_label) del que ya quedó guardado en la bitácora.
const NAME_COLS = ['full_name', 'name', 'code', 'title', 'descripcion', 'sku', 'plate', 'company_name'];
/** Lo que se pudo averiguar del registro afectado: su nombre y la FILA COMPLETA
 *  (para la ficha de "toda la información" cuando es una máquina). UNA sola fila,
 *  y solo al abrir el detalle — nunca por cada renglón de la lista. */
type TargetInfo = { nombre: string | null; row: any | null; empresa: string | null };
async function resolveTarget(table: string, rowId: string | null): Promise<TargetInfo> {
  const vacio: TargetInfo = { nombre: null, row: null, empresa: null };
  if (!rowId) return vacio;
  try {
    const { data } = await supabase.from(table).select('*').eq('id', rowId).maybeSingle();
    if (!data) return vacio;
    const d: any = data;
    let nombre: string | null = null;
    if (table === 'machinery') {
      nombre = machineLabel(d) || [d.code, d.plate ? `[${d.plate}]` : '[SIN PLACA]'].filter(Boolean).join(' ');
    } else if (table === 'vehicles') {
      const baseVeh = [d.code, [d.brand, d.model].filter(Boolean).join(' ')].filter(Boolean).join(' · ') || 'Vehículo';
      nombre = `${baseVeh} [${d.plate || 'SIN PLACA'}]`;
    } else if (table === 'inventory_requirements') {
      nombre = [d.code, d.title].filter(Boolean).join(' · ') || null;
    } else if (table === 'cuentas') {
      nombre = [d.documento, d.concepto, d.contraparte].filter(Boolean).join(' · ') || null;
    } else if (table === 'cuenta_abonos') {
      nombre = [`Abono ${d.moneda || 'USD'} ${d.monto ?? ''}`.trim(), d.referencia ? `Ref ${d.referencia}` : null, d.metodo].filter(Boolean).join(' · ') || null;
    } else if (d.first_name || d.last_name) {
      nombre = [d.first_name, d.last_name].filter(Boolean).join(' ');
    } else {
      for (const c of NAME_COLS) { if (d[c]) { nombre = String(d[c]); break; } }
    }
    // Empresa de la máquina / requerimiento / cuenta: una fila más, solo al abrir el detalle.
    let empresa: string | null = null;
    if (d.company_id) {
      try {
        const { data: c } = await supabase.from('companies').select('name').eq('id', d.company_id).maybeSingle();
        empresa = (c as any)?.name ?? null;
      } catch { empresa = null; }
    }
    return { nombre, row: d, empresa };
  } catch { return vacio; }
}

/**
 * Fila de la bitácora, MEMOIZADA. Al virtualizar con FlatList (la bitácora puede
 * traer hasta 2000–5000 filas) solo se montan las visibles; además React.memo evita
 * re-render de las filas que no cambian. `colors` y `onPress` son estables entre
 * renders (tema / setState), así el memo es efectivo. */
const AuditRowCard = React.memo(function AuditRowCard({ r, colors, onPress }: { r: AuditLog; colors: any; onPress: (r: AuditLog) => void }) {
  const a = ACTION_META[r.action] ?? { icon: '•', label: String(r.action ?? '·').toLowerCase(), color: colors.muted };
  const resumen = changesSummary(r.action, r.changes, fmtVal);
  // Cambio de ESTADO de la máquina (retirada / en espera / eliminada / QR): sale con
  // su propio color y en criollo, en vez de quedar escondido dentro de "(6 cambios)".
  const estados = cambiosEstadoMaquina(r);
  return (
    <TouchableOpacity activeOpacity={0.7} onPress={() => onPress(r)}>
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <Text style={{ fontSize: 22 }}>{a.icon}</Text>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.text, fontSize: 14 }}>
              <Text style={{ fontWeight: '800' }}>{r.user_name || 'Sin usuario (registro antiguo)'}</Text>
              <Text style={{ color: a.color, fontWeight: '700' }}> {a.label}</Text>
              {EVENT_ACTIONS.has(r.action)
                ? (r.detail ? <Text style={{ fontWeight: '700' }}> {r.detail}</Text> : null)
                : <Text style={{ fontWeight: '700' }}> {tableLabel(r.table_name)}</Text>}
              {/* Para creó/modificó/eliminó, mostrar CUÁL registro (código de máquina, etc.). */}
              {!EVENT_ACTIONS.has(r.action) && (r.row_label || r.detail) ? <Text style={{ color: colors.muted, fontWeight: '700' }}> · {formatAuditRowLabel(r.row_label || r.detail)}</Text> : null}
              {r.action === 'UPDATE' && r.changes ? <Text style={{ color: colors.muted, fontSize: 12 }}> ({Object.keys(r.changes).length} cambio{Object.keys(r.changes).length === 1 ? '' : 's'})</Text> : null}
            </Text>
            {/* Estado de la máquina, en grande: es lo que se viene a buscar acá. */}
            {estados.length ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 3 }}>
                {estados.map((c) => (
                  <View key={c.key} style={{ backgroundColor: c.hex, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 }}>
                    <Text style={{ color: '#fff', fontWeight: '800', fontSize: 10.5 }}>{c.icon} {c.label}</Text>
                  </View>
                ))}
              </View>
            ) : null}
            {/* Qué cambió, sin tener que abrir la fila (ej. "En espera: no → sí"). */}
            {resumen ? <Text style={{ color: colors.text, fontSize: 12 }} numberOfLines={1}>{resumen}</Text> : null}
            <Text style={{ color: colors.muted, fontSize: 11 }}>{caracasDT(r.at)}{r.device ? ` · ${r.device}` : ''}</Text>
          </View>
          <Text style={{ color: colors.muted, fontSize: 18 }}>›</Text>
        </View>
      </Card>
    </TouchableOpacity>
  );
});

/**
 * AUDITORÍA / BITÁCORA (solo para quien tenga can_audit): muestra quién creó, modificó
 * o eliminó qué y cuándo. Se filtra por RANGO de fechas (Desde–Hasta, con atajos),
 * por usuario, por tipo y por BÚSQUEDA LIBRE. La búsqueda corre EN EL SERVIDOR sobre
 * todo el rango (máquina/persona/empleado resuelto a id, tabla, acción y — si hace
 * falta — nombre de quien hizo la acción o etiqueta de la fila), así se encuentra
 * una máquina de otra fecha sin tener que pararse en ese día. Los datos los escribe un
 * trigger en la BD; aquí solo se leen (RLS deja leer solo a can_audit).
 */
export default function AuditScreen() {
  const { colors, scheme } = useTheme();
  const { canAudit } = useAuth();
  const versionEnVivo = useMemo(() => obtenerVersionEnVivo(), []);
  const [rows, setRows] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [from, setFrom] = useState(caracasToday()); // inicio del rango
  const [to, setTo] = useState(caracasToday());     // fin del rango
  const [userFilter, setUserFilter] = useState('__all__');
  const [tableFilter, setTableFilter] = useState('__all__');
  // 👥 09-nov-2026: «Bitácora» (lo de siempre) o «Usuarios» (quién se conecta, cuánto y qué hace).
  const [vista, setVista] = useState<'bitacora' | 'usuarios'>('bitacora');
  const [q, setQ] = useState('');
  // Buscar en TODO el historial (ignora el rango Desde–Hasta): para encontrar TODO lo
  // que le pasó a una máquina/inspector/usuario en particular, sin tener que adivinar
  // en qué fecha ocurrió. Solo tiene efecto si hay texto de búsqueda (si no, buscaría
  // sin filtro alguno sobre toda la bitácora, que sí puede ser enorme).
  const [fullHistory, setFullHistory] = useState(false);
  const [truncated, setTruncated] = useState(false); // se alcanzó el tope de filas
  const [loadError, setLoadError] = useState<string | null>(null); // la consulta falló (≠ "no hay nada")
  const [detail, setDetail] = useState<AuditLog | null>(null);   // fila abierta en detalle
  const [detailChanges, setDetailChanges] = useState<Record<string, any> | null>(null);
  const [detailChangesLoading, setDetailChangesLoading] = useState(false);
  const [detailEmpNames, setDetailEmpNames] = useState<Map<string, string>>(new Map());
  const [detailSession, setDetailSession] = useState<{
    dispositivo: string | null;
    navegador: string | null;
    pantalla: string | null;
    inicio: string | null;
    ultimo_latido: string | null;
  } | null>(null);
  const [target, setTarget] = useState<TargetInfo>({ nombre: null, row: null, empresa: null });
  const [targetLoading, setTargetLoading] = useState(false);
  const targetName = target.nombre;
  const [pdfBusy, setPdfBusy] = useState(false); // generando el PDF (puede tardar con miles de filas)
  const [rtNonce, setRtNonce] = useState(0); // se incrementa al pulsar «Actualizar» o recargar
  const [pageLimit, setPageLimit] = useState(PAGE_SIZE);
  const [userSearch, setUserSearch] = useState('');
  const [tableSearch, setTableSearch] = useState('');
  const [showAllUsers, setShowAllUsers] = useState(false);
  const [showAllTables, setShowAllTables] = useState(false);

  // Mapa id → nombre del usuario. RESUELVE quién hizo cada acción cuando el trigger
  // guardó el `user_id` pero no el nombre (`user_name` vacío → antes salía "Alguien",
  // p. ej. "ALGUIEN MODIFICÓ MÁQUINA"). Se llena una vez desde `profiles`; arregla
  // también los registros VIEJOS sin tocar la base de datos.
  const [nameById, setNameById] = useState<Map<string, string>>(new Map());
  const idByName = useMemo(() => {
    const inv = new Map<string, string>();
    nameById.forEach((name, id) => { if (!inv.has(name)) inv.set(name, id); });
    return inv;
  }, [nameById]);
  useEffect(() => {
    let alive = true;
    (async () => {
      const { data } = await supabase.from('profiles').select('id, full_name, username');
      if (!alive || !data) return;
      const m = new Map<string, string>();
      data.forEach((p: any) => { const n = String(p.full_name || p.username || '').trim(); if (n) m.set(p.id, n); });
      setNameById(m);
    })();
    return () => { alive = false; };
  }, []);

  // Filtro AMPLIADO (menú ▾ tipo Odoo: Filtrar / Agrupar por / Favoritos). Todo esto se
  // combina en AND con la búsqueda libre y el rango de fechas de arriba, que NO se tocan.
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuTab, setMenuTab] = useState<'filtrar' | 'agrupar' | 'favoritos'>('filtrar');
  const [moduleFilter, setModuleFilter] = useState<Set<string>>(new Set()); // vacío = todos los módulos
  const [actionFilter, setActionFilter] = useState<Set<string>>(new Set()); // vacío = todos los tipos
  const [moneyOnly, setMoneyOnly] = useState(false); // filtro rápido "solo cambios de dinero"
  // Filtro rápido "🚜 Estados de máquina": deja SOLO las acciones que retiraron,
  // reactivaron, pusieron en espera, eliminaron o bloquearon una máquina. Además de
  // filtrar en pantalla, ACOTA LA CONSULTA a `machinery`/`vehicles` (columna
  // indexada): así traer un mes entero de estados cuesta menos que un día completo
  // de bitácora, en vez de más.
  const [estadoMaqOnly, setEstadoMaqOnly] = useState(false);
  const [groupBy, setGroupBy] = useState<'none' | 'modulo' | 'usuario' | 'dia'>('none');
  const [collapsedGroups, setCollapsedGroups] = useState<Set<string>>(new Set());
  const [favorites, setFavorites] = useState<AuditFavorite[]>([]);
  const [favName, setFavName] = useState('');

  // Favoritos guardados en este dispositivo (se cargan una sola vez al entrar).
  useEffect(() => {
    AsyncStorage.getItem(FAVORITES_KEY).then((raw) => {
      if (!raw) return;
      try { setFavorites(JSON.parse(raw)); } catch {}
    });
  }, []);
  const persistFavorites = (list: AuditFavorite[]) => {
    setFavorites(list);
    AsyncStorage.setItem(FAVORITES_KEY, JSON.stringify(list)).catch(() => {});
  };
  // Guarda la combinación ACTUAL de filtros (texto + módulos + acciones + usuario +
  // rango + agrupación) con el nombre escrito en "favName".
  const saveFavorite = () => {
    const name = favName.trim();
    if (!name) return;
    const fav: AuditFavorite = {
      id: `${Date.now()}`, name, from, to, fullHistory, q,
      userFilter, tableFilter, moduleFilter: Array.from(moduleFilter),
      actionFilter: Array.from(actionFilter), moneyOnly, groupBy, estadoMaqOnly,
    };
    persistFavorites([fav, ...favorites]);
    setFavName('');
  };
  const applyFavorite = (fav: AuditFavorite) => {
    setFrom(fav.from); setTo(fav.to); setFullHistory(fav.fullHistory); setQ(fav.q);
    setUserFilter(fav.userFilter); setTableFilter(fav.tableFilter);
    setModuleFilter(new Set(fav.moduleFilter)); setActionFilter(new Set(fav.actionFilter));
    setMoneyOnly(fav.moneyOnly); setGroupBy((fav.groupBy as any) ?? 'none');
    setEstadoMaqOnly(!!fav.estadoMaqOnly);
    setMenuOpen(false);
  };
  const deleteFavorite = (id: string) => persistFavorites(favorites.filter((f) => f.id !== id));
  const toggleModule = (key: string) => setModuleFilter((prev) => { const n = new Set(prev); n.has(key) ? n.delete(key) : n.add(key); return n; });
  const toggleActionBucket = (key: string) => setActionFilter((prev) => { const n = new Set(prev); n.has(key) ? n.delete(key) : n.add(key); return n; });
  const toggleCollapsed = (key: string) => setCollapsedGroups((prev) => { const n = new Set(prev); n.has(key) ? n.delete(key) : n.add(key); return n; });

  // Al cambiar Desde por encima de Hasta (o viceversa), se emparejan para no invertir.
  const setFromSafe = (v: string) => { setFrom(v); if (v > to) setTo(v); };
  const setToSafe = (v: string) => { setTo(v); if (v < from) setFrom(v); };
  // Atajos de rango.
  const today = caracasToday();
  const setPreset = (kind: 'hoy' | '7' | '30' | 'mes' | 'semana') => {
    if (kind === 'hoy') { setFrom(today); setTo(today); }
    else if (kind === '7') { setFrom(addDaysISO(today, -6)); setTo(today); }
    else if (kind === '30') { setFrom(addDaysISO(today, -29)); setTo(today); }
    else if (kind === 'semana') { setFrom(weekStartISO(today)); setTo(today); }
    else { setFrom(`${today.slice(0, 7)}-01`); setTo(today); }
  };
  // Mueve la ventana completa (Desde y Hasta) un día (◀ / ▶), conservando su tamaño.
  const shiftWindow = (d: number) => {
    const nf = addDaysISO(from, d);
    const nt = addDaysISO(to, d);
    if (nt > today) return; // no adelantar más allá de hoy
    setFrom(nf); setTo(nt);
  };

  useEffect(() => {
    if (!detail) {
      setTarget({ nombre: null, row: null, empresa: null });
      setDetailChanges(null);
      setDetailChangesLoading(false);
      setDetailEmpNames(new Map());
      setDetailSession(null);
      return;
    }
    let alive = true;
    setTargetLoading(true);
    resolveTarget(detail.table_name, detail.row_id).then((info) => {
      if (!alive) return; // se cambió de fila antes de que llegara esta respuesta
      setTarget(info); setTargetLoading(false);
    });
    if (detail.changes !== undefined) {
      setDetailChanges(detail.changes ?? null);
      setDetailChangesLoading(false);
    } else if (ACCIONES_DE_TABLA.includes(detail.action)) {
      setDetailChanges(null);
      setDetailChangesLoading(true);
      supabase.from('audit_log').select('changes').eq('id', detail.id).maybeSingle()
        .then(({ data }) => {
          if (!alive) return;
          setDetailChanges(((data as any)?.changes as Record<string, any> | null) ?? null);
          setDetailChangesLoading(false);
        });
    } else {
      setDetailChanges(null);
      setDetailChangesLoading(false);
    }
    if (!detail.device && detail.user_id && detail.at) {
      supabase
        .from('sesiones_usuario')
        .select('dispositivo, navegador, pantalla, inicio, ultimo_latido')
        .eq('user_id', detail.user_id)
        .lte('inicio', detail.at)
        .order('inicio', { ascending: false })
        .limit(1)
        .maybeSingle()
        .then(({ data }) => {
          if (!alive) return;
          setDetailSession((data as any) ?? null);
        });
    } else {
      setDetailSession(null);
    }
    return () => { alive = false; };
  }, [detail]);

  // Resolver nombres reales de empleados (UUID → "NOMBRE APELLIDO (Cédula)")
  // solo al abrir un detalle estructurado tipo __nomina_habilidades__:{...}.
  useEffect(() => {
    if (!detail) return;
    const uuidRe = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
    const keys = new Set<string>();
    const addParsed = (raw: unknown) => {
      if (typeof raw !== 'string') return;
      const p = parseStructuredAuditLabel(raw);
      if (!p) return;
      p.items.forEach((it) => { if (uuidRe.test(it.key)) keys.add(it.key.toLowerCase()); });
    };
    addParsed(detail.row_label || detail.detail);
    if (detailChanges && typeof detailChanges === 'object') {
      Object.values(detailChanges).forEach((v) => {
        if (v && typeof v === 'object') {
          addParsed((v as any).de);
          addParsed((v as any).a);
        } else {
          addParsed(v);
        }
      });
    }
    if (keys.size === 0) {
      setDetailEmpNames(new Map());
      return;
    }
    let alive = true;
    const ids = Array.from(keys).slice(0, 150);
    supabase.from('employees').select('id, first_name, last_name, cedula').in('id', ids)
      .then(({ data }) => {
        if (!alive || !data) return;
        const m = new Map<string, string>();
        data.forEach((e: any) => {
          const nom = [e.first_name, e.last_name].filter(Boolean).join(' ').trim();
          const label = nom ? `${nom}${e.cedula ? ` (${e.cedula})` : ''}` : (e.cedula || String(e.id).slice(0, 8));
          m.set(String(e.id).toLowerCase(), label);
        });
        setDetailEmpNames(m);
      });
    return () => { alive = false; };
  }, [detail, detailChanges]);

  // Al cambiar filtros de servidor, reiniciar la paginación a la primera página.
  useEffect(() => {
    setPageLimit(PAGE_SIZE);
  }, [from, to, q, fullHistory, estadoMaqOnly, userFilter, tableFilter]);

  // Carga con debounce cuando hay búsqueda (para no pegarle a la BD en cada tecla).
  useEffect(() => {
    let alive = true;
    const run = async () => {
      setLoading(true);
      const fromTs = `${from}T00:00:00-04:00`;
      const toTs = `${to}T23:59:59.999-04:00`;
      const nq = norm(q.trim());
      // Texto seguro para el .or() de PostgREST (coma y paréntesis son separadores).
      const safe = q.trim().replace(/[,()%]/g, ' ').trim();
      // Con 1-2 letras, "coincide" casi cualquier tabla/máquina/persona — degenera en
      // una consulta prácticamente sin filtro (y con "todo el historial" activo, sin
      // límite de fecha). Por debajo del mínimo, se trata como si no hubiera búsqueda.
      const hasQuery = nq.length >= MIN_SEARCH_LEN && !!safe;
      // Con búsqueda + "todo el historial" activado, se ignora el rango de fechas: sirve
      // para encontrar TODO lo que le pasó a una máquina/inspector/usuario puntual sin
      // tener que adivinar en qué fecha ocurrió. Sin texto de búsqueda no aplica (evita
      // traer la bitácora completa sin ningún filtro).
      // Con "🚜 Estados de máquina" también se permite ignorar el rango SIN escribir
      // nada: nadie se acuerda del día en que retiraron una máquina — esa es
      // justamente la pregunta. Y acá sí se puede: la consulta va acotada a
      // `machinery`/`vehicles` (índice `audit_log_table_name_idx`), que en toda la
      // historia son unos pocos miles de filas, no la bitácora completa.
      const searchAllTime = fullHistory && (hasQuery || estadoMaqOnly);

      // Con "🚜 Estados de máquina" el tope es SIEMPRE el suyo: escribir una palabra
      // no puede SUBIR de 3000 a 8000 filas justo en el modo que menos las necesita
      // (la consulta ya viene acotada a máquinas + acciones de tabla).
      const hardLimit = estadoMaqOnly
        ? (searchAllTime ? LIMIT_ESTADOS_HISTORY : LIMIT_BASE)
        : searchAllTime ? LIMIT_FULL_HISTORY : hasQuery ? LIMIT_SEARCH : LIMIT_BASE;
      const limit = estadoMaqOnly ? hardLimit : Math.min(pageLimit, hardLimit);
      // En modo normal NO traemos `changes` JSONB (ahorra ~60-80% de egress de Supabase).
      // Solo lo pedimos en la lista cuando `estadoMaqOnly` necesita leer `changes`.
      const selectCols = estadoMaqOnly ? '*' : AUDIT_LIST_COLS;
      // Tipos cuyo NOMBRE legible coincide con el texto (ej. "máquina" → machinery).
      const matchTables = hasQuery ? Object.entries(TABLE_LABEL).filter(([, label]) => norm(label).includes(nq)).map(([t]) => t) : [];
      // Acciones cuyo verbo coincide (ej. "modificó" → UPDATE).
      const matchActions = hasQuery ? Object.entries(ACTION_META).filter(([, m]) => norm(m.label).includes(nq)).map(([a]) => a) : [];
      // Resuelve el texto contra CARACTERÍSTICAS reales de máquinas y personas (placa,
      // serial, modelo, cédula, usuario…), no solo lo que quedó escrito literalmente en
      // el detalle del log. Así "buscar por placa" (o serial, cédula, encargado…)
      // encuentra la máquina/persona aunque ese dato nunca se haya guardado como texto
      // en la bitácora — se resuelve su id y se busca por id (row_id / user_id).
      let matchRowIds: string[] = [];
      let matchUserIds: string[] = [];
      // 🔎 NOMBRES ANTERIORES (24-oct-2026, pedido: «si busco APP26 me debería salir el
      // día que le cambiaron el nombre»). Los cambios donde el texto fue el código,
      // serial, placa… de ANTES o de DESPUÉS de una máquina. Se suman al resultado
      // AUNQUE caigan fuera del rango de fechas: es justo el día que se viene a buscar.
      // Acotado a máquinas/vehículos y a acciones de tabla (índice por table_name; los
      // eventos de jornada nunca traen cambios), así que no escanea la bitácora entera.
      let historicos: AuditLog[] = [];
      if (hasQuery) {
        const filtroHist = filtroNombresAnteriores(safe);
        const [
          { data: mach },
          { data: vehs },
          { data: profs },
          { data: emps },
          { data: reqs },
          { data: ctas },
          { data: abos },
          { data: sups },
          nombresAnteriores,
        ] = await Promise.all([
          supabase.from('machinery').select('id')
            .or(`code.ilike.%${safe}%,plate.ilike.%${safe}%,serial.ilike.%${safe}%,identifier.ilike.%${safe}%,encargado.ilike.%${safe}%,tipo.ilike.%${safe}%,clasificacion.ilike.%${safe}%,referencia.ilike.%${safe}%`)
            .limit(200),
          supabase.from('vehicles').select('id')
            .or(`code.ilike.%${safe}%,plate.ilike.%${safe}%,brand.ilike.%${safe}%,model.ilike.%${safe}%,driver.ilike.%${safe}%`)
            .limit(100),
          supabase.from('profiles').select('id')
            .or(`full_name.ilike.%${safe}%,username.ilike.%${safe}%,cedula.ilike.%${safe}%`)
            .limit(200),
          // Empleados (RRHH): el carnet (EmployeeCardScreen) solo deja rastro en
          // `detail` como texto libre — desde que el NIVEL 2 dejó de tocar esa
          // columna (ver más abajo), buscar por cédula/nombre de un empleado
          // necesita resolverse a id aquí igual que máquina/perfil.
          supabase.from('employees').select('id')
            .or(`first_name.ilike.%${safe}%,last_name.ilike.%${safe}%,cedula.ilike.%${safe}%`)
            .limit(200),
          supabase.from('inventory_requirements').select('id')
            .or(`code.ilike.%${safe}%,title.ilike.%${safe}%,solicitante_nombre.ilike.%${safe}%,area.ilike.%${safe}%,observaciones.ilike.%${safe}%`)
            .limit(100),
          supabase.from('cuentas').select('id, inventory_requirement_id')
            .or(`documento.ilike.%${safe}%,concepto.ilike.%${safe}%,contraparte.ilike.%${safe}%,nota.ilike.%${safe}%`)
            .limit(100),
          supabase.from('cuenta_abonos').select('id, cuenta_id')
            .or(`referencia.ilike.%${safe}%,nota.ilike.%${safe}%,metodo.ilike.%${safe}%`)
            .limit(100),
          supabase.from('suppliers').select('id')
            .or(`name.ilike.%${safe}%,rif.ilike.%${safe}%`)
            .limit(100),
          supabase.from('audit_log').select('*')
            .in('table_name', TABLAS_CON_ESTADO as unknown as string[])
            .in('action', ACCIONES_DE_TABLA)
            .or(filtroHist)
            .order('at', { ascending: false })
            .limit(MAX_MATCH_IDS),
        ]);
        // Si esta consulta falla, la búsqueda de siempre sigue igual: no tumba la pantalla.
        historicos = nombresAnteriores.error ? [] : ((nombresAnteriores.data as AuditLog[]) ?? []);
        const idsNombresAnteriores = [...new Set(historicos.map((r) => r.row_id).filter(Boolean) as string[])];
        const machIds = [...new Set([...(mach ?? []).map((m: any) => m.id as string), ...idsNombresAnteriores])];
        const vehIds = (vehs ?? []).map((v: any) => v.id as string);
        const profIds = (profs ?? []).map((p: any) => p.id as string);
        const empIds = (emps ?? []).map((e: any) => e.id as string);
        const reqIdsDirect = (reqs ?? []).map((r: any) => r.id as string);
        const ctaIdsDirect = (ctas ?? []).map((c: any) => c.id as string);
        const reqIdsFromCtas = (ctas ?? []).map((c: any) => c.inventory_requirement_id as string | null).filter(Boolean) as string[];
        const aboIdsDirect = (abos ?? []).map((a: any) => a.id as string);
        const ctaIdsFromAbos = (abos ?? []).map((a: any) => a.cuenta_id as string | null).filter(Boolean) as string[];
        const supIds = (sups ?? []).map((s: any) => s.id as string);

        // Si el usuario buscó un requerimiento (ej. REQ-0171), cruzar con sus cuentas y abonos vinculados
        let linkedCtaIds: string[] = [];
        let linkedAboIds: string[] = [];
        const allReqIds = [...new Set([...reqIdsDirect, ...reqIdsFromCtas])];
        if (allReqIds.length > 0 && allReqIds.length <= 50) {
          try {
            const { data: linkedCtas } = await supabase.from('cuentas').select('id').in('inventory_requirement_id', allReqIds).limit(100);
            linkedCtaIds = (linkedCtas ?? []).map((c: any) => c.id as string);
          } catch {}
        }
        const allCtaIds = [...new Set([...ctaIdsDirect, ...ctaIdsFromAbos, ...linkedCtaIds])];
        if (allCtaIds.length > 0 && allCtaIds.length <= 50) {
          try {
            const { data: linkedAbos } = await supabase.from('cuenta_abonos').select('id').in('cuenta_id', allCtaIds).limit(100);
            linkedAboIds = (linkedAbos ?? []).map((a: any) => a.id as string);
          } catch {}
        }

        // Tope combinado: una búsqueda que resuelve a cientos de máquinas/personas ya
        // no es específica — un IN() de 600 ids es una URL enorme (riesgo de "URI
        // demasiado larga"). El respaldo de nivel 2 (texto) igual cubre esos casos.
        matchRowIds = [...new Set([
          ...machIds,
          ...vehIds,
          ...allReqIds,
          ...allCtaIds,
          ...aboIdsDirect,
          ...linkedAboIds,
          ...supIds,
          ...profIds,
          ...empIds,
        ])].slice(0, MAX_MATCH_IDS);
        matchUserIds = profIds.slice(0, MAX_MATCH_IDS);                            // user_id: el perfil fue quien HIZO la acción
      }
      // ── Consulta en DOS NIVELES para no tumbar la base de datos ──────────────
      // `audit_log` ya pasó los 60 mil registros: un ILIKE de texto libre sobre
      // sus columnas (user_name/detail/row_label) obliga a Postgres a REVISAR
      // FILA POR FILA (no hay índice que sirva para "contiene" en una tabla así
      // de grande) — eso es lo que tardaba 8-20s y saturaba el servidor. Confirmado
      // 09-ago-2026 con EXPLAIN ANALYZE en la BD real.
      //
      // NIVEL 1 (rápido, con índice): busca por máquina/persona/empleado/tabla/
      // acción ya RESUELTA a id (matchRowIds/matchUserIds) o a valor exacto
      // (matchTables/matchActions) — cubre la enorme mayoría de búsquedas reales
      // ("por placa", "por cédula", "por módulo"...) sin tocar más filas que las
      // del resultado. NO busca dentro de `detail` (texto libre del evento).
      const structuredOrs: string[] = [];
      if (matchTables.length) structuredOrs.push(`table_name.in.(${matchTables.join(',')})`);
      if (matchActions.length) structuredOrs.push(`action.in.(${matchActions.join(',')})`);
      if (matchRowIds.length) structuredOrs.push(`row_id.in.(${matchRowIds.join(',')})`);
      if (matchUserIds.length) structuredOrs.push(`user_id.in.(${matchUserIds.join(',')})`);
      // "🚜 Estados de máquina" ACOTA la consulta a las tablas que tienen estado.
      // `table_name` está indexado (supabase/audit_perf_indexes.sql) y esto entra
      // en AND con todo lo demás: la consulta siempre queda MÁS chica, nunca más
      // grande. Por eso este filtro no puede tumbar la base aunque se pida un mes.
      //
      // ⚠️ EL `action.in` NO ES OPCIONAL — NO LO QUITES. `table_name = 'machinery'`
      //    NO significa "edición de una máquina": los EVENTOS de la app (SCAN,
      //    CHECK, JORNADA_INICIO/FIN, PARADA) también se guardan con esa tabla, vía
      //    `logAudit(..., 'machinery', ...)` desde ~25 sitios (SupervisorScreen,
      //    CheckMaquinaModal, InspectionsSummary, PatioScreen, offlineQueue…). Con
      //    ~173 máquinas × 2 turnos son del orden de MIL filas al día que NO son
      //    cambios de estado. Sin este filtro se comían el tope de la consulta y la
      //    pantalla llegaba a decir "ninguna máquina cambió de estado en todo el
      //    historial" con una retirada real fuera de la ventana — justo la pregunta
      //    que este filtro vino a contestar. Los eventos nunca traen `changes`, así
      //    que descartarlos no pierde ni un solo cambio de estado.
      const acotar = (query: any) => {
        let qMod = estadoMaqOnly
          ? query.in('table_name', TABLAS_CON_ESTADO as unknown as string[]).in('action', ACCIONES_DE_TABLA)
          : query;
        if (tableFilter !== '__all__') qMod = qMod.eq('table_name', tableFilter);
        if (userFilter !== '__all__') {
          const uid = idByName.get(userFilter);
          if (uid) qMod = qMod.eq('user_id', uid);
          else qMod = qMod.eq('user_name', userFilter);
        }
        return qMod;
      };
      const buildStructured = () => {
        let query = supabase.from('audit_log').select(selectCols);
        if (!searchAllTime) query = query.gte('at', fromTs).lte('at', toTs);
        query = query.or(structuredOrs.join(','));
        return acotar(query).order('at', { ascending: false }).limit(limit);
      };
      // NIVEL 2 (lento, escanea filas): busca por quien hizo la acción (nombre) o
      // por la etiqueta de la fila (row_label) — ej. una palabra suelta que no
      // resolvió a ninguna máquina/persona/empleado. SIEMPRE limitado al rango de
      // fecha visible (aunque esté activo "todo el historial") para no arriesgarse
      // a escanear la tabla completa sin límite. Se SUMA (no reemplaza) al nivel 1
      // cuando este trajo pocos resultados — si ya trajo muchos, no vale la pena
      // pagar el escaneo con lo que se está mostrando de sobra.
      const TEXT_FALLBACK_MERGE_THRESHOLD = 50;
      const buildTextFallback = (withRowLabel: boolean) => {
        let query = supabase.from('audit_log').select(selectCols).gte('at', fromTs).lte('at', toTs);
        const ors = [`user_name.ilike.%${safe}%`];
        if (withRowLabel) ors.push(`row_label.ilike.%${safe}%`);
        query = query.or(ors.join(','));
        return acotar(query).order('at', { ascending: false }).limit(limit);
      };
      let data: any[] | null = null;
      let error: any = null;
      if (hasQuery) {
        if (structuredOrs.length) {
          ({ data, error } = await buildStructured());
        }
        if (!error && (!data || data.length < TEXT_FALLBACK_MERGE_THRESHOLD)) {
          let fb = await buildTextFallback(true);
          if (fb.error && /row_label/.test(fb.error.message || '')) {
            fb = await buildTextFallback(false); // columna aún no creada
          }
          if (fb.error) {
            if (!data) error = fb.error; // nivel 1 tampoco trajo nada: sí importa el error
          } else {
            const seen = new Set((data ?? []).map((r: any) => r.id));
            const extra = (fb.data ?? []).filter((r: any) => !seen.has(r.id));
            data = [...(data ?? []), ...extra]
              .sort((a: any, b: any) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0))
              .slice(0, limit);
          }
        }
        // Los cambios de nombre se ven aunque estén fuera del rango (ver más arriba).
        if (!error && historicos.length) data = mezclarPorFecha((data ?? []) as AuditLog[], historicos, limit);
      } else {
        let base = supabase.from('audit_log').select(selectCols);
        if (!searchAllTime) base = base.gte('at', fromTs).lte('at', toTs);
        ({ data, error } = await acotar(base).order('at', { ascending: false }).limit(limit));
      }
      if (!alive) return;
      const list = (data as AuditLog[]) ?? [];
      setRows(list);
      setTruncated(list.length >= limit);
      // Un error de la consulta NO puede seguir viéndose como "Sin actividad": para
      // quien está buscando, "no hay nada" y "no respondió" son la misma pantalla en
      // blanco, y la conclusión equivocada ("nadie tocó esa máquina") es justo lo que
      // esta pantalla existe para evitar.
      setLoadError(error ? (error.message || 'La consulta no respondió.') : null);
      setLoading(false);
    };
    const t = setTimeout(run, q ? 350 : 0);
    return () => { alive = false; clearTimeout(t); };
  }, [from, to, q, fullHistory, rtNonce, estadoMaqOnly, userFilter, tableFilter, pageLimit, idByName]);

  // Nota: quitamos useRealtimeRefresh automático porque `audit_log` recibe miles de
  // escrituras al día y reconsultaba la BD cada 2 min aunque nadie tocara la pantalla.
  // Ahora se actualiza bajo demanda con el botón «🔄 Actualizar».

  // Filas con el usuario RESUELTO: si el trigger no guardó el nombre pero sí el
  // user_id, se completa desde `nameById` (perfiles). Todo lo de abajo (lista,
  // filtros, agrupado, detalle y PDF) usa estas filas, así el nombre sale en todas.
  const resolvedRows = useMemo(
    () => rows.map((r) => (r.user_name || !r.user_id || !nameById.get(r.user_id))
      ? r
      : { ...r, user_name: nameById.get(r.user_id)! }),
    [rows, nameById],
  );

  const users = useMemo(() => {
    const s = new Set<string>();
    nameById.forEach((n) => { if (n) s.add(n); });
    resolvedRows.forEach((r) => { if (r.user_name) s.add(r.user_name); });
    if (userFilter !== '__all__') s.add(userFilter);
    return Array.from(s).sort(cmpText);
  }, [nameById, resolvedRows, userFilter]);
  const tables = useMemo(() => {
    const s = new Set<string>(Object.keys(TABLE_LABEL));
    resolvedRows.forEach((r) => s.add(r.table_name));
    if (tableFilter !== '__all__') s.add(tableFilter);
    return Array.from(s).sort((a, b) => cmpText(tableLabel(a), tableLabel(b)));
  }, [resolvedRows, tableFilter]);

  // La búsqueda libre ya la aplicó el servidor; aquí solo refinamos por los CHIPS
  // (usuario / tipo) y el menú ▾ (módulos / tipo de acción / solo dinero) sobre lo
  // cargado, para no ocultar filas que coincidieron por detalle. Todo se combina en AND.
  const shown = useMemo(() => resolvedRows.filter((r) => {
    if (userFilter !== '__all__' && r.user_name !== userFilter) return false;
    if (tableFilter !== '__all__' && r.table_name !== tableFilter) return false;
    if (moduleFilter.size > 0) {
      // Por (tabla + acción): una JORNADA sobre `machinery` es de Control, no del Catálogo.
      if (!filaEnModulos(r, moduleFilter)) return false;
    }
    if (actionFilter.size > 0 && !actionFilter.has(actionBucket(r))) return false;
    if (moneyOnly && !MONEY_TABLES.has(r.table_name)) return false;
    // La consulta ya vino acotada a `machinery`/`vehicles`; acá se descartan los
    // cambios que NO tocaron el estado (foto, precio, encargado…).
    if (estadoMaqOnly && !esCambioDeEstadoMaquina(r)) return false;
    return true;
  }), [resolvedRows, userFilter, tableFilter, moduleFilter, actionFilter, moneyOnly, estadoMaqOnly]);

  // Conteo por tipo de cambio de estado (⬛ Retiradas 4 · ✅ Reactivadas 1) sobre lo
  // que está visible. Solo se calcula con el filtro activo: recorrer miles de filas
  // en cada render para un resumen que nadie pidió es justo lo que hace lenta la
  // pantalla.
  const conteoEstados = useMemo(
    () => (estadoMaqOnly ? conteoPorEstado(shown) : []),
    [shown, estadoMaqOnly],
  );
  const rangoTxt = from === to ? dmy(from) : `${dmy(from)} → ${dmy(to)}`;
  const searchAllTimeActive = fullHistory && (norm(q.trim()).length >= MIN_SEARCH_LEN || estadoMaqOnly);
  const rangoLabel = searchAllTimeActive ? 'todo el historial' : rangoTxt;
  // Cuántos filtros del menú ▾ están activos (además de búsqueda/usuario/tipo/rango),
  // para el "badge" del botón "Filtros ▾".
  const extraFilterCount = moduleFilter.size + actionFilter.size + (moneyOnly ? 1 : 0) + (estadoMaqOnly ? 1 : 0);

  // Resultados agrupados (Agrupar por: módulo / usuario / día), sobre lo YA filtrado.
  // Un Map preserva el orden de inserción: como `shown` viene ordenado por fecha
  // descendente, agrupar "por día" conserva el orden cronológico entre grupos.
  const groupedSections = useMemo(() => {
    if (groupBy === 'none') return null;
    const titleOf = (r: AuditLog): string => {
      if (groupBy === 'modulo') return etiquetaModulo(r);
      if (groupBy === 'usuario') return r.user_name || 'Sin usuario (registro antiguo)';
      return dmy(caracasDateISO(r.at));
    };
    const map = new Map<string, AuditLog[]>();
    shown.forEach((r) => { const k = titleOf(r); if (!map.has(k)) map.set(k, []); map.get(k)!.push(r); });
    let entries = Array.from(map.entries());
    // Por módulo/usuario ordenamos por actividad (más acciones primero) — le importa más
    // al dueño del negocio que el orden alfabético. Por día se respeta el orden cronológico.
    if (groupBy !== 'dia') entries = entries.sort((a, b) => b[1].length - a[1].length || cmpText(a[0], b[0]));
    return entries.map(([title, data]) => ({ title, data }));
  }, [shown, groupBy]);

  // Resumen por categoría de lo que está VISIBLE ahora (respeta búsqueda + chips + rango),
  // para tener un vistazo rápido sin tener que generar el PDF. Mismo dato que usa el PDF.
  const resumen = useMemo(() => {
    let creo = 0, modifico = 0, elimino = 0, eventos = 0;
    const porUsuario = new Map<string, number>();
    shown.forEach((r) => {
      if (r.action === 'INSERT') creo++;
      else if (r.action === 'UPDATE') modifico++;
      else if (r.action === 'DELETE') elimino++;
      else eventos++;
      const u = r.user_name || 'Sin usuario (registro antiguo)';
      porUsuario.set(u, (porUsuario.get(u) ?? 0) + 1);
    });
    const topUsuarios = Array.from(porUsuario.entries()).sort((a, b) => b[1] - a[1]).slice(0, 5);
    return { creo, modifico, elimino, eventos, topUsuarios };
  }, [shown]);

  // PDF de la bitácora (con las filas ya filtradas). En web abre la VISTA PREVIA
  // (modal con Imprimir / Guardar como PDF); en móvil comparte el archivo. Trae TODA
  // la información posible de cada acción — no solo un resumen de una línea: el
  // registro afectado (nombre legible), el detalle, el dispositivo Y el desglose
  // campo por campo de qué cambió (lo mismo que ves al tocar una fila en pantalla,
  // que antes solo estaba ahí y no salía en el PDF).
  const generarPdf = async () => {
    if (shown.length === 0 || pdfBusy) return;
    setPdfBusy(true);
    try {
      await generarPdfInterno();
    } catch (e: any) {
      // Sin esto, cualquier fallo dejaba el botón sin hacer nada y sin decir por qué.
      setLoadError(`No se pudo generar el PDF: ${e?.message || e}`);
    } finally { setPdfBusy(false); }
  };

  const generarPdfInterno = async () => {
    const esc = (t: any) => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    // ⚠️ TOPE DE FILAS DEL PDF. En un INSERT/DELETE la bitácora guarda LA FILA
    // ENTERA en `changes`, y el desglose las imprime todas: con miles de acciones
    // el HTML llega a decenas de MB y eso es lo que cuelga (o mata) la app — en web
    // se mete en un iframe y en el teléfono pasa por Print. Se corta y se AVISA en
    // el propio documento: un PDF recortado en silencio es peor que uno corto.
    const MAX_PDF_FILAS = 1500;
    const filasPdfBase = shown.slice(0, MAX_PDF_FILAS);
    // Si la lista vino en modo liviano (sin `changes`), traer `changes` SOLO para las
    // filas del PDF en lotes de 150 IDs (así el PDF mantiene todo el detalle campo a campo).
    const idsSinChanges = filasPdfBase
      .filter((r) => r.changes === undefined && ACCIONES_DE_TABLA.includes(r.action))
      .map((r) => r.id);
    const changesMap = new Map<string | number, Record<string, any> | null>();
    for (let i = 0; i < idsSinChanges.length; i += 150) {
      const chunk = idsSinChanges.slice(i, i + 150);
      const { data: chData } = await supabase.from('audit_log').select('id, changes').in('id', chunk);
      (chData ?? []).forEach((row: any) => changesMap.set(row.id, row.changes ?? null));
    }
    const filasPdf = filasPdfBase.map((r) => (
      r.changes !== undefined ? r : { ...r, changes: changesMap.get(r.id) ?? null }
    ));
    const recortado = shown.length - filasPdf.length;
    const filtro = [
      q.trim() ? `Búsqueda: "${q.trim()}"` : '',
      userFilter !== '__all__' ? `Usuario: ${userFilter}` : '',
      tableFilter !== '__all__' ? `Tipo: ${tableLabel(tableFilter)}` : '',
      moduleFilter.size ? `Módulos: ${MODULOS_AUDITORIA.filter((m) => moduleFilter.has(m.key)).map((m) => m.label).join(', ')}` : '',
      actionFilter.size ? `Acciones: ${ACTION_BUCKETS.filter((b) => actionFilter.has(b.key)).map((b) => b.label.replace(/^\S+\s/, '')).join(', ')}` : '',
      moneyOnly ? 'Solo cambios de dinero' : '',
      estadoMaqOnly ? 'Solo estados de máquina (retirada / reactivada / en espera…)' : '',
      groupBy !== 'none' ? `Agrupado por ${groupBy === 'modulo' ? 'módulo' : groupBy === 'usuario' ? 'usuario' : 'día'}` : '',
    ].filter(Boolean).join(' · ');

    // Registro afectado, en texto legible: nombre/código (row_label) si existe, si no
    // el detalle, si no un ID corto como último recurso (sin consultar la BD por fila:
    // con miles de filas sería demasiado lento para un PDF).
    const targetTxt = (r: AuditLog) => {
      const raw = r.row_label || r.detail;
      if (raw) return formatAuditRowLabel(raw);
      return r.row_id ? `ID ${r.row_id.slice(0, 8)}…` : '—';
    };

    // Cambio de ESTADO de la máquina, con su color: en el papel es lo primero que se
    // busca ("¿quién la retiró?"), así que va ANTES del desglose campo por campo.
    const estadoHtml = (r: AuditLog): string => {
      const cs = cambiosEstadoMaquina(r);
      if (!cs.length) return '';
      const si = (b: boolean | null) => (b === null ? '—' : b ? 'sí' : 'no');
      return `<div class="ests">${cs.map((c) =>
        `<span class="est" style="background:${c.hex}">${esc(c.icon)} ${esc(c.label)}${
          c.campo ? ` · ${esc(fieldLabel(c.campo))}: ${si(c.de)} → ${si(c.a)}` : ''}</span>`).join('')}</div>`;
    };

    // Desglose de CAMBIOS de una fila, en HTML compacto (campo: antes → después).
    const changesHtml = (r: AuditLog): string => {
      if (!r.changes || Object.keys(r.changes).length === 0) return '';
      const entries = Object.entries(r.changes);
      const items = entries.map(([k, v]) => {
        if (r.action === 'UPDATE') {
          const de = esc(fmtVal((v as any)?.de));
          const a = esc(fmtVal((v as any)?.a));
          return `<div class="chg"><b>${esc(fieldLabel(k))}</b>: <span class="del">${de}</span> → <span class="new">${a}</span></div>`;
        }
        return `<div class="chg"><b>${esc(fieldLabel(k))}</b>: ${esc(fmtVal(v))}</div>`;
      }).join('');
      const titulo = r.action === 'UPDATE' ? `${entries.length} cambio(s)` : r.action === 'INSERT' ? 'Datos creados' : 'Datos eliminados';
      return `<div class="chgbox"><div class="chgtit">${esc(titulo)}</div>${items}</div>`;
    };

    const filas = filasPdf.map((r) => {
      const a = ACTION_META[r.action] ?? { label: r.action.toLowerCase() };
      const ev = EVENT_ACTIONS.has(r.action);
      const accion = ev ? a.label : `${a.label} ${tableLabel(r.table_name)}`;
      const detalle = ev
        ? esc(r.detail ?? '—')
        : `<b>${esc(targetTxt(r))}</b>${r.detail && r.detail !== r.row_label ? `<div class="sub">${esc(r.detail)}</div>` : ''}${estadoHtml(r)}${changesHtml(r)}`;
      return `<tr>
        <td class="nowrap">${esc(caracasDT(r.at))}</td>
        <td>${esc(r.user_name || 'Sin usuario (registro antiguo)')}</td>
        <td><span class="tag" style="background:${a.color}">${esc(a.icon ?? '')} ${esc(ev ? a.label : `${a.label} ${tableLabel(r.table_name)}`)}</span></td>
        <td>${detalle}</td>
        <td class="nowrap">${esc(r.device ?? '—')}</td>
      </tr>`;
    }).join('');

    // Resumen (mismos totales que se ven en pantalla) + top 5 usuarios por actividad.
    const resumenHtml = `
      <div class="sumbox">
        <div class="sumitem"><span class="sumn">${resumen.creo}</span><span class="suml">➕ Creaciones</span></div>
        <div class="sumitem"><span class="sumn">${resumen.modifico}</span><span class="suml">✏️ Modificaciones</span></div>
        <div class="sumitem"><span class="sumn">${resumen.elimino}</span><span class="suml">🗑️ Eliminaciones</span></div>
        <div class="sumitem"><span class="sumn">${resumen.eventos}</span><span class="suml">📋 Eventos de app</span></div>
      </div>
      ${resumen.topUsuarios.length ? `<div class="topusers"><b>Más actividad:</b> ${resumen.topUsuarios.map(([u, n]) => `${esc(u)} (${n})`).join(' · ')}</div>` : ''}
      ${conteoEstados.length ? `<div class="ests" style="margin:2px 0 8px">${conteoEstados.map((c) =>
        `<span class="est" style="background:${c.hex};font-size:10.5px;padding:3px 8px">${esc(c.icon)} ${esc(c.label)} · ${c.n}</span>`).join('')}</div>` : ''}
    `;

    const html = pdfDocument({
      title: 'Auditoría · Bitácora',
      subtitle: `${rangoLabel} · ${shown.length} acción(es)${filtro ? ' · ' + filtro : ''}${truncated ? ` · ⚠️ tope de ${rows.length} filas alcanzado` : ''}${recortado > 0 ? ` · ⚠️ EL PDF TRAE SOLO LAS ${filasPdf.length} MÁS RECIENTES (quedaron ${recortado} fuera)` : ''}`,
      extraCss: `
        .sumbox{display:flex;gap:10px;flex-wrap:wrap;margin:6px 0}
        .sumitem{flex:1;min-width:110px;background:#f4f7fb;border:1px solid #c9d2dc;border-radius:6px;padding:8px 10px;text-align:center}
        .sumn{display:block;font-size:18px;font-weight:800;color:#16324F}
        .suml{display:block;font-size:10px;color:#555;margin-top:2px}
        .topusers{font-size:11px;color:#333;margin:4px 0 8px}
        table{width:100%;border-collapse:collapse;font-size:10.5px;margin-top:4px}
        th,td{border:1px solid #c9d2dc;padding:5px 7px;text-align:left;vertical-align:top}
        th{background:#16324F;color:#fff} tr:nth-child(even) td{background:#f9fbfd}
        tr{page-break-inside:avoid}
        .nowrap{white-space:nowrap}
        .tag{color:#fff;border-radius:4px;padding:2px 6px;font-size:10px;font-weight:700;white-space:nowrap;display:inline-block}
        .sub{color:#555;font-size:10px;margin-top:1px}
        .ests{margin-top:3px;display:flex;flex-wrap:wrap;gap:3px}
        .est{color:#fff;border-radius:4px;padding:2px 6px;font-size:9.5px;font-weight:700;display:inline-block}
        .chgbox{margin-top:4px;padding-top:4px;border-top:1px dashed #c9d2dc}
        .chgtit{font-size:9.5px;color:#16324F;font-weight:800;margin-bottom:2px}
        .chg{font-size:10px;color:#333;line-height:1.5}
        .chg .del{color:#B91C1C;text-decoration:line-through}
        .chg .new{color:#15803D;font-weight:700}`,
      body: `${resumenHtml}<table><thead><tr><th style="width:110px">Fecha y hora</th><th style="width:100px">Usuario</th><th style="width:130px">Acción</th><th>Registro afectado / cambios</th><th style="width:70px">Dispositivo</th></tr></thead><tbody>${filas}</tbody></table>`,
    });
    // El nombre del archivo dice de qué es: sin esto, "historial completo ()" con el
    // paréntesis vacío cuando se pide todo el historial de estados sin escribir nada.
    const nombreArchivo = searchAllTimeActive
      ? (q.trim() ? `Auditoria - historial completo (${q.trim()})`
        : estadoMaqOnly ? 'Auditoria - estados de maquina (historial completo)'
        : 'Auditoria - historial completo')
      : `Auditoria${estadoMaqOnly ? ' - estados de maquina' : ''} ${from}_${to}`;
    await exportPdf(html, nombreArchivo);
  };

  if (!canAudit) {
    return (<Screen><SectionTitle>Auditoría</SectionTitle><EmptyState title="Sin acceso" subtitle="Este módulo es privado." /></Screen>);
  }

  const Chip = ({ label, on, onPress }: { label: string; on: boolean; onPress: () => void }) => (
    <TouchableOpacity onPress={onPress} style={{ backgroundColor: on ? colors.primary : colors.surfaceAlt, borderWidth: 1, borderColor: on ? colors.primary : colors.border, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
      <Text style={{ color: on ? colors.primaryContrast : colors.text, fontWeight: '700', fontSize: 12 }}>{label}</Text>
    </TouchableOpacity>
  );
  const Preset = ({ label, kind }: { label: string; kind: 'hoy' | '7' | '30' | 'mes' | 'semana' }) => (
    <TouchableOpacity onPress={() => setPreset(kind)} style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 4 }}>
      <Text style={{ color: colors.brandText, fontWeight: '700', fontSize: 11 }}>{label}</Text>
    </TouchableOpacity>
  );

  // 🚀 Banner de última actualización publicada (solo visible dentro de Auditoría).
  const versionEnVivoBanner = versionEnVivo ? (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.xs,
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.md,
        paddingHorizontal: spacing.md,
        paddingVertical: 8,
      }}
    >
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs, flexShrink: 1 }}>
        <View
          style={{
            backgroundColor: colors.surfaceAlt,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: radius.pill,
            paddingHorizontal: spacing.sm,
            paddingVertical: 3,
          }}
        >
          <Text style={{ fontWeight: '800', fontSize: 11.5, color: colors.text }}>🚀 Versión en vivo</Text>
        </View>
        {versionEnVivo.hash ? (
          <Text
            style={{
              fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
              fontWeight: '800',
              fontSize: 12,
              color: scheme === 'dark' ? '#FBBF24' : '#B45309',
            }}
          >
            {versionEnVivo.hash}
          </Text>
        ) : null}
        {versionEnVivo.titulo ? (
          <Text style={{ fontWeight: '700', fontSize: 12.5, color: colors.text, flexShrink: 1 }}>
            {versionEnVivo.titulo}
          </Text>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm }}>
        {versionEnVivo.autor ? (
          <Text style={{ color: colors.muted, fontSize: 11.5, fontWeight: '600' }}>👤 {versionEnVivo.autor}</Text>
        ) : null}
        {versionEnVivo.fechaFmt ? (
          <Text style={{ color: colors.muted, fontSize: 11.5, fontWeight: '600' }}>🕒 {versionEnVivo.fechaFmt}</Text>
        ) : null}
      </View>
    </View>
  ) : null;

  // 👥 Las dos vistas de la Auditoría.
  const pestanasVista = (
    <View style={{ flexDirection: 'row', gap: spacing.xs }}>
      {([['bitacora', '🕵️ Bitácora'], ['usuarios', '👥 Usuarios']] as const).map(([k, label]) => (
        <TouchableOpacity key={k} onPress={() => setVista(k)} style={{ flex: 1, alignItems: 'center', paddingVertical: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: vista === k ? colors.primary : colors.border, backgroundColor: vista === k ? colors.primary : colors.surfaceAlt }}>
          <Text style={{ color: vista === k ? colors.primaryContrast : colors.text, fontWeight: '900' }}>{label}</Text>
        </TouchableOpacity>
      ))}
    </View>
  );
  if (vista === 'usuarios') {
    return (
      <Screen>
        <View style={{ gap: spacing.md }}>
          <SectionTitle>🛡️ Auditoría de usuarios</SectionTitle>
          {pestanasVista}
          {versionEnVivoBanner}
          <UsuariosActividad />
        </View>
      </Screen>
    );
  }

  // Cabecera (banner, rango, búsqueda, chips) como ListHeaderComponent del FlatList.
  // Se pasa como ELEMENTO (no función) para que el TextInput no pierda el foco al escribir.
  const listHeader = (
    <View style={{ gap: spacing.md }}>
      <ConfigBanner />
      <SectionTitle>🕵️ Auditoría — quién hace qué</SectionTitle>
      {pestanasVista}
      {versionEnVivoBanner}

      {/* La consulta falló: se avisa. Sin esto se veía igual que "no hay nada". */}
      {loadError ? (
        <View style={{ backgroundColor: '#7F1D1D', borderRadius: radius.md, padding: spacing.sm }}>
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>⚠️ La bitácora no respondió</Text>
          <Text style={{ color: '#FECACA', fontSize: 11, marginTop: 2 }}>
            {loadError} · Lo que ves abajo puede estar incompleto. Prueba con un rango más corto o afina la búsqueda.
          </Text>
        </View>
      ) : null}

      {/* Rango de fechas (Desde–Hasta) + atajos */}
      <Card>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <TouchableOpacity onPress={() => shiftWindow(-1)} style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md }}>
            <Text style={{ color: colors.primary, fontWeight: '800' }}>◀</Text>
          </TouchableOpacity>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.muted, fontSize: 10, fontWeight: '700', marginBottom: 2 }}>DESDE</Text>
            <DateField value={from} onChange={setFromSafe} maxISO={today} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.muted, fontSize: 10, fontWeight: '700', marginBottom: 2 }}>HASTA</Text>
            <DateField value={to} onChange={setToSafe} maxISO={today} />
          </View>
          <TouchableOpacity onPress={() => shiftWindow(1)} disabled={to >= today} style={{ paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, opacity: to >= today ? 0.4 : 1 }}>
            <Text style={{ color: colors.primary, fontWeight: '800' }}>▶</Text>
          </TouchableOpacity>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.sm }}>
          <Preset label="Hoy" kind="hoy" />
          <Preset label="7 días" kind="7" />
          <Preset label="30 días" kind="30" />
          <Preset label="Este mes" kind="mes" />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', marginTop: spacing.sm, gap: spacing.xs }}>
          <Text style={{ color: colors.muted, fontSize: 12, flexGrow: 1 }}>
            {shown.length} acción(es) · {rangoLabel}
            {userFilter !== '__all__' || tableFilter !== '__all__' || extraFilterCount > 0 ? ' (filtradas)' : ''}
            {truncated ? ` · hay más (pulsa Cargar más o acota el rango)` : ''}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
            <TouchableOpacity onPress={() => setRtNonce((n) => n + 1)} disabled={loading} style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, opacity: loading ? 0.5 : 1 }}>
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>{loading ? '⏳…' : '🔄 Actualizar'}</Text>
            </TouchableOpacity>
            {/* Menú ▾ tipo Odoo: Filtrar / Agrupar por / Favoritos (se combina con lo de arriba). */}
            <TouchableOpacity onPress={() => setMenuOpen(true)} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: extraFilterCount > 0 || groupBy !== 'none' ? colors.primary : colors.surfaceAlt, borderWidth: 1, borderColor: extraFilterCount > 0 || groupBy !== 'none' ? colors.primary : colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
              <Text style={{ color: extraFilterCount > 0 || groupBy !== 'none' ? colors.primaryContrast : colors.text, fontWeight: '800', fontSize: 12 }}>
                🔽 Filtros{extraFilterCount > 0 ? ` (${extraFilterCount})` : ''}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={generarPdf} disabled={shown.length === 0 || pdfBusy} style={{ backgroundColor: shown.length === 0 || pdfBusy ? colors.surfaceAlt : colors.primary, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, opacity: shown.length === 0 || pdfBusy ? 0.5 : 1 }}>
              <Text style={{ color: shown.length === 0 || pdfBusy ? colors.muted : colors.primaryContrast, fontWeight: '800', fontSize: 12 }}>{pdfBusy ? 'Generando…' : '📄 PDF'}</Text>
            </TouchableOpacity>
            {(q.trim() || userFilter !== '__all__' || tableFilter !== '__all__' || extraFilterCount > 0 || fullHistory) ? (
              <TouchableOpacity
                onPress={() => {
                  setQ('');
                  setUserFilter('__all__');
                  setTableFilter('__all__');
                  setModuleFilter(new Set());
                  setActionFilter(new Set());
                  setMoneyOnly(false);
                  setEstadoMaqOnly(false);
                  setFullHistory(false);
                  setUserSearch('');
                  setTableSearch('');
                }}
                style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.danger, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}
              >
                <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 12 }}>✕ Limpiar</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
        {/* 🚜 ESTADOS DE MÁQUINA — a la vista (pedido del cliente 20-ago-2026:
            "necesito que me diga quién colocó la maquinaria retirada o todos esos
            estados"). Deja SOLO las acciones que cambiaron el estado de una máquina y
            ACOTA la consulta a `machinery`/`vehicles`: con el filtro puesto la
            pantalla le pide MENOS a la base, no más. */}
        <TouchableOpacity
          onPress={() => setEstadoMaqOnly((v) => !v)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.sm, alignSelf: 'flex-start', backgroundColor: estadoMaqOnly ? colors.primary : colors.surfaceAlt, borderWidth: 1, borderColor: estadoMaqOnly ? colors.primary : colors.border, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 6 }}
        >
          <Text style={{ fontSize: 13 }}>{estadoMaqOnly ? '☑️' : '⬜'}</Text>
          <Text style={{ color: estadoMaqOnly ? colors.primaryContrast : colors.text, fontWeight: '800', fontSize: 12 }}>
            🚜 Estados de máquina — quién la retiró, reactivó o puso en espera
          </Text>
        </TouchableOpacity>

        {estadoMaqOnly ? (
          conteoEstados.length ? (
            <>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.sm }}>
                {conteoEstados.map((c) => (
                  <View key={c.key} style={{ backgroundColor: c.hex, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 4 }}>
                    <Text style={{ color: '#fff', fontWeight: '800', fontSize: 11 }}>{c.icon} {c.label} · {c.n}</Text>
                  </View>
                ))}
              </View>
              <Text style={{ color: colors.muted, fontSize: 10.5, marginTop: spacing.xs }}>
                Toca cualquier fila para ver la ficha completa de la máquina y quién la dejó así.
              </Text>
            </>
          ) : (
            <Text style={{ color: colors.muted, fontSize: 11, marginTop: spacing.xs }}>
              Ninguna máquina cambió de estado en {rangoLabel}. Marca abajo "🕘 Buscar en TODO el
              historial" y salen todos los cambios de estado desde siempre, sin tener que adivinar la
              fecha. Si el retiro es viejo, la ficha de la máquina igual guarda quién la retiró y cuándo.
            </Text>
          )
        ) : null}

        {/* AGRUPAR POR — a la vista, no enterrado en el menú (pedido del cliente
            20-ago-2026: "poder agrupar por módulo en el que hicieron cambios").
            Es el mismo `groupBy` del menú ▾, así que los dos quedan sincronizados. */}
        <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.sm }}>
          <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>AGRUPAR POR:</Text>
          {([['none', 'Sin agrupar'], ['modulo', '🗂️ Módulo'], ['usuario', '👤 Usuario'], ['dia', '📅 Día']] as const).map(([k, label]) => {
            const on = groupBy === k;
            return (
              <TouchableOpacity
                key={k}
                onPress={() => setGroupBy(k)}
                style={{ borderRadius: radius.pill, borderWidth: 1, borderColor: on ? colors.primary : colors.border, backgroundColor: on ? colors.primary : colors.surfaceAlt, paddingHorizontal: spacing.sm, paddingVertical: 5 }}
              >
                <Text style={{ color: on ? colors.primaryContrast : colors.text, fontWeight: '800', fontSize: 12 }}>{label}</Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Con "Agrupar por módulo" activo: totales por módulo de un vistazo, antes de
            entrar a cada grupo. Es lo primero que se quiere ver — dónde se movió más. */}
        {groupBy === 'modulo' && (groupedSections?.length ?? 0) > 0 ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.sm }}>
            {(groupedSections ?? []).map((s) => (
              <View key={s.title} style={{ borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt, paddingHorizontal: spacing.sm, paddingVertical: 4 }}>
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 11.5 }}>{s.title} · <Text style={{ fontWeight: '900' }}>{s.data.length}</Text></Text>
              </View>
            ))}
          </View>
        ) : null}

        {/* Resumen rápido por categoría, sin tener que generar el PDF. */}
        {shown.length > 0 ? (
          <View style={{ flexDirection: 'row', gap: spacing.xs, marginTop: spacing.sm }}>
            {[
              { n: resumen.creo, l: '➕ Creó', c: '#15803D' },
              { n: resumen.modifico, l: '✏️ Modificó', c: '#2563EB' },
              { n: resumen.elimino, l: '🗑️ Eliminó', c: '#DC2626' },
              { n: resumen.eventos, l: '📋 Eventos', c: colors.muted },
            ].map((s) => (
              <View key={s.l} style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderRadius: radius.md, paddingVertical: 6, alignItems: 'center' }}>
                <Text style={{ color: s.c, fontWeight: '800', fontSize: 15 }}>{s.n}</Text>
                <Text style={{ color: colors.muted, fontSize: 9.5, fontWeight: '700' }}>{s.l}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </Card>

      <TextInput value={q} onChangeText={setQ} placeholder="🔎 Buscar por placa, serial, cédula, nombre… cualquier característica" placeholderTextColor={colors.muted}
        style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text, marginTop: spacing.sm }} />

      {/* Historial completo de UNA entidad (máquina/inspector/usuario/cualquier cosa):
          con texto de búsqueda, este switch ignora el rango Desde–Hasta y trae TODO lo
          que le haya pasado a esa cosa desde siempre, sin tener que adivinar la fecha. */}
      {q.trim() || estadoMaqOnly ? (
        <TouchableOpacity
          onPress={() => setFullHistory((v) => !v)}
          style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.xs, alignSelf: 'flex-start', backgroundColor: fullHistory ? colors.primary : colors.surfaceAlt, borderWidth: 1, borderColor: fullHistory ? colors.primary : colors.border, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 6 }}
        >
          <Text style={{ fontSize: 13 }}>{fullHistory ? '☑️' : '⬜'}</Text>
          <Text style={{ color: fullHistory ? colors.primaryContrast : colors.text, fontWeight: '700', fontSize: 12 }}>
            🕘 Buscar en TODO el historial (ignora el rango de fechas)
          </Text>
        </TouchableOpacity>
      ) : null}

      {/* Filtro por usuario (wrap + buscador + colapsable para PC y teléfono) */}
      {users.length > 0 ? (() => {
        const nu = norm(userSearch.trim());
        const filtrados = nu ? users.filter((u) => norm(u).includes(nu)) : users;
        const visibles = showAllUsers || nu ? filtrados : filtrados.slice(0, 10);
        if (userFilter !== '__all__' && !visibles.includes(userFilter)) visibles.unshift(userFilter);
        return (
          <View style={{ gap: spacing.xs }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xs }}>
              <Text style={{ color: colors.muted, fontSize: 10.5, fontWeight: '800' }}>USUARIOS ({users.length})</Text>
              <TextInput
                value={userSearch}
                onChangeText={setUserSearch}
                placeholder="Filtrar usuario…"
                placeholderTextColor={colors.muted}
                style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3, color: colors.text, fontSize: 11.5, minWidth: 140 }}
              />
              {!nu && users.length > 10 ? (
                <TouchableOpacity onPress={() => setShowAllUsers((v) => !v)}>
                  <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '800' }}>
                    {showAllUsers ? '▴ Colapsar' : `▾ Ver todos (${users.length})`}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
              <Chip label="Todos" on={userFilter === '__all__'} onPress={() => setUserFilter('__all__')} />
              {visibles.map((u) => <Chip key={u} label={u} on={userFilter === u} onPress={() => setUserFilter(u)} />)}
            </View>
          </View>
        );
      })() : null}

      {/* Filtro por tipo / tabla (wrap + buscador + colapsable para PC y teléfono) */}
      {tables.length > 0 ? (() => {
        const nt = norm(tableSearch.trim());
        const filtrados = nt ? tables.filter((t) => norm(tableLabel(t)).includes(nt) || norm(t).includes(nt)) : tables;
        const visibles = showAllTables || nt ? filtrados : filtrados.slice(0, 10);
        if (tableFilter !== '__all__' && !visibles.includes(tableFilter)) visibles.unshift(tableFilter);
        return (
          <View style={{ gap: spacing.xs, paddingBottom: spacing.xs }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xs }}>
              <Text style={{ color: colors.muted, fontSize: 10.5, fontWeight: '800' }}>TIPO / MÓDULO ({tables.length})</Text>
              <TextInput
                value={tableSearch}
                onChangeText={setTableSearch}
                placeholder="Filtrar tipo…"
                placeholderTextColor={colors.muted}
                style={{ backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3, color: colors.text, fontSize: 11.5, minWidth: 140 }}
              />
              {!nt && tables.length > 10 ? (
                <TouchableOpacity onPress={() => setShowAllTables((v) => !v)}>
                  <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '800' }}>
                    {showAllTables ? '▴ Colapsar' : `▾ Ver todos (${tables.length})`}
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
              <Chip label="Todo" on={tableFilter === '__all__'} onPress={() => setTableFilter('__all__')} />
              {visibles.map((t) => <Chip key={t} label={tableLabel(t)} on={tableFilter === t} onPress={() => setTableFilter(t)} />)}
            </View>
          </View>
        );
      })() : null}
    </View>
  );

  // Solo se muestra el esqueleto de carga en la PRIMERA carga (sin filas todavía).
  // Un refresco posterior (búsqueda, filtro, o el "en vivo" de audit_log) NO debe
  // vaciar la lista mientras llega la respuesta — antes lo hacía y la pantalla
  // "parpadeaba" en blanco y el scroll saltaba arriba cada vez, aunque la persona
  // estuviera leyendo algo en ese momento.
  const initialLoading = loading && rows.length === 0;
  const emptyEl = initialLoading
    ? <Loading />
    : <EmptyState title="Sin actividad" subtitle={q.trim() ? `No hay acciones que coincidan con "${q.trim()}" en ${rangoLabel}.` : `No hay acciones registradas en ${rangoTxt} y filtro.`} />;

  const listFooter = truncated && !estadoMaqOnly ? (
    <TouchableOpacity
      onPress={() => setPageLimit((p) => p + PAGE_SIZE)}
      disabled={loading}
      style={{ backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center', marginTop: spacing.xs, opacity: loading ? 0.6 : 1 }}
    >
      <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>
        {loading ? '⏳ Cargando…' : `⬇️ Cargar ${PAGE_SIZE} registros más`}
      </Text>
    </TouchableOpacity>
  ) : null;

  return (
    <Screen scroll={false}>
      {/* Bitácora VIRTUALIZADA: puede traer hasta 2000–5000 filas; FlatList/SectionList
          montan solo las visibles (antes un ScrollView pintaba TODAS de golpe → lento). */}
      {groupBy === 'none' ? (
        <FlatList
          data={initialLoading ? [] : shown}
          keyExtractor={(r) => String(r.id)}
          renderItem={({ item }) => <AuditRowCard r={item} colors={colors} onPress={setDetail} />}
          ListHeaderComponent={listHeader}
          ListFooterComponent={listFooter}
          ListEmptyComponent={emptyEl}
          contentContainerStyle={{ padding: spacing.md, gap: spacing.md }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          initialNumToRender={15}
          maxToRenderPerBatch={20}
          windowSize={11}
        />
      ) : (
        // "Agrupar por" activo: encabezados PLEGABLES con el conteo de cada grupo, sobre
        // los resultados ya filtrados (mismo `shown` que usa la lista plana y el PDF).
        <SectionList
          sections={initialLoading ? [] : (groupedSections ?? [])}
          keyExtractor={(r) => String(r.id)}
          renderItem={({ item, section }) => (collapsedGroups.has(section.title) ? null : <AuditRowCard r={item} colors={colors} onPress={setDetail} />)}
          renderSectionHeader={({ section }) => {
            const collapsed = collapsedGroups.has(section.title);
            return (
              <TouchableOpacity onPress={() => toggleCollapsed(section.title)} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, marginBottom: spacing.xs }}>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>{collapsed ? '▸' : '▾'} {section.title}</Text>
                <Text style={{ color: colors.muted, fontWeight: '700', fontSize: 12 }}>{section.data.length}</Text>
              </TouchableOpacity>
            );
          }}
          stickySectionHeadersEnabled={false}
          ListHeaderComponent={listHeader}
          ListFooterComponent={listFooter}
          ListEmptyComponent={emptyEl}
        />
      )}

      {/* Detalle de una acción */}
      <Modal visible={!!detail} transparent animationType="fade" onRequestClose={() => setDetail(null)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'center', padding: spacing.lg }} onPress={() => setDetail(null)}>
          <Pressable onPress={(e) => e.stopPropagation?.()} style={{ backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, padding: spacing.lg, gap: spacing.sm }}>
            {detail ? (() => {
              const a = ACTION_META[detail.action] ?? { icon: '•', label: detail.action.toLowerCase(), color: colors.muted };
              const Row = ({ k, v }: { k: string; v: string }) => (
                <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                  <Text style={{ color: colors.muted, fontSize: 13, width: 96 }}>{k}</Text>
                  <Text style={{ color: colors.text, fontSize: 13, fontWeight: '700', flex: 1 }}>{v}</Text>
                </View>
              );
              return (
                <>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
                    <Text style={{ fontSize: 26 }}>{a.icon}</Text>
                    <Text style={{ color: colors.text, fontWeight: '800', fontSize: 16, flex: 1 }}>Detalle de la acción</Text>
                  </View>
                  <Row k="Quién" v={detail.user_name || 'Sin usuario (registro antiguo)'} />
                  <Row k="Qué hizo" v={EVENT_ACTIONS.has(detail.action) ? a.label.toUpperCase() : `${a.label.toUpperCase()} · ${tableLabel(detail.table_name)}`} />
                  <Row k={EVENT_ACTIONS.has(detail.action) ? 'Máquina / detalle' : 'A qué registro'} v={detail.detail ?? detail.row_label ? formatAuditRowLabel(detail.detail ?? detail.row_label) : (targetLoading ? 'Buscando…' : (targetName ?? (detail.row_id ? `ID ${detail.row_id}` : '—')))} />
                  <Row k="Cuándo" v={caracasDT(detail.at)} />
                  {detail.device ? (
                    <Row k="Dispositivo" v={detail.device} />
                  ) : detailSession && (detailSession.dispositivo || detailSession.navegador || detailSession.pantalla) ? (
                    <>
                      <Row
                        k="Dispositivo*"
                        v={[detailSession.dispositivo, detailSession.navegador].filter(Boolean).join(' · ') || '—'}
                      />
                      {detailSession.pantalla ? <Row k="Pantalla*" v={detailSession.pantalla} /> : null}
                      <Text style={{ color: colors.muted, fontSize: 10.5, marginTop: -2 }}>
                        * Sesión más cercana registrada de este usuario{detailSession.inicio ? ` (${caracasDT(detailSession.inicio)})` : ''}.
                      </Text>
                    </>
                  ) : null}
                  {detail.row_id ? <Row k="ID interno" v={detail.row_id} /> : null}

                  {/* CAMBIO DE ESTADO — lo primero que se viene a buscar acá. Sale con
                      su color antes que el desglose campo por campo. */}
                  {(() => {
                    const detailFull = detailChanges !== null && detail.changes === undefined ? { ...detail, changes: detailChanges } : detail;
                    const estados: CambioEstadoMaquina[] = cambiosEstadoMaquina(detailFull);
                    if (!estados.length) return null;
                    const acomp = acompanantes(detailFull);
                    const si = (b: boolean | null) => (b === null ? '—' : b ? 'sí' : 'no');
                    return (
                      <View style={{ marginTop: spacing.xs, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm, gap: 4 }}>
                        <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700' }}>Cambio de estado de la máquina</Text>
                        {estados.map((c) => (
                          <View key={c.key} style={{ backgroundColor: c.hex, borderRadius: radius.md, paddingHorizontal: spacing.sm, paddingVertical: 5 }}>
                            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12.5 }}>{c.icon} {c.label}</Text>
                            {c.campo ? (
                              <Text style={{ color: '#fff', fontSize: 11, opacity: 0.9 }}>{fieldLabel(c.campo)}: {si(c.de)} → {si(c.a)}</Text>
                            ) : null}
                          </View>
                        ))}
                        {acomp.length ? (
                          <Text style={{ color: colors.muted, fontSize: 11 }}>La ficha también anotó: {acomp.map(fieldLabel).join(' · ')}</Text>
                        ) : null}
                      </View>
                    );
                  })()}

                  {/* FICHA COMPLETA de la máquina, tal como está AHORA ("toda la
                      información posible"). Responde "¿quién la dejó así?" incluso para
                      retiros viejos: `inactivated_by`/`reactivated_by` los guarda la
                      propia ficha, aparte de la bitácora. */}
                  {detail.table_name === 'machinery' && target.row ? (() => {
                    const m: any = target.row;
                    const estadoActual = m.active === false ? '🗑️ Eliminada del catálogo'
                      : m.operational === false ? '⬛ Retirada (fuera de servicio)'
                      : m.en_espera ? '⏳ En espera por recepción'
                      : '✅ Operativa';
                    const quien = (id: any) => (id ? (nameById.get(String(id)) || `ID ${String(id).slice(0, 8)}…`) : null);
                    const fichaRows: [string, string | null][] = [
                      ['Máquina', machineLabel(m) || m.code || null],
                      ['Placa', m.plate || 'SIN PLACA'],
                      ['Identificador', m.identifier || null],
                      ['Clase / marca', [m.clasificacion, m.marca, m.modelo].filter(Boolean).join(' · ') || m.tipo || null],
                      ['Empresa', target.empresa],
                      ['Encargado', m.encargado || null],
                      ['Zona / ref.', [m.zona, m.referencia].filter(Boolean).join(' · ') || null],
                      ['Estado AHORA', estadoActual],
                      ['QR', m.qr_blocked ? '🔒 Bloqueado' : '🔓 Normal'],
                      ['Retirada por', quien(m.inactivated_by)],
                      ['Retirada el', m.inactivated_at ? caracasDT(m.inactivated_at) : null],
                      ['Reactivada por', quien(m.reactivated_by)],
                      ['Reactivada el', m.reactivated_at ? caracasDT(m.reactivated_at) : null],
                      ['Horómetro', m.last_horometro != null ? `${m.last_horometro} h` : null],
                    ];
                    const visibles = fichaRows.filter(([, v]) => v != null && String(v).trim() !== '');
                    return (
                      <View style={{ marginTop: spacing.xs, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm }}>
                        <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', marginBottom: spacing.xs }}>Ficha de la máquina (como está ahora)</Text>
                        {visibles.map(([k, v]) => <Row key={k} k={k} v={String(v)} />)}
                        {m.inactivated_by || m.inactivated_at ? (
                          <Text style={{ color: colors.muted, fontSize: 10.5, marginTop: 4 }}>
                            ℹ️ "Retirada por / el" los guarda la propia ficha de la máquina, aparte de la
                            bitácora: sirven aunque el retiro sea anterior a que se encendiera el seguimiento.
                          </Text>
                        ) : null}
                      </View>
                    );
                  })() : null}

                  {detail.table_name === 'vehicles' && target.row ? (() => {
                    const v: any = target.row;
                    const estadoActual = v.active === false ? '🗑️ Eliminado del catálogo'
                      : v.operational === false ? '⬛ Retirado (fuera de servicio)'
                      : '✅ Operativo';
                    const baseVeh = [v.code, [v.brand, v.model].filter(Boolean).join(' ')].filter(Boolean).join(' · ') || 'Vehículo';
                    const fichaRows: [string, string | null][] = [
                      ['Vehículo', `${baseVeh} [${v.plate || 'SIN PLACA'}]`],
                      ['Placa', v.plate || 'SIN PLACA'],
                      ['Conductor', v.driver || null],
                      ['Empresa', target.empresa],
                      ['Estado AHORA', estadoActual],
                    ];
                    const visibles = fichaRows.filter(([, val]) => val != null && String(val).trim() !== '');
                    return (
                      <View style={{ marginTop: spacing.xs, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm }}>
                        <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', marginBottom: spacing.xs }}>Ficha del vehículo / carro (como está ahora)</Text>
                        {visibles.map(([k, val]) => <Row key={k} k={k} v={String(val)} />)}
                      </View>
                    );
                  })() : null}

                  {detail.table_name === 'inventory_requirements' && target.row ? (() => {
                    const r: any = target.row;
                    const fichaRows: [string, string | null][] = [
                      ['Código', r.code || null],
                      ['Concepto', r.title || null],
                      ['Estado AHORA', r.status || null],
                      ['Área', r.area || null],
                      ['Solicitante', r.solicitante_nombre || null],
                      ['Autorizado por', r.autorizado_por_nombre || null],
                      ['Motorizado', r.motorizado_nombre || null],
                      ['Empresa', target.empresa || 'Sin empresa asignada'],
                      ['Nota / Datos', r.observaciones ? formatAuditTextValue(String(r.observaciones)) : null],
                    ];
                    const visibles = fichaRows.filter(([, val]) => val != null && String(val).trim() !== '');
                    return (
                      <View style={{ marginTop: spacing.xs, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm }}>
                        <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', marginBottom: spacing.xs }}>Ficha del requerimiento (como está ahora)</Text>
                        {visibles.map(([k, val]) => <Row key={k} k={k} v={String(val)} />)}
                      </View>
                    );
                  })() : null}

                  {detail.table_name === 'cuentas' && target.row ? (() => {
                    const c: any = target.row;
                    const fichaRows: [string, string | null][] = [
                      ['Documento', c.documento || null],
                      ['Concepto', c.concepto || null],
                      ['Beneficiario', c.contraparte || null],
                      ['Empresa', target.empresa || 'Sin empresa asignada'],
                      ['Monto', c.monto != null ? `${c.moneda || 'USD'} ${c.monto}` : null],
                      ['Estado AHORA', c.estado || null],
                      ['Emisión', c.fecha_emision ? dmy(String(c.fecha_emision)) : null],
                      ['Vencimiento', c.fecha_vencimiento ? dmy(String(c.fecha_vencimiento)) : null],
                      ['Nota / Datos', c.nota ? formatAuditTextValue(String(c.nota)) : null],
                    ];
                    const visibles = fichaRows.filter(([, val]) => val != null && String(val).trim() !== '');
                    return (
                      <View style={{ marginTop: spacing.xs, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm }}>
                        <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', marginBottom: spacing.xs }}>Ficha de la cuenta (como está ahora)</Text>
                        {visibles.map(([k, val]) => <Row key={k} k={k} v={String(val)} />)}
                      </View>
                    );
                  })() : null}

                  {/* Desglose legible + comparación ANTES → DESPUÉS para JSON tipo __nomina_habilidades__:{...} */}
                  {(() => {
                    const resolverNombreKey = (k: string) =>
                      detailEmpNames.get(k.toLowerCase()) || (k.length > 20 ? `${k.slice(0, 8)}…` : k);
                    const rawDe = detailChanges?.name && typeof detailChanges.name === 'object' ? (detailChanges.name as any).de : null;
                    const rawA = detailChanges?.name && typeof detailChanges.name === 'object' ? (detailChanges.name as any).a : null;
                    const diff = detail.action === 'UPDATE' ? diffStructuredAuditValues(rawDe, rawA) : null;
                    const estructurado = parseStructuredAuditLabel(detail.row_label || detail.detail);
                    if (!diff && (!estructurado || estructurado.items.length === 0)) return null;
                    return (
                      <View style={{ marginTop: spacing.xs, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm, gap: spacing.xs }}>
                        {diff ? (
                          <>
                            <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '800' }}>
                              {diff.cambios.length > 0
                                ? `Qué cambió en ${diff.titulo} (${diff.cambios.length})`
                                : `Sin diferencias detectadas en ${diff.titulo}`}
                            </Text>
                            {diff.cambios.map((c) => (
                              <View key={c.key} style={{ backgroundColor: colors.surfaceAlt, borderRadius: radius.sm, padding: spacing.xs, gap: 2 }}>
                                <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800' }}>
                                  {c.estado === 'agregado' ? '➕ ' : c.estado === 'eliminado' ? '🗑️ ' : '✏️ '}
                                  {resolverNombreKey(c.key)}
                                </Text>
                                <Text style={{ fontSize: 11.5 }}>
                                  <Text style={{ color: colors.danger }}>{c.antes ?? '∅ (no estaba)'}</Text>
                                  <Text style={{ color: colors.muted }}>{'  →  '}</Text>
                                  <Text style={{ color: colors.success, fontWeight: '700' }}>{c.despues ?? '∅ (eliminado)'}</Text>
                                </Text>
                              </View>
                            ))}
                          </>
                        ) : null}
                        {estructurado && estructurado.items.length > 0 ? (
                          <>
                            <Text style={{ color: colors.muted, fontSize: 11.5, fontWeight: '700', marginTop: diff ? spacing.xs : 0 }}>
                              {diff ? `Lista completa guardada (${estructurado.items.length})` : `${estructurado.titulo} (${estructurado.items.length})`}
                            </Text>
                            <ScrollView style={{ maxHeight: 190 }} nestedScrollEnabled>
                              {estructurado.items.map((it) => (
                                <View key={it.key} style={{ marginBottom: 4, flexDirection: 'row', gap: spacing.xs }}>
                                  <Text style={{ color: colors.brandText, fontSize: 11.5, fontWeight: '700', minWidth: 130, flexShrink: 1 }}>
                                    {resolverNombreKey(it.key)}
                                  </Text>
                                  <Text style={{ color: colors.text, fontSize: 11.5, flex: 1 }}>{it.value}</Text>
                                </View>
                              ))}
                            </ScrollView>
                          </>
                        ) : null}
                      </View>
                    );
                  })()}

                  {/* CAMBIOS: UPDATE muestra campo + (de → a); INSERT/DELETE muestra la fila.
                      En modo liviano se cargan bajo demanda al abrir este modal. */}
                  {detailChangesLoading ? (
                    <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.xs }}>⏳ Cargando detalle de cambios…</Text>
                  ) : detailChanges && Object.keys(detailChanges).length > 0 ? (
                    <View style={{ marginTop: spacing.xs, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: spacing.sm }}>
                      <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', marginBottom: spacing.xs }}>
                        {detail.action === 'UPDATE' ? `Cambios (${Object.keys(detailChanges).length})` : detail.action === 'INSERT' ? 'Datos creados' : 'Datos eliminados'}
                      </Text>
                      <ScrollView style={{ maxHeight: 220 }} nestedScrollEnabled>
                        {Object.entries(detailChanges).map(([k, v]) => (
                          <View key={k} style={{ marginBottom: 5 }}>
                            <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '700' }}>{fieldLabel(k)}</Text>
                            {detail.action === 'UPDATE' ? (
                              <Text style={{ color: colors.text, fontSize: 12 }}>
                                <Text style={{ color: colors.danger }}>{fmtVal((v as any)?.de)}</Text>
                                {'  →  '}
                                <Text style={{ color: colors.success }}>{fmtVal((v as any)?.a)}</Text>
                              </Text>
                            ) : (
                              <Text style={{ color: colors.text, fontSize: 12 }}>{fmtVal(v)}</Text>
                            )}
                          </View>
                        ))}
                      </ScrollView>
                    </View>
                  ) : null}
                  {detail.user_name ? null : (
                    <Text style={{ color: colors.muted, fontSize: 11, marginTop: 2 }}>
                      ℹ️ Este registro es de antes del 10-ago-2026 (cuando se corrigió el seguimiento de
                      usuario). Las acciones nuevas siempre quedan con quién las hizo.
                    </Text>
                  )}
                  <TouchableOpacity onPress={() => setDetail(null)} style={{ marginTop: spacing.sm, backgroundColor: colors.primary, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center' }}>
                    <Text style={{ color: colors.primaryContrast, fontWeight: '800' }}>Cerrar</Text>
                  </TouchableOpacity>
                </>
              );
            })() : null}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Menú ▾ "Filtros" (patrón tipo Odoo): Filtrar / Agrupar por / Favoritos. Todo lo
          que se elige aquí se combina en AND con la búsqueda libre y el rango de arriba,
          que quedan intactos. */}
      <Modal visible={menuOpen} transparent animationType="fade" onRequestClose={() => setMenuOpen(false)}>
        <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end' }} onPress={() => setMenuOpen(false)}>
          <Pressable onPress={(e) => e.stopPropagation?.()} style={{ backgroundColor: colors.surface, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, borderWidth: 1, borderColor: colors.border, maxHeight: '85%' }}>
            {/* Pestañas */}
            <View style={{ flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: colors.border }}>
              {([
                { key: 'filtrar', label: '🔎 Filtrar' },
                { key: 'agrupar', label: '📚 Agrupar por' },
                { key: 'favoritos', label: `⭐ Favoritos${favorites.length ? ` (${favorites.length})` : ''}` },
              ] as const).map((t) => (
                <TouchableOpacity key={t.key} onPress={() => setMenuTab(t.key)} style={{ flex: 1, paddingVertical: spacing.md, alignItems: 'center', borderBottomWidth: 2, borderBottomColor: menuTab === t.key ? colors.primary : 'transparent' }}>
                  <Text style={{ color: menuTab === t.key ? colors.primary : colors.muted, fontWeight: '800', fontSize: 12 }}>{t.label}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.md }}>
              {menuTab === 'filtrar' ? (
                <>
                  {/* Filtros predeterminados: criterios rápidos ya armados, un toque y listo. */}
                  <View>
                    <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginBottom: spacing.xs }}>FILTROS RÁPIDOS</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                      <Chip label="📅 Hoy" on={from === today && to === today} onPress={() => setPreset('hoy')} />
                      <Chip label="🗓️ Esta semana" on={from === weekStartISO(today) && to === today} onPress={() => setPreset('semana')} />
                      <Chip label="🗑️ Solo eliminaciones" on={actionFilter.size === 1 && actionFilter.has('DELETE')}
                        onPress={() => setActionFilter((prev) => (prev.size === 1 && prev.has('DELETE') ? new Set() : new Set(['DELETE'])))} />
                      <Chip label="💰 Solo cambios de dinero" on={moneyOnly} onPress={() => setMoneyOnly((v) => !v)} />
                      <Chip label="🚜 Estados de máquina" on={estadoMaqOnly} onPress={() => setEstadoMaqOnly((v) => !v)} />
                    </View>
                    <Text style={{ color: colors.muted, fontSize: 11, marginTop: spacing.xs }}>
                      🚜 «Estados de máquina» = retirada, reactivada, en espera, recibida, eliminada del
                      catálogo y QR bloqueado. «Averiada» y «parada» no salen acá: esas no se guardan en la
                      ficha de la máquina, se deducen de las averías y las jornadas.
                    </Text>
                  </View>

                  {/* Filtros personalizados: se pueden combinar varios módulos/acciones a la vez. */}
                  <View>
                    <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginBottom: spacing.xs }}>MÓDULO (uno o varios)</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                      {MODULOS_AUDITORIA.map((m) => <Chip key={m.key} label={etiquetaPastilla(m)} on={moduleFilter.has(m.key)} onPress={() => toggleModule(m.key)} />)}
                    </View>
                    {/* Secciones del menú cuyas tablas todavía no tienen auditoría: la pastilla
                        está para que la lista sea el menú completo, y avisa para que nadie
                        crea que "no pasó nada" ahí. */}
                    <Text style={{ color: colors.muted, fontSize: 11, marginTop: spacing.xs }}>
                      Son las mismas secciones del menú. Las que dicen «sin rastro aún» todavía no dejan huella en la
                      bitácora ({MODULOS_AUDITORIA.filter((m) => m.sinRastro).map((m) => m.label).join(', ')}): no es que no
                      pasó nada, es que ahí no se registra todavía.
                    </Text>
                  </View>

                  <View>
                    <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginBottom: spacing.xs }}>TIPO DE ACCIÓN (uno o varios)</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                      {ACTION_BUCKETS.map((b) => <Chip key={b.key} label={b.label} on={actionFilter.has(b.key)} onPress={() => toggleActionBucket(b.key)} />)}
                    </View>
                  </View>

                  <Text style={{ color: colors.muted, fontSize: 11 }}>
                    ℹ️ El usuario específico se elige con los chips de "Usuario" debajo de la búsqueda; también queda guardado si armas un favorito.
                  </Text>

                  {(moduleFilter.size > 0 || actionFilter.size > 0 || moneyOnly || estadoMaqOnly) ? (
                    <TouchableOpacity onPress={() => { setModuleFilter(new Set()); setActionFilter(new Set()); setMoneyOnly(false); setEstadoMaqOnly(false); }} style={{ alignSelf: 'flex-start' }}>
                      <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 12 }}>✕ Limpiar filtros de este menú</Text>
                    </TouchableOpacity>
                  ) : null}
                </>
              ) : null}

              {menuTab === 'agrupar' ? (
                <View>
                  <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginBottom: spacing.xs }}>AGRUPAR RESULTADOS POR</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                    <Chip label="Sin agrupar (lista)" on={groupBy === 'none'} onPress={() => setGroupBy('none')} />
                    <Chip label="📂 Módulo" on={groupBy === 'modulo'} onPress={() => setGroupBy('modulo')} />
                    <Chip label="👤 Usuario" on={groupBy === 'usuario'} onPress={() => setGroupBy('usuario')} />
                    <Chip label="📅 Día" on={groupBy === 'dia'} onPress={() => setGroupBy('dia')} />
                  </View>
                  <Text style={{ color: colors.muted, fontSize: 11, marginTop: spacing.sm }}>
                    Toca el encabezado de cada grupo en la lista para plegarlo/desplegarlo.
                  </Text>
                </View>
              ) : null}

              {menuTab === 'favoritos' ? (
                <>
                  {/* Guarda la combinación ACTUAL (texto + módulos + acciones + usuario + rango
                      + agrupación) con un nombre corto, para aplicarla luego con un toque. */}
                  <View>
                    <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginBottom: spacing.xs }}>GUARDAR FILTRO ACTUAL</Text>
                    <View style={{ flexDirection: 'row', gap: spacing.xs }}>
                      <TextInput value={favName} onChangeText={setFavName} placeholder="Nombre (ej. Eliminaciones de esta semana)" placeholderTextColor={colors.muted}
                        style={{ flex: 1, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text }} />
                      <TouchableOpacity onPress={saveFavorite} disabled={!favName.trim()} style={{ backgroundColor: favName.trim() ? colors.primary : colors.surfaceAlt, borderRadius: radius.md, paddingHorizontal: spacing.md, justifyContent: 'center', opacity: favName.trim() ? 1 : 0.5 }}>
                        <Text style={{ color: favName.trim() ? colors.primaryContrast : colors.muted, fontWeight: '800', fontSize: 12 }}>💾 Guardar</Text>
                      </TouchableOpacity>
                    </View>
                  </View>

                  {favorites.length > 0 ? (
                    <View style={{ gap: spacing.xs }}>
                      <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>GUARDADOS EN ESTE DISPOSITIVO</Text>
                      {favorites.map((f) => (
                        <View key={f.id} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm }}>
                          <TouchableOpacity onPress={() => applyFavorite(f)} style={{ flex: 1 }}>
                            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>⭐ {f.name}</Text>
                            <Text style={{ color: colors.muted, fontSize: 11 }} numberOfLines={1}>
                              {f.from === f.to ? dmy(f.from) : `${dmy(f.from)} → ${dmy(f.to)}`}
                              {f.q ? ` · "${f.q}"` : ''}
                              {f.moduleFilter.length ? ` · ${f.moduleFilter.length} módulo(s)` : ''}
                            </Text>
                          </TouchableOpacity>
                          <TouchableOpacity onPress={() => deleteFavorite(f.id)}>
                            <Text style={{ color: colors.danger, fontSize: 16 }}>🗑️</Text>
                          </TouchableOpacity>
                        </View>
                      ))}
                    </View>
                  ) : (
                    <Text style={{ color: colors.muted, fontSize: 12 }}>Todavía no guardaste ningún favorito en este dispositivo.</Text>
                  )}
                </>
              ) : null}
            </ScrollView>

            <TouchableOpacity onPress={() => setMenuOpen(false)} style={{ margin: spacing.lg, backgroundColor: colors.primary, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center' }}>
              <Text style={{ color: colors.primaryContrast, fontWeight: '800' }}>Aplicar / cerrar</Text>
            </TouchableOpacity>
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  );
}
