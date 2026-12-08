import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Platform,
  Image,
} from 'react-native';
import { supabase } from '../lib/supabase';
import { norm, cmpText, onlyDigits, onlyDecimal, corregirTexto } from '../lib/text';
import { leerNumero } from '../lib/numeros';
import { caracasParts } from '../lib/jornada';
import { spacing, radius, AppColors } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import { DateField } from './DateField';
import { ContactoEmergencia, MAX_CONTACTOS, contactosParaGuardar, leerContactos, normalizarContacto, tituloContacto, PASOS_SIN_MIGRACION, quitarColumnas } from '../lib/contactosEmergencia';
import { MAX_HABILIDADES, leerHabilidadesEmpleado, limpiarHabilidades } from '../lib/empleadosHabilidades';
import { guardarHabilidadesEmpleado } from '../lib/empleadosHabilidadesStorage';
import {
  FamiliarEmpleado,
  MAX_CARGA_FAMILIAR,
  OPCIONES_PARENTESCO_FAMILIAR,
  ParentescoCargaFamiliar,
  SexoCargaFamiliar,
  calcularEdadDesdeFecha,
  leerCargaFamiliarEmpleado,
  limpiarCargaFamiliar,
  normalizarEdadManual,
  normalizarFamiliar,
} from '../lib/empleadosCargaFamiliar';
import { guardarCargaFamiliarEmpleado } from '../lib/empleadosCargaFamiliarStorage';

/** Predicado opcional: el campo solo se muestra si devuelve true. */
type ShowIf = (values: Record<string, string>) => boolean;

export type Field =
  | { key: string; label: string; type: 'section'; showIf?: ShowIf } // encabezado de sección (no es un campo)
  /** Lista REPETIBLE de contactos de emergencia (agregar / quitar). El valor viaja en
   *  `values[key]` como JSON, y al guardar se reparte en la columna `emergency_contacts`
   *  más las tres columnas viejas con el contacto nº 1. Ver src/lib/contactosEmergencia.ts. */
  | { key: string; label: string; type: 'contactos'; required?: boolean; showIf?: ShowIf }
  /** Lista REPETIBLE de habilidades / destrezas cargadas manualmente (1 o más). */
  | { key: string; label: string; type: 'habilidades'; required?: boolean; placeholder?: string; showIf?: ShowIf }
  /** Interruptor No/Sí + lista repetible de hijos o carga familiar del trabajador. */
  | { key: string; label: string; type: 'carga_familiar'; required?: boolean; showIf?: ShowIf }
  | {
      key: string;
      label: string;
      type: 'text' | 'textarea' | 'number' | 'date';
      required?: boolean;
      placeholder?: string;
      showIf?: ShowIf;
      defaultValue?: string;
      /** Validación en vivo debajo del campo (letras rojas) que además impide guardar mientras devuelva texto. */
      inlineError?: (value: string, values: Record<string, string>) => string | null | undefined;
    } // 'textarea' = texto multilínea
  | { key: string; label: string; type: 'switch'; required?: boolean; showIf?: ShowIf; defaultValue?: boolean } // check Sí/No (booleano)
  | { key: string; label: string; type: 'select'; options: { label: string; value: string }[]; required?: boolean; showIf?: ShowIf; dropdown?: boolean; placeholder?: string }
  | {
      key: string;
      label: string;
      type: 'suggest';
      /** Tabla y columna de TEXTO de donde se leen los valores ya usados (para el desplegable). */
      table: string;
      column: string;
      required?: boolean;
      placeholder?: string;
      /** Muestra los valores como lista DESPLEGABLE buscable (se abre y se cierra),
       *  permitiendo también escribir uno nuevo. */
      dropdown?: boolean;
      showIf?: ShowIf;
    }
  | {
      key: string;
      label: string;
      type: 'lookup';
      table: string;
      labelCol: string;
      required?: boolean;
      /** Si se define, el selector es buscable y permite crear una opción nueva
       *  escribiendo su valor (se guarda en `createColumn` de la tabla). */
      createColumn?: string;
      /** Filtro de igualdad opcional para acotar las opciones (p. ej. { role: 'operador' }). */
      filter?: Record<string, string | number | boolean>;
      /** Columna booleana opcional (p. ej. 'operational') para señalar visualmente las
       *  opciones inactivas/de baja SIN ocultarlas de la lista (el historial que las
       *  referencia debe seguir siendo consultable). Si la fila tiene ese campo en
       *  false, se le agrega el sufijo " (Inactiva)" a la etiqueta mostrada. */
      activeCol?: string;
      /** Muestra el campo como lista DESPLEGABLE (se abre y se cierra) en vez de la
       *  rejilla de botones siempre visible. Ideal para pocas opciones (empresas). */
      dropdown?: boolean;
      placeholder?: string;
      showIf?: ShowIf;
      /** Valor inicial (id) al CREAR un registro nuevo — p. ej. preseleccionar el
       *  tanque del encargado logueado. Se aplica solo en creación (line ~130). */
      defaultValue?: string;
      /** Columnas extra para distinguir opciones homónimas: se agregan al label como
       *  " · valor" (p. ej. ['location','responsable'] para tanques con igual nombre). */
      subLabelCols?: string[];
    };

type Option = { label: string; value: string };

/** Etiqueta corta para botones: si el nombre trae siglas entre paréntesis
 *  (p. ej. "Ferreconstruccion 3-G (F3G)") muestra sólo las siglas ("F3G").
 *  El valor guardado no cambia (se guarda el id del registro). */
function shortLabel(label: string): string {
  const m = label.match(/\(([^)]+)\)\s*$/);
  return m ? m[1].trim() : label;
}

function todayISO() {
  // Fecha de HOY según la hora de Caracas (no la zona horaria del dispositivo).
  return caracasParts(new Date()).iso;
}

export function RecordForm({
  visible,
  title,
  table,
  fields,
  autoUserField,
  fixedValues,
  uniqueField,
  record,
  allowDelete = false,
  headerImageUrl,
  beforeSave,
  validate,
  onClose,
  onSaved,
}: {
  visible: boolean;
  title: string;
  table: string;
  fields: Field[];
  /** Columna que debe rellenarse con el id del usuario autenticado (p. ej. requested_by). */
  autoUserField?: string;
  /** Valores fijos que se guardan siempre (aunque no haya campo visible). P. ej. machinery_type. */
  fixedValues?: Record<string, any>;
  /** Evita duplicados en una o varias columnas (p. ej. serial y placa); muestra "YA EXISTE …". */
  uniqueField?: { key: string; labelCol: string; labelName?: string } | { key: string; labelCol: string; labelName?: string }[];
  /** Si se pasa un registro existente, el formulario edita (UPDATE) en vez de crear (INSERT). */
  record?: (Record<string, any> & { id: string }) | null;
  /** Muestra el botón "Eliminar" cuando se está editando un registro. */
  allowDelete?: boolean;
  /** URL de una foto (p. ej. de la máquina) que se muestra arriba del formulario. */
  headerImageUrl?: string | null;
  /** Hook para AJUSTAR el payload justo antes de guardar (INSERT/UPDATE). Recibe el
   *  payload (mutable) y los valores del formulario. Úsalo para columnas DERIVADAS
   *  (p. ej. mantener `tipo` = marca + modelo sincronizada). */
  beforeSave?: (payload: Record<string, any>, values: Record<string, string>) => void;
  /** Validación EXTRA (p. ej. "placa O serial"): devuelve un mensaje de error para
   *  ABORTAR el guardado, o null/undefined si todo está bien. Corre tras los requeridos. */
  validate?: (values: Record<string, string>) => string | null | undefined;
  onClose: () => void;
  /** Se llama tras guardar. Recibe el id del registro guardado (para resaltarlo sin saltar al inicio). */
  onSaved: (savedId?: string) => void;
}) {
  const { colors, typography } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const isEdit = !!record;
  const [values, setValues] = useState<Record<string, string>>({});
  const [lookups, setLookups] = useState<Record<string, Option[]>>({});
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [askDelete, setAskDelete] = useState(false);
  const pendingDropdownQueries = useRef<Record<string, string>>({});

  const createOrReuseLookupOption = async (
    f: Extract<Field, { type: 'lookup' }>,
    text: string
  ): Promise<Option | null> => {
    if (!f.createColumn) return null;
    const val = text.trim().toUpperCase();
    if (!val) return null;
    const col = f.createColumn as string;

    // Si ya existe en la tabla (incluso desactivada con active: false), reutilizarla/reactivarla
    // para que nunca falle por duplicado ni se pierda el cambio.
    try {
      const { data: existingRows } = await supabase
        .from(f.table)
        .select(`id, ${col}`)
        .ilike(col, val)
        .limit(1);
      if (existingRows && existingRows.length > 0) {
        const row: any = existingRows[0];
        if (f.filter && 'active' in f.filter) {
          await supabase.from(f.table).update({ active: true } as any).eq('id', row.id);
        }
        const opt: Option = { label: String(row[col] || val).toUpperCase(), value: row.id };
        setLookups((prev) => {
          const cur = prev[f.key] ?? [];
          return { ...prev, [f.key]: cur.some((o) => o.value === opt.value) ? cur : [...cur, opt] };
        });
        return opt;
      }
    } catch {}

    const { data, error: insErr } = await supabase
      .from(f.table)
      .insert({ [col]: val } as any)
      .select()
      .single();
    if (insErr || !data) return null;
    const opt: Option = { label: val, value: (data as any).id };
    setLookups((prev) => ({ ...prev, [f.key]: [...(prev[f.key] ?? []), opt] }));
    return opt;
  };

  const fieldDefaults = useMemo(() => {
    const o: Record<string, string> = {};
    fields.forEach((f) => {
      if (f.type === 'date') o[f.key] = f.defaultValue !== undefined ? f.defaultValue : todayISO();
      else if (f.type === 'contactos') o[f.key] = '[]';
      else if (f.type === 'habilidades') o[f.key] = '[]';
      else if (f.type === 'carga_familiar') o[f.key] = '[]';
      else if (f.type === 'switch') o[f.key] = f.defaultValue ? 'true' : 'false';
      else if ('defaultValue' in f && f.defaultValue) o[f.key] = f.defaultValue as string;
    });
    return o;
  }, [fields]);

  // Firma ESTABLE del conjunto de campos que cargan opciones (lookup/suggest). Sirve
  // para saber cuándo hay que RECARGAR las opciones: si el formulario cambia de campos
  // en caliente —p. ej. un vehículo pasa de básico a ficha completa cuando resuelve el
  // probe `vehFicha`, apareciendo "Empresa supervisora"— la firma cambia y el efecto de
  // abajo vuelve a consultar. Antes las opciones solo se cargaban al abrir (deps
  // [visible, record]) y esos campos nuevos quedaban con el desplegable VACÍO.
  const optionsSig = fields
    .filter((f) => f.type === 'lookup' || f.type === 'suggest')
    .map((f: any) => `${f.type}:${f.key}:${f.table}:${f.column ?? f.labelCol ?? ''}:${JSON.stringify(f.filter ?? '')}`)
    .join('|');

  useEffect(() => {
    if (!visible) return;
    if (record) {
      // Modo edición: pre-rellenar con los valores existentes (como texto).
      const pre: Record<string, string> = {};
      fields.forEach((f) => {
        // Los contactos NO son texto: se leen con su propia regla (que ademas
        // reconstruye el contacto nº 1 de los empleados viejos) y viajan como JSON.
        if (f.type === 'contactos') { pre[f.key] = JSON.stringify(leerContactos(record as any)); return; }
        if (f.type === 'habilidades') { pre[f.key] = JSON.stringify(leerHabilidadesEmpleado(record as any)); return; }
        if (f.type === 'carga_familiar') { pre[f.key] = JSON.stringify(leerCargaFamiliarEmpleado(record as any)); return; }
        const v = record[f.key];
        if (v !== null && v !== undefined) pre[f.key] = String(v);
      });
      setValues(pre);
    } else {
      setValues({ ...fieldDefaults });
    }
    pendingDropdownQueries.current = {};
    setError(null);
    setAskDelete(false);
  }, [visible, record]);

  // Carga las opciones de los campos lookup y las sugerencias de los "suggest". En su
  // propio efecto y con `optionsSig` en las deps para que se RECARGUE cuando cambia el
  // conjunto de campos (ficha básica → completa), no solo al abrir el formulario.
  useEffect(() => {
    if (!visible) return;
    fields.forEach(async (f) => {
      if (f.type === 'lookup') {
        // Columnas extra para DISTINGUIR opciones con el mismo nombre (p. ej. dos tanques
        // "TANQUE DE COMBUSTIBLE"): se agregan al label como " · valor" (ubicación,
        // responsable…). Solo se muestran las que tengan valor.
        const subCols = f.subLabelCols ?? (f.table === 'machinery' ? ['plate', 'serial', 'identifier'] : f.table === 'vehicles' ? ['name', 'serial', 'identifier'] : []);
        const queryCols = Array.from(
          new Set(
            [
              f.activeCol,
              ...subCols,
              ...(f.table === 'machinery' ? ['plate', 'serial', 'identifier'] : []),
              ...(f.table === 'vehicles' ? ['name', 'serial', 'identifier'] : []),
            ].filter(Boolean)
          )
        ).join(', ');
        let qb: any = supabase.from(f.table).select(`id, ${f.labelCol}${queryCols ? `, ${queryCols}` : ''}`);
        if (f.filter) Object.entries(f.filter).forEach(([col, val]) => { qb = qb.eq(col, val); });
        const { data } = await qb;
        const activeCol = f.activeCol;
        setLookups((prev) => ({
          ...prev,
          [f.key]: (data ?? [])
            .filter((r: any) => !String(r[f.labelCol] ?? '').startsWith('__'))
            .map((r: any) => {
              const subItems = subCols
                .map((c) => {
                  const val = String(r[c] ?? '').trim();
                  if (!val) return '';
                  if (c === 'plate' || c === 'placa') return `🚗 Placa: ${val}`;
                  if (c === 'serial') return `🔢 Serial: ${val}`;
                  if (c === 'identifier') return `🔢 ID: ${val}`;
                  return val;
                })
                .filter(Boolean);
              if (f.table === 'machinery' && !subItems.some((s) => s.includes('Placa'))) {
                const p = String(r.plate ?? '').trim();
                subItems.push(p ? `🚗 Placa: ${p}` : '🚗 Placa: S/P');
              }
              if (f.table === 'machinery' && !subItems.some((s) => s.includes('Serial') || s.includes('ID:'))) {
                const sn = String(r.serial || r.identifier || '').trim();
                if (sn) subItems.push(`🔢 Serial: ${sn}`);
              }
              const sub = subItems.join(' · ');
              const base = String(r[f.labelCol]);
              const withSub = sub ? `${base} · ${sub}` : base;
              return {
                label: activeCol && r[activeCol] === false ? `${withSub} (Inactiva)` : withSub,
                value: r.id,
              };
            })
            .sort((a: any, b: any) => cmpText(a.label, b.label)),
        }));
      } else if (f.type === 'suggest') {
        const { data } = await supabase.from(f.table).select(f.column);
        // Valores distintos (MAYÚS, sin espacios extra), ordenados alfabéticamente.
        const set = new Map<string, string>();
        (data ?? []).forEach((r: any) => {
          const v = String(r[f.column] ?? '').trim();
          if (v) set.set(v.toUpperCase(), v.toUpperCase());
        });
        const opts = Array.from(set.values()).sort(cmpText).map((v) => ({ label: v, value: v }));
        setLookups((prev) => ({ ...prev, [f.key]: opts }));
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, optionsSig]);

  const set = (k: string, v: string) => setValues((p) => ({ ...p, [k]: v }));

  // Campos visibles según el estado actual (p. ej. vehículo vs maquinaria).
  const visibleFields = fields.filter((f) => !f.showIf || f.showIf(values));

  const submit = async () => {
    setError(null);
    // Si el usuario escribió un texto (ej. "CDT QUINCENAL") en el buscador de un DropdownSelect
    // y tocó directamente "Guardar" sin pulsar "➕ Agregar", lo resolvemos automáticamente aquí
    // para que nunca se pierda lo que escribió.
    const effectiveValues: Record<string, string> = { ...values };
    for (const f of visibleFields) {
      const pendingText = (pendingDropdownQueries.current[f.key] ?? '').trim();
      if (!pendingText) continue;
      if (f.type === 'lookup' && f.dropdown && f.createColumn) {
        const opts = lookups[f.key] ?? [];
        const qNorm = norm(pendingText);
        const exact = opts.find((o) => norm(o.label) === qNorm);
        if (exact) {
          effectiveValues[f.key] = exact.value;
        } else {
          const created = await createOrReuseLookupOption(f, pendingText);
          if (created) {
            effectiveValues[f.key] = created.value;
          }
        }
        pendingDropdownQueries.current[f.key] = '';
      } else if (f.type === 'suggest' && f.dropdown) {
        effectiveValues[f.key] = pendingText.toUpperCase();
        pendingDropdownQueries.current[f.key] = '';
      }
    }
    setValues(effectiveValues);

    // Validación de requeridos (solo campos visibles)
    for (const f of visibleFields) {
      if (f.type === 'section') continue;
      if (f.type === 'contactos') {
        // Para una LISTA, "obligatorio" es que haya al menos uno con datos. El valor
        // por defecto es '[]', que como texto es truthy y pasaria la prueba de abajo.
        if (f.required && !contactosParaGuardar(JSON.parse(effectiveValues[f.key] || '[]')).emergency_contacts.length) {
          setError('Agrega al menos un contacto de emergencia.');
          return;
        }
        continue;
      }
      if (f.type === 'habilidades') {
        if (f.required && !limpiarHabilidades(effectiveValues[f.key] || '[]').length) {
          setError('Agrega al menos una habilidad.');
          return;
        }
        continue;
      }
      if (f.type === 'carga_familiar') {
        if (f.required && !limpiarCargaFamiliar(effectiveValues[f.key] || '[]').length) {
          setError('Agrega al menos un hijo(a) o familiar.');
          return;
        }
        continue;
      }
      if (f.required && !effectiveValues[f.key]) {
        setError(`El campo "${f.label}" es obligatorio.`);
        return;
      }
      if ('inlineError' in f && typeof f.inlineError === 'function') {
        const inlineMsg = f.inlineError(effectiveValues[f.key] ?? '', effectiveValues);
        if (inlineMsg) {
          setError(inlineMsg);
          return;
        }
      }
    }
    // Validación EXTRA de grupo (p. ej. "placa O serial", "marca O modelo").
    if (validate) {
      const msg = validate(effectiveValues);
      if (msg) { setError(msg); return; }
    }
    const payload: Record<string, any> = {};
    visibleFields.forEach((f) => {
      const raw = effectiveValues[f.key];
      if (raw === undefined) return;
      if (f.type === 'contactos') {
        let lista: any = [];
        try { lista = JSON.parse(raw || '[]'); } catch { lista = []; }
        Object.assign(payload, contactosParaGuardar(lista));
        return;
      }
      if (f.type === 'habilidades') {
        // Las habilidades se guardan tras confirmar el id en guardarHabilidadesEmpleado()
        return;
      }
      if (f.type === 'carga_familiar') {
        // La carga familiar se guarda tras confirmar el id en guardarCargaFamiliarEmpleado()
        return;
      }
      if (raw === '') {
        // Al editar, un campo que se deja en blanco debe vaciarse (null),
        // no conservar el valor anterior. Al crear, simplemente se omite.
        if (isEdit) payload[f.key] = null;
        return;
      }
      // Corrección ortográfica interna del texto libre (referencia, sector,
      // parroquia, encargado…). NO se toca serial/placa/código/identificador ni
      // correos/URLs/cuentas (se dañarían); ahí se guarda tal cual.
      const noFix = /serial|plate|placa|code|identif|mail|correo|url|http|account|cuenta|cedula|cédula/i.test(f.key);
      const esTextoLibre = (f.type === 'text' || f.type === 'textarea' || f.type === 'suggest') && !noFix;
      payload[f.key] = f.type === 'number' ? leerNumero(raw) : f.type === 'switch' ? raw === 'true' : esTextoLibre ? corregirTexto(raw) : raw;
    });

    // Campos que quedaron OCULTOS por `showIf` con el estado actual (p. ej.
    // `machinery_id` cuando `type` pasó de 'maquina' a 'area'): al editar, se
    // limpian a null en vez de conservar el valor anterior huérfano. Al crear,
    // simplemente no se envían (ya quedan fuera de `visibleFields`).
    if (isEdit) {
      fields.forEach((f) => {
        if (f.type === 'section') return;
        if (f.showIf && !f.showIf(values)) payload[f.key] = null;
      });
    }

    if (fixedValues) Object.assign(payload, fixedValues);

    // Hook de columnas DERIVADAS (p. ej. tipo = marca + modelo) justo antes de guardar.
    if (beforeSave) beforeSave(payload, values);

    // Validar unicidad (p. ej. serial y placa): "YA EXISTE …".
    const uniqueChecks = Array.isArray(uniqueField) ? uniqueField : uniqueField ? [uniqueField] : [];
    for (const uf of uniqueChecks) {
      if (payload[uf.key] == null || String(payload[uf.key]).trim() === '') continue;
      let q = supabase
        .from(table)
        .select(`id, ${uf.labelCol}`)
        .ilike(uf.key, String(payload[uf.key]).trim());
      if (isEdit) q = q.neq('id', record!.id);
      const { data: dup } = await q.limit(1);
      if (dup && dup.length > 0) {
        const nombre = uf.labelName ?? uf.key;
        setError(`YA EXISTE: "${(dup[0] as any)[uf.labelCol]}" con ese ${nombre}.`);
        return;
      }
    }

    if (autoUserField && !isEdit) {
      const { data } = await supabase.auth.getUser();
      if (data.user) payload[autoUserField] = data.user.id;
    }

    setSaving(true);
    let savedId: string | undefined = isEdit ? record!.id : undefined;
    let error;
    // Si a la base le falta alguna columna que llego por migracion (p. ej.
    // `emergency_contacts`, de supabase/empleados_varios_contactos_emergencia.sql),
    // se reintenta SIN ella en vez de perder el guardado entero. Lo que se pierde es
    // solo esa columna; el resto de la ficha se guarda igual.
    let fila: Record<string, any> = payload;
    const guardar = async () => {
      if (isEdit) return (await supabase.from(table).update(fila).eq('id', record!.id)).error;
      const res = await supabase.from(table).insert(fila).select('id').single();
      savedId = (res.data as any)?.id ?? savedId;
      return res.error;
    };
    error = await guardar();
    for (const paso of PASOS_SIN_MIGRACION) {
      if (!error || !paso.columnas.some((c) => c in fila) || !paso.detecta.test(error.message)) break;
      fila = quitarColumnas(fila, paso.columnas);
      error = await guardar();
    }
    if (!error && savedId) {
      for (const f of visibleFields) {
        if (f.type === 'habilidades') {
          const habs = limpiarHabilidades(effectiveValues[f.key] || '[]');
          await guardarHabilidadesEmpleado(savedId, habs);
        } else if (f.type === 'carga_familiar') {
          const listaFam = limpiarCargaFamiliar(effectiveValues[f.key] || '[]');
          await guardarCargaFamiliarEmpleado(savedId, listaFam);
        }
      }
    }
    setSaving(false);
    if (error) {
      // La BD rechazó un duplicado (índice único, p. ej. serial/placa). Mensaje claro.
      if ((error as any).code === '23505' || /duplicate key|unique/i.test(error.message)) {
        const campo = /serial/i.test(error.message) ? 'serial' : /plate|placa/i.test(error.message) ? 'placa' : 'serial o placa';
        setError(`YA EXISTE otra máquina con ese ${campo}. No se permiten duplicados.`);
      } else {
        setError(error.message);
      }
      return;
    }
    onSaved(savedId);
    onClose();
  };

  const remove = async () => {
    if (!record) return;
    setAskDelete(false);
    setError(null);
    setDeleting(true);
    const { error } = await supabase.from(table).delete().eq('id', record.id);
    setDeleting(false);
    if (error) {
      const fk = error.code === '23503' || error.message.toLowerCase().includes('foreign key');
      setError(
        fk
          ? 'No se puede eliminar: tiene movimientos o registros asociados (ingresos, consumos o traslados).'
          : error.message
      );
      return;
    }
    onSaved();
    onClose();
  };

  const removeWithoutRestoringTank = async () => {
    if (!record || table !== 'dispatches') return;
    setAskDelete(false);
    setError(null);
    setDeleting(true);
    const prevDriver = String(record.driver_operator ?? '')
      .replace(/\[AJUSTE_TANQUE_OCULTO\]\s*/g, '')
      .trim();
    const { error } = await supabase
      .from('dispatches')
      .update({
        driver_operator: `[AJUSTE_TANQUE_OCULTO] ${prevDriver || 'Consumo eliminado sin reponer al tanque'}`,
      })
      .eq('id', record.id);
    setDeleting(false);
    if (error) {
      setError(error.message);
      return;
    }
    onSaved();
    onClose();
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Text style={[typography.title, { marginBottom: spacing.md }]}>{title}</Text>
          {isEdit && headerImageUrl ? (
            // Foto de la máquina COMPLETA (sin recortar). En WEB, la RN Image con
            // aspectRatio recortaba la imagen; usamos <img> con object-fit: contain
            // y una altura fija para que siempre se vea entera (con letterbox si hace falta).
            Platform.OS === 'web' ? (
              React.createElement('img', {
                src: headerImageUrl,
                style: {
                  width: '100%', maxWidth: 420, height: 240, objectFit: 'contain',
                  alignSelf: 'center', display: 'block', margin: '0 auto',
                  borderRadius: radius.md, marginBottom: spacing.md, backgroundColor: colors.surfaceAlt,
                },
              })
            ) : (
              <Image
                source={{ uri: headerImageUrl }}
                style={{ width: '100%', maxWidth: 420, height: 240, alignSelf: 'center', borderRadius: radius.md, marginBottom: spacing.md, backgroundColor: colors.surfaceAlt }}
                resizeMode="contain"
              />
            )
          ) : null}
          <ScrollView style={{ maxHeight: 420 }} contentContainerStyle={{ gap: spacing.sm }}>
            {visibleFields.map((f) => (
              f.type === 'section' ? (
                <Text key={f.key} style={{ color: colors.text, fontWeight: '800', fontSize: 14, marginTop: spacing.sm, marginBottom: 2 }}>
                  {f.label}
                </Text>
              ) : (
              <View key={f.key} style={{ gap: 4 }}>
                <Text style={typography.muted}>
                  {f.label}
                  {f.required ? ' *' : ''}
                </Text>
                {f.type === 'select' && f.dropdown ? (
                  <DropdownSelect options={f.options} value={values[f.key]} onChange={(v) => set(f.key, v)} placeholder={f.placeholder ?? 'Seleccionar…'} clearLabel="— Sin seleccionar" />
                ) : f.type === 'select' ? (
                  <ChipSelect options={f.options} value={values[f.key]} onChange={(v) => set(f.key, v)} />
                ) : f.type === 'suggest' && f.dropdown ? (
                  <DropdownSelect
                    options={lookups[f.key] ?? []}
                    value={values[f.key]}
                    onChange={(v) => set(f.key, v)}
                    placeholder={f.placeholder ?? 'Seleccionar…'}
                    clearLabel="— Sin seleccionar"
                    allowCustom
                    onPendingQueryChange={(qTxt) => {
                      pendingDropdownQueries.current[f.key] = qTxt;
                    }}
                  />
                ) : f.type === 'suggest' ? (
                  <SuggestSelect options={lookups[f.key] ?? []} value={values[f.key] ?? ''} onChange={(v) => set(f.key, v)} placeholder={f.placeholder} />
                ) : f.type === 'date' ? (
                  <DateField value={values[f.key] ?? ''} onChange={(v) => set(f.key, v)} />
                ) : f.type === 'lookup' && f.dropdown ? (
                  <DropdownSelect
                    options={lookups[f.key] ?? []}
                    value={values[f.key]}
                    onChange={(v) => set(f.key, v)}
                    placeholder={f.placeholder ?? 'Seleccionar…'}
                    // Requerido → sin opción "vaciar" (obliga a elegir/crear uno).
                    clearLabel={f.required ? undefined : '— Sin empresa (general)'}
                    // Con `createColumn` el desplegable es BUSCABLE y permite AGREGAR uno
                    // nuevo (crea la fila en la tabla y usa su id) si no existe todavía.
                    allowCustom={!!f.createColumn}
                    onPendingQueryChange={(qTxt) => {
                      pendingDropdownQueries.current[f.key] = qTxt;
                    }}
                    onCreate={f.createColumn ? (text: string) => createOrReuseLookupOption(f, text) : undefined}
                  />
                ) : f.type === 'lookup' ? (
                  <SearchSelect
                    options={lookups[f.key] ?? []}
                    value={values[f.key]}
                    onChange={(v) => set(f.key, v)}
                    table={f.table}
                    createColumn={f.createColumn}
                    onCreated={(opt) =>
                      setLookups((prev) => ({ ...prev, [f.key]: [...(prev[f.key] ?? []), opt] }))
                    }
                  />
                ) : f.type === 'contactos' ? (
                  <ContactosField
                    value={values[f.key] ?? '[]'}
                    onChange={(v) => set(f.key, v)}
                    colors={colors}
                    typography={typography}
                    styles={styles}
                  />
                ) : f.type === 'habilidades' ? (
                  <HabilidadesField
                    value={values[f.key] ?? '[]'}
                    onChange={(v) => set(f.key, v)}
                    placeholder={f.placeholder}
                    colors={colors}
                    styles={styles}
                  />
                ) : f.type === 'carga_familiar' ? (
                  <CargaFamiliarField
                    value={values[f.key] ?? '[]'}
                    onChange={(v) => set(f.key, v)}
                    colors={colors}
                    typography={typography}
                    styles={styles}
                  />
                ) : f.type === 'switch' ? (
                  <TouchableOpacity onPress={() => set(f.key, values[f.key] === 'true' ? 'false' : 'true')} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, paddingVertical: 4 }}>
                    <View style={{ width: 26, height: 26, borderRadius: 6, borderWidth: 2, borderColor: values[f.key] === 'true' ? colors.primary : colors.border, backgroundColor: values[f.key] === 'true' ? colors.primary : 'transparent', alignItems: 'center', justifyContent: 'center' }}>
                      {values[f.key] === 'true' ? <Text style={{ color: colors.primaryContrast, fontWeight: '900', fontSize: 15 }}>✓</Text> : null}
                    </View>
                    <Text style={{ color: colors.text, fontWeight: '700' }}>{values[f.key] === 'true' ? 'Sí' : 'No'}</Text>
                  </TouchableOpacity>
                ) : (
                  (() => {
                    const inlineMsg = 'inlineError' in f && typeof f.inlineError === 'function'
                      ? f.inlineError(values[f.key] ?? '', values)
                      : null;
                    return (
                      <>
                        <TextInput
                          style={[
                            f.type === 'textarea' ? [styles.input, styles.textarea] : styles.input,
                            inlineMsg ? { borderColor: colors.danger, borderWidth: 1.5 } : null,
                          ]}
                          value={values[f.key] ?? ''}
                          // Un 'textarea' es multilínea (varias líneas de texto libre, p. ej.
                          // la descripción del trabajo); el resto es de una sola línea.
                          multiline={f.type === 'textarea'}
                          numberOfLines={f.type === 'textarea' ? 4 : undefined}
                          textAlignVertical={f.type === 'textarea' ? 'top' : undefined}
                          // Los campos de cédula solo aceptan dígitos; los numéricos (dinero,
                          // horas, litros…) solo un decimal. El resto del texto se guarda en
                          // MAYÚSCULA, salvo correos/URLs que se dañarían si se transforman.
                          onChangeText={(t) => {
                            if (/cedula|cédula/i.test(f.key)) { set(f.key, onlyDigits(t)); return; }
                            if (f.type === 'number') { set(f.key, onlyDecimal(t)); return; }
                            // Texto → MAYÚSCULA, salvo correos/URLs y N° de cuenta (se dañarían).
                            const upper = (f.type === 'text' || f.type === 'textarea') && !/mail|correo|url|http|account|cuenta/i.test(f.key);
                            set(f.key, upper ? t.toUpperCase() : t);
                          }}
                          placeholder={('placeholder' in f && f.placeholder) || ''}
                          placeholderTextColor={colors.muted}
                          // 01-nov-2026: 'decimal-pad' — en iPhone 'numeric' no trae punto ni coma.
                          keyboardType={f.type === 'number' ? 'decimal-pad' : /cedula|cédula/i.test(f.key) ? 'numeric' : 'default'}
                          inputMode={f.type === 'number' ? 'decimal' : /cedula|cédula/i.test(f.key) ? 'numeric' : undefined}
                          autoCapitalize={(f.type === 'text' || f.type === 'textarea') && !/cedula|cédula|mail|correo|url|http|account|cuenta/i.test(f.key) ? 'characters' : 'none'}
                        />
                        {inlineMsg ? (
                          <Text style={{ color: colors.danger, fontSize: 12, fontWeight: '700', marginTop: 4 }}>
                            ⚠️ {inlineMsg}
                          </Text>
                        ) : null}
                      </>
                    );
                  })()
                )}
              </View>
              )
            ))}
          </ScrollView>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md }}>
            <TouchableOpacity style={[styles.btn, styles.btnGhost]} onPress={onClose}>
              <Text style={{ color: colors.text, fontWeight: '600' }}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.btn, styles.btnPrimary]} onPress={submit} disabled={saving}>
              <Text style={{ color: colors.primaryContrast, fontWeight: '700' }}>
                {saving ? 'Guardando…' : 'Guardar'}
              </Text>
            </TouchableOpacity>
          </View>

          {isEdit && allowDelete ? (
            <TouchableOpacity style={styles.btnDelete} onPress={() => setAskDelete(true)} disabled={deleting}>
              <Text style={{ color: colors.danger, fontWeight: '700' }}>
                {deleting ? 'Eliminando…' : '🗑️ Eliminar'}
              </Text>
            </TouchableOpacity>
          ) : null}

          {askDelete ? (
            <View style={styles.confirmOverlay}>
              <View style={styles.confirmBox}>
                <Text style={[typography.title, { marginBottom: spacing.sm, textAlign: 'center' }]}>
                  Eliminar
                </Text>
                <Text style={{ color: colors.text, textAlign: 'center', marginBottom: spacing.md }}>
                  {table === 'dispatches'
                    ? '¿Cómo desea eliminar este registro de combustible?'
                    : '¿Desea eliminar este registro? Esta acción no se puede deshacer.'}
                </Text>
                {table === 'dispatches' ? (
                  <View style={{ gap: spacing.xs }}>
                    <TouchableOpacity
                      style={[styles.btn, { backgroundColor: colors.danger, paddingVertical: 11 }]}
                      onPress={removeWithoutRestoringTank}
                      disabled={deleting}
                    >
                      <Text style={{ color: '#fff', fontWeight: '800', textAlign: 'center', fontSize: 13 }}>
                        {deleting ? 'Procesando…' : '🔒 Eliminar SIN reponer en el tanque'}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.btn, { backgroundColor: colors.primary, paddingVertical: 11 }]}
                      onPress={remove}
                      disabled={deleting}
                    >
                      <Text style={{ color: colors.primaryContrast, fontWeight: '800', textAlign: 'center', fontSize: 13 }}>
                        {deleting ? 'Procesando…' : '🔄 Eliminar y reponer litros al tanque'}
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.btn, styles.btnGhost]}
                      onPress={() => setAskDelete(false)}
                      disabled={deleting}
                    >
                      <Text style={{ color: colors.text, fontWeight: '600' }}>Cancelar</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                    <TouchableOpacity
                      style={[styles.btn, styles.btnGhost]}
                      onPress={() => setAskDelete(false)}
                      disabled={deleting}
                    >
                      <Text style={{ color: colors.text, fontWeight: '600' }}>Cancelar</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      style={[styles.btn, { backgroundColor: colors.danger }]}
                      onPress={remove}
                      disabled={deleting}
                    >
                      <Text style={{ color: '#fff', fontWeight: '700' }}>
                        {deleting ? 'Eliminando…' : 'Aceptar'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}

/** Selector buscable con opción de crear una entrada nueva en el catálogo. */
function SearchSelect({
  options,
  value,
  onChange,
  table,
  createColumn,
  onCreated,
}: {
  options: Option[];
  value?: string;
  onChange: (v: string) => void;
  table: string;
  createColumn?: string;
  onCreated: (opt: Option) => void;
}) {
  const { colors, typography } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);

  const q = norm(query.trim());
  const filtered = q ? options.filter((o) => norm(o.label).includes(q)) : options;
  const exactExists = options.some((o) => norm(o.label) === q);
  // El buscador aparece siempre en maquinaria/vehículos o si hay muchas opciones / creación.
  const showSearch = !!createColumn || table === 'machinery' || table === 'vehicles' || options.length > 8;

  const create = async () => {
    if (!createColumn || !query.trim()) return;
    setCreating(true);
    const val = query.trim().toUpperCase(); // los nombres nuevos se guardan en MAYÚSCULA
    const { data, error } = await supabase
      .from(table)
      .insert({ [createColumn]: val } as any)
      .select()
      .single();
    setCreating(false);
    if (error || !data) return;
    const opt = { label: val, value: (data as any).id };
    onCreated(opt);
    onChange(opt.value);
    setQuery('');
  };

  return (
    <View style={{ gap: spacing.xs }}>
      {showSearch ? (
        <TextInput
          style={styles.input}
          value={query}
          onChangeText={setQuery}
          placeholder="Buscar…"
          placeholderTextColor={colors.muted}
          autoCapitalize="characters"
        />
      ) : null}
      {filtered.length === 0 && q ? (
        <Text style={typography.muted}>Sin resultados para "{query.trim()}".</Text>
      ) : filtered.length === 0 ? null : filtered.length <= 4 ? (
        // Pocas opciones: se ven centradas/naturales, sin necesidad de scroll.
        <View style={styles.ssGridWrap}>
          {filtered.map((o) => (
            <SearchSelectChip
              key={o.value}
              option={o}
              active={o.value === value}
              colors={colors}
              styles={styles}
              onPress={onChange}
            />
          ))}
        </View>
      ) : (
        // Carrusel horizontal: tarjetas espaciadas, se recorren con scroll.
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.ssGridScroll}
          contentContainerStyle={styles.ssGridScrollContent}
        >
          {filtered.slice(0, 30).map((o) => (
            <SearchSelectChip
              key={o.value}
              option={o}
              active={o.value === value}
              colors={colors}
              styles={styles}
              onPress={onChange}
            />
          ))}
        </ScrollView>
      )}
      {createColumn && query.trim() && !exactExists ? (
        <TouchableOpacity onPress={create} disabled={creating} style={styles.createBtn}>
          <Text style={{ color: colors.primary, fontWeight: '700' }}>
            {creating ? 'Agregando…' : `+ Agregar "${query.trim()}"`}
          </Text>
        </TouchableOpacity>
      ) : null}
      {!options.length ? <Text style={typography.muted}>Escribe para crear el primero.</Text> : null}
    </View>
  );
}

/** Tarjeta/chip individual de `SearchSelect`, compartida entre el modo
 *  "pocas opciones" (envuelve en fila) y el carrusel horizontal. */
function SearchSelectChip({
  option,
  active,
  colors,
  styles,
  onPress,
}: {
  option: Option;
  active: boolean;
  colors: AppColors;
  styles: ReturnType<typeof makeStyles>;
  onPress: (v: string) => void;
}) {
  const raw = option.label || '';
  const parts = raw.split(' · ');
  const mainTitle = parts[0] || '';
  const details = parts.slice(1).join(' · ');

  return (
    <TouchableOpacity
      onPress={() => onPress(option.value)}
      style={[styles.ssChip, active && styles.ssChipActive]}
    >
      <Text
        numberOfLines={2}
        style={{
          color: active ? colors.primaryContrast : colors.text,
          fontSize: 13,
          fontWeight: '800',
          textAlign: 'center',
        }}
      >
        {mainTitle}
      </Text>
      {details ? (
        <Text
          numberOfLines={2}
          style={{
            color: active ? colors.primaryContrast : colors.muted,
            fontSize: 11,
            fontWeight: '700',
            textAlign: 'center',
            marginTop: 3,
            opacity: active ? 0.95 : 1,
          }}
        >
          {details}
        </Text>
      ) : null}
    </TouchableOpacity>
  );
}

/** Lista DESPLEGABLE (toggle) y BUSCABLE: muestra el valor elegido; al tocar se
 *  abre la lista (con buscador si hay muchas opciones) y al elegir una se cierra
 *  sola. Al tocar de nuevo se oculta. `clearLabel` agrega una opción para vaciar. */
function DropdownSelect({
  options,
  value,
  onChange,
  placeholder = 'Seleccionar…',
  clearLabel,
  allowCustom = false,
  onCreate,
  onPendingQueryChange,
}: {
  options: Option[];
  value?: string;
  onChange: (v: string) => void;
  placeholder?: string;
  clearLabel?: string;
  /** Permite escribir un valor NUEVO (no listado) desde el buscador. */
  allowCustom?: boolean;
  /** Si se define, "➕ Agregar" CREA la fila (p. ej. un proveedor nuevo) y devuelve su
   *  opción {label,value:id}; el valor elegido es ese id (no el texto). Para lookups. */
  onCreate?: (text: string) => Promise<Option | null>;
  /** Notifica al formulario si el usuario dejó texto escrito sin confirmar en el buscador. */
  onPendingQueryChange?: (q: string) => void;
}) {
  const { colors } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState('');
  // Con allowCustom el valor puede no estar en la lista (texto libre): se muestra tal cual.
  const selected = options.find((o) => o.value === value) ?? (allowCustom && value ? { label: value, value } : undefined);
  const q = norm(query.trim());
  const filtered = q ? options.filter((o) => norm(o.label).includes(q)) : options;
  const showSearch = allowCustom || options.length > 6;
  // Valor nuevo SIEMPRE en MAYÚSCULA (unifica may/min). Solo se puede AGREGAR si no
  // existe ya uno igual (sin importar mayúsculas/acentos) → evita duplicados.
  const customValue = query.trim().toUpperCase();
  const exactOption = q ? options.find((o) => norm(o.label) === q) : undefined;
  const exists = !!exactOption;
  const canAddCustom = allowCustom && query.trim().length > 0 && !exists;

  const updateQuery = (nextQ: string) => {
    setQuery(nextQ);
    onPendingQueryChange?.(nextQ);
  };

  const close = () => {
    setOpen(false);
    setQuery('');
    onPendingQueryChange?.('');
  };

  const handleCreateOrSelectCustom = async () => {
    if (!customValue) return;
    if (exactOption) {
      onChange(exactOption.value);
      close();
      return;
    }
    if (onCreate) {
      setCreating(true);
      const opt = await onCreate(customValue);
      setCreating(false);
      if (opt) {
        onChange(opt.value);
        close();
      }
      return;
    }
    onChange(customValue);
    close();
  };

  return (
    <View>
      <TouchableOpacity
        onPress={() => (open ? close() : setOpen(true))}
        activeOpacity={0.8}
        style={[styles.input, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}
      >
        <Text style={{ color: selected ? colors.text : colors.muted, fontSize: 15, flex: 1 }} numberOfLines={1}>
          {selected ? selected.label : placeholder}
        </Text>
        <Text style={{ color: colors.primary, fontWeight: '800', marginLeft: spacing.sm }}>{open ? '▲' : '▼'}</Text>
      </TouchableOpacity>

      {open ? (
        <View style={{ borderWidth: 1, borderColor: colors.border, borderTopWidth: 0, borderBottomLeftRadius: radius.md, borderBottomRightRadius: radius.md, maxHeight: 300, overflow: 'hidden' }}>
          {showSearch ? (
            <TextInput
              value={query}
              onChangeText={updateQuery}
              onSubmitEditing={() => {
                if (exactOption) {
                  onChange(exactOption.value);
                  close();
                } else if (canAddCustom) {
                  handleCreateOrSelectCustom();
                } else if (filtered.length === 1) {
                  onChange(filtered[0].value);
                  close();
                }
              }}
              placeholder="🔎 Buscar o escribir nombre nuevo…"
              placeholderTextColor={colors.muted}
              autoFocus
              style={{ padding: spacing.sm, color: colors.text, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface }}
            />
          ) : null}
          <ScrollView keyboardShouldPersistTaps="handled" nestedScrollEnabled>
            {clearLabel ? (
              <TouchableOpacity onPress={() => { onChange(''); close(); }} style={{ paddingVertical: 10, paddingHorizontal: spacing.md, borderTopWidth: 1, borderTopColor: colors.border }}>
                <Text style={{ color: colors.muted, fontSize: 14, fontStyle: 'italic' }}>{clearLabel}</Text>
              </TouchableOpacity>
            ) : null}
            {canAddCustom ? (
              <TouchableOpacity
                disabled={creating}
                onPress={handleCreateOrSelectCustom}
                style={{ paddingVertical: 10, paddingHorizontal: spacing.md, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surfaceAlt }}
              >
                <Text style={{ color: colors.primary, fontSize: 14, fontWeight: '800' }}>{creating ? 'Agregando…' : `➕ Agregar y asignar «${customValue}»`}</Text>
              </TouchableOpacity>
            ) : null}
            {allowCustom && query.trim().length > 0 && exactOption ? (
              <TouchableOpacity
                onPress={() => {
                  onChange(exactOption.value);
                  close();
                }}
                style={{ paddingVertical: 10, paddingHorizontal: spacing.md, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.surfaceAlt }}
              >
                <Text style={{ color: colors.primary, fontSize: 13, fontWeight: '800' }}>
                  ✓ Seleccionar «{exactOption.label}»
                </Text>
              </TouchableOpacity>
            ) : null}
            {filtered.map((o) => {
              const active = o.value === value;
              return (
                <TouchableOpacity
                  key={o.value}
                  onPress={() => { onChange(o.value); close(); }}
                  style={{ paddingVertical: 10, paddingHorizontal: spacing.md, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: active ? colors.primary : 'transparent' }}
                >
                  <Text style={{ color: active ? colors.primaryContrast : colors.text, fontSize: 14, fontWeight: active ? '800' : '500' }}>{o.label}</Text>
                </TouchableOpacity>
              );
            })}
            {filtered.length === 0 ? <Text style={{ color: colors.muted, padding: spacing.md, fontSize: 13 }}>Sin resultados.</Text> : null}
          </ScrollView>
        </View>
      ) : null}
    </View>
  );
}

/** Campo de texto con desplegable de valores ya usados (reutilizables) y opción de escribir uno nuevo.
 *  El valor guardado es el TEXTO (no un id), pensado para columnas de texto como `clasificacion`. */
function SuggestSelect({
  options,
  value,
  onChange,
  placeholder,
}: {
  options: Option[];
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  const { colors, typography } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  const q = norm((value ?? '').trim());
  // Al escribir, filtra las sugerencias; si el campo está vacío las muestra todas.
  const filtered = q ? options.filter((o) => norm(o.label).includes(q)) : options;
  const exactExists = options.some((o) => norm(o.label) === q);
  return (
    <View style={{ gap: spacing.xs }}>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={(t) => onChange(t.toUpperCase())}
        placeholder={placeholder || 'Escribe o elige una…'}
        placeholderTextColor={colors.muted}
        autoCapitalize="characters"
      />
      {filtered.length > 0 ? (
        <View style={styles.grid}>
          {filtered.slice(0, 30).map((o) => {
            const active = norm(o.label) === q;
            return (
              <TouchableOpacity key={o.value} onPress={() => onChange(o.label)} style={[styles.gridBtn, active && styles.gridBtnActive]}>
                <Text numberOfLines={2} style={{ color: active ? colors.primaryContrast : colors.text, fontSize: 14, fontWeight: '600', textAlign: 'center' }}>
                  {o.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      ) : null}
      {q && !exactExists ? (
        <Text style={[typography.muted, { fontSize: 12 }]}>Se guardará como nueva: “{value.trim()}”.</Text>
      ) : null}
    </View>
  );
}

function ChipSelect({
  options,
  value,
  onChange,
}: {
  options: Option[];
  value?: string;
  onChange: (v: string) => void;
}) {
  const { colors, typography } = useTheme();
  const styles = useMemo(() => makeStyles(colors), [colors]);
  if (options.length === 0) {
    return <Text style={typography.muted}>Sin opciones disponibles</Text>;
  }
  return (
    <View style={styles.grid}>
      {options.map((o) => {
        const active = value === o.value;
        return (
          <TouchableOpacity
            key={o.value}
            onPress={() => onChange(o.value)}
            style={[styles.gridBtn, active && styles.gridBtnActive]}
          >
            <Text
              style={{
                color: active ? colors.primaryContrast : colors.text,
                fontSize: 15,
                fontWeight: '600',
                textAlign: 'center',
              }}
            >
              {o.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const makeStyles = (colors: AppColors) => StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.background,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    padding: spacing.lg,
    paddingBottom: Platform.OS === 'ios' ? spacing.xl : spacing.lg,
  },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.sm,
    color: colors.text,
  },
  // Texto multilínea (type 'textarea'): más alto y el texto empieza arriba.
  textarea: {
    minHeight: 96,
    paddingTop: spacing.sm,
  },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  optionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    backgroundColor: colors.surface,
  },
  optionRowActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
  },
  gridBtn: {
    flexGrow: 1,
    flexBasis: 90,
    minWidth: 90,
    minHeight: 52,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
  },
  gridBtnActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  // --- SearchSelect: carrusel de chips (ver componente SearchSelectChip) ---
  // Opciones pocas (<=4): fila que envuelve, centrada y sin forzar ancho de carrusel.
  ssGridWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: spacing.sm,
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
  },
  // Carrusel horizontal (muchas opciones filtradas): se recorre con scroll.
  ssGridScroll: {
    marginTop: spacing.xs,
    marginBottom: spacing.sm,
  },
  ssGridScrollContent: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xs,
  },
  ssChip: {
    minWidth: 130,
    maxWidth: 300,
    minHeight: 56,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
  },
  ssChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  selectedRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    padding: spacing.sm,
  },
  createBtn: {
    borderWidth: 1,
    borderColor: colors.primary,
    borderStyle: 'dashed',
    borderRadius: radius.md,
    padding: spacing.sm,
    alignItems: 'center',
  },
  error: { color: colors.danger, marginTop: spacing.sm },
  btn: { flex: 1, padding: spacing.md, borderRadius: radius.md, alignItems: 'center' },
  btnGhost: { backgroundColor: colors.surfaceAlt },
  btnPrimary: { backgroundColor: colors.primary },
  btnDelete: {
    marginTop: spacing.sm,
    padding: spacing.md,
    borderRadius: radius.md,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: colors.danger,
  },
  confirmOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.lg,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
  },
  confirmBox: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.background,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
  },
});

/** Lista REPETIBLE de contactos de emergencia: agregar, quitar y editar los tres
 *  campos de cada uno. El valor entra y sale como JSON para poder viajar dentro del
 *  `Record<string, string>` que usa el formulario para todo lo demás. */
function ContactosField({ value, onChange, colors, typography, styles }: {
  value: string;
  onChange: (v: string) => void;
  colors: AppColors;
  typography: any;
  styles: any;
}) {
  let lista: ContactoEmergencia[] = [];
  try { const p = JSON.parse(value || '[]'); if (Array.isArray(p)) lista = p.map(normalizarContacto); } catch { lista = []; }
  // Siempre hay al menos una tarjeta en pantalla: un formulario vacío se llena,
  // no se "agrega". Si queda en blanco no se guarda nada (limpiarContactos la quita).
  const vista = lista.length ? lista : [{ nombre: '', telefono: '', parentesco: '' }];
  const emitir = (l: ContactoEmergencia[]) => onChange(JSON.stringify(l));
  const set = (i: number, campo: keyof ContactoEmergencia, v: string) =>
    emitir(vista.map((c, j) => (j === i ? { ...c, [campo]: v } : c)));

  return (
    <View style={{ gap: spacing.sm }}>
      {vista.map((c, i) => (
        <View key={i} style={{ gap: 4, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, backgroundColor: colors.surfaceAlt }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>{tituloContacto(i, vista.length)}</Text>
            {vista.length > 1 ? (
              <TouchableOpacity onPress={() => emitir(vista.filter((_, j) => j !== i))}>
                <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 12 }}>🗑 Quitar</Text>
              </TouchableOpacity>
            ) : null}
          </View>
          <Text style={typography.muted}>Nombre</Text>
          <TextInput style={styles.input} value={c.nombre} onChangeText={(t) => set(i, 'nombre', t.toUpperCase())} autoCapitalize="characters" placeholder="EJ. MARÍA PÉREZ" placeholderTextColor={colors.muted} />
          <Text style={typography.muted}>Teléfono</Text>
          <TextInput style={styles.input} value={c.telefono} onChangeText={(t) => set(i, 'telefono', t)} keyboardType="phone-pad" inputMode="tel" placeholder="EJ. 0412-1234567" placeholderTextColor={colors.muted} />
          <Text style={typography.muted}>Parentesco</Text>
          <TextInput style={styles.input} value={c.parentesco} onChangeText={(t) => set(i, 'parentesco', t.toUpperCase())} autoCapitalize="characters" placeholder="EJ. MADRE, ESPOSA, HERMANO" placeholderTextColor={colors.muted} />
        </View>
      ))}
      {vista.length < MAX_CONTACTOS ? (
        <TouchableOpacity
          onPress={() => emitir([...vista, { nombre: '', telefono: '', parentesco: '' }])}
          style={{ alignSelf: 'flex-start', borderWidth: 1, borderColor: colors.primary, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}
        >
          <Text style={{ color: colors.primary, fontWeight: '800', fontSize: 12 }}>＋ Agregar otro contacto</Text>
        </TouchableOpacity>
      ) : (
        <Text style={{ color: colors.muted, fontSize: 11 }}>Máximo {MAX_CONTACTOS} contactos por persona.</Text>
      )}
    </View>
  );
}

/** Lista REPETIBLE de habilidades / destrezas manuales: permite escribir 1 o varias
 *  habilidades en campos individuales, agregar nuevas casillas o quitar cualquiera. */
function HabilidadesField({ value, onChange, placeholder, colors, styles }: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  colors: AppColors;
  styles: any;
}) {
  let lista: string[] = [];
  try {
    const p = JSON.parse(value || '[]');
    if (Array.isArray(p)) lista = p.map((s) => String(s ?? ''));
  } catch {
    lista = [];
  }
  // Siempre hay al menos 1 campo visible en pantalla para escribir directamente;
  // si queda vacío, limpiarHabilidades() lo descarta al guardar.
  const vista = lista.length > 0 ? lista : [''];
  const emitir = (l: string[]) => onChange(JSON.stringify(l));
  const setItem = (idx: number, txt: string) =>
    emitir(vista.map((s, j) => (j === idx ? txt : s)));

  return (
    <View style={{ gap: spacing.xs }}>
      {vista.map((hab, i) => (
        <View
          key={i}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: spacing.xs,
            borderWidth: 1,
            borderColor: colors.border,
            borderRadius: radius.md,
            padding: spacing.xs,
            backgroundColor: colors.surfaceAlt,
          }}
        >
          <View
            style={{
              minWidth: 30,
              paddingVertical: 6,
              paddingHorizontal: 8,
              borderRadius: radius.sm,
              backgroundColor: colors.surface,
              borderWidth: 1,
              borderColor: colors.border,
              alignItems: 'center',
            }}
          >
            <Text style={{ color: colors.muted, fontWeight: '800', fontSize: 11 }}>#{i + 1}</Text>
          </View>
          <TextInput
            style={[styles.input, { flex: 1, minWidth: 0, paddingVertical: 8 }]}
            value={hab}
            onChangeText={(t) => setItem(i, t.toUpperCase())}
            autoCapitalize="characters"
            placeholder={placeholder || `HABILIDAD #${i + 1} (EJ. SOLDADOR, MECÁNICO, ELECTRICISTA…)`}
            placeholderTextColor={colors.muted}
          />
          {vista.length > 1 || hab.trim().length > 0 ? (
            <TouchableOpacity
              onPress={() => {
                if (vista.length > 1) {
                  emitir(vista.filter((_, j) => j !== i));
                } else {
                  emitir(['']);
                }
              }}
              style={{
                paddingHorizontal: spacing.sm,
                paddingVertical: 7,
                borderRadius: radius.md,
                borderWidth: 1,
                borderColor: colors.danger,
                backgroundColor: 'rgba(220,38,38,0.08)',
              }}
            >
              <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 12 }}>🗑 Quitar</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ))}
      {vista.length < MAX_HABILIDADES ? (
        <TouchableOpacity
          onPress={() => emitir([...vista, ''])}
          style={{
            alignSelf: 'flex-start',
            borderWidth: 1,
            borderColor: colors.primary,
            borderStyle: 'dashed',
            borderRadius: radius.md,
            paddingHorizontal: spacing.md,
            paddingVertical: spacing.xs,
            marginTop: 2,
          }}
        >
          <Text style={{ color: colors.primary, fontWeight: '800', fontSize: 12 }}>＋ Agregar otra habilidad</Text>
        </TouchableOpacity>
      ) : (
        <Text style={{ color: colors.muted, fontSize: 11 }}>Máximo {MAX_HABILIDADES} habilidades por persona.</Text>
      )}
    </View>
  );
}

/** Interruptor limpio [ No ] / [ Sí ] + lista REPETIBLE de hijos o carga familiar.
 *  Definido en el nivel superior del módulo para que ningún TextInput pierda el foco al teclear. */
function CargaFamiliarField({
  value,
  onChange,
  colors,
  typography,
  styles,
}: {
  value: string;
  onChange: (v: string) => void;
  colors: AppColors;
  typography: any;
  styles: any;
}) {
  let lista: FamiliarEmpleado[] = [];
  try {
    const p = JSON.parse(value || '[]');
    if (Array.isArray(p)) lista = p.map(normalizarFamiliar);
  } catch {
    lista = [];
  }

  const tieneCarga = lista.length > 0;
  const emitir = (l: FamiliarEmpleado[]) => onChange(JSON.stringify(l));

  const activarSi = () => {
    if (lista.length === 0) {
      emitir([{ nombre: '', parentesco: 'hijo', edadManual: null, sexo: '' }]);
    }
  };
  const marcarNo = () => {
    emitir([]);
  };

  const actualizarItem = (idx: number, cambios: Partial<FamiliarEmpleado>) => {
    emitir(lista.map((item, j) => (j === idx ? { ...item, ...cambios } : item)));
  };

  return (
    <View style={{ gap: spacing.sm }}>
      {/* Interruptor rápido No / Sí apto para PC y teléfono (flexWrap) */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
        <TouchableOpacity
          onPress={marcarNo}
          style={{
            flex: 1,
            minWidth: 120,
            paddingVertical: 10,
            paddingHorizontal: spacing.md,
            borderRadius: radius.md,
            borderWidth: 1.5,
            borderColor: !tieneCarga ? colors.primary : colors.border,
            backgroundColor: !tieneCarga ? colors.primary : colors.surface,
            alignItems: 'center',
          }}
        >
          <Text style={{ color: !tieneCarga ? colors.primaryContrast : colors.text, fontWeight: '800', fontSize: 13.5 }}>
            {!tieneCarga ? '● ' : '○ '}No tiene
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={activarSi}
          style={{
            flex: 1,
            minWidth: 150,
            paddingVertical: 10,
            paddingHorizontal: spacing.md,
            borderRadius: radius.md,
            borderWidth: 1.5,
            borderColor: tieneCarga ? colors.primary : colors.border,
            backgroundColor: tieneCarga ? colors.primary : colors.surface,
            alignItems: 'center',
          }}
        >
          <Text style={{ color: tieneCarga ? colors.primaryContrast : colors.text, fontWeight: '800', fontSize: 13.5 }}>
            {tieneCarga ? '● ' : '○ '}Sí (Hijos / Carga familiar)
          </Text>
        </TouchableOpacity>
      </View>

      {tieneCarga ? (
        <View style={{ gap: spacing.sm }}>
          {lista.map((fam, i) => {
            const edadCalc = calcularEdadDesdeFecha(fam.fechaNacimiento);
            const edadMostrada =
              edadCalc !== null
                ? String(edadCalc)
                : fam.edadManual !== null && fam.edadManual !== undefined
                ? String(fam.edadManual)
                : '';
            return (
              <View
                key={i}
                style={{
                  gap: 6,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                  padding: spacing.sm,
                  backgroundColor: colors.surfaceAlt,
                }}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 }}>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12.5 }}>
                    👨‍👩‍👧‍👦 Familiar / Hijo(a) #{i + 1}
                  </Text>
                  <TouchableOpacity
                    onPress={() => emitir(lista.filter((_, j) => j !== i))}
                    style={{
                      paddingHorizontal: spacing.sm,
                      paddingVertical: 4,
                      borderRadius: radius.sm,
                      borderWidth: 1,
                      borderColor: colors.danger,
                      backgroundColor: 'rgba(220,38,38,0.08)',
                    }}
                  >
                    <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 11.5 }}>🗑 Quitar</Text>
                  </TouchableOpacity>
                </View>

                {/* Vínculo / Parentesco (Hijo/a preseleccionado por defecto, flexWrap para PC y móvil) */}
                <Text style={typography.muted}>Vínculo / Parentesco</Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {OPCIONES_PARENTESCO_FAMILIAR.map((op) => {
                    const activo = fam.parentesco === op.key;
                    return (
                      <TouchableOpacity
                        key={op.key}
                        onPress={() =>
                          actualizarItem(i, {
                            parentesco: op.key as ParentescoCargaFamiliar,
                            ...(op.key !== 'otro' ? { parentescoOtro: '' } : {}),
                          })
                        }
                        style={{
                          paddingHorizontal: 10,
                          paddingVertical: 7,
                          borderRadius: radius.pill,
                          borderWidth: 1,
                          borderColor: activo ? colors.primary : colors.border,
                          backgroundColor: activo ? colors.primary : colors.surface,
                        }}
                      >
                        <Text style={{ color: activo ? colors.primaryContrast : colors.text, fontWeight: '800', fontSize: 12 }}>
                          {op.icon} {op.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {fam.parentesco === 'otro' ? (
                  <View style={{ gap: 2 }}>
                    <Text style={typography.muted}>Especificar parentesco</Text>
                    <TextInput
                      style={styles.input}
                      value={fam.parentescoOtro ?? ''}
                      onChangeText={(t) => actualizarItem(i, { parentescoOtro: t.toUpperCase() })}
                      autoCapitalize="characters"
                      placeholder="EJ. HERMANO(A), NIETO(A), SOBRINO(A)…"
                      placeholderTextColor={colors.muted}
                    />
                  </View>
                ) : null}

                {/* Nombre y Apellido */}
                <Text style={typography.muted}>Nombre y apellido</Text>
                <TextInput
                  style={styles.input}
                  value={fam.nombre}
                  onChangeText={(t) => actualizarItem(i, { nombre: t.toUpperCase() })}
                  autoCapitalize="characters"
                  placeholder={fam.parentesco === 'hijo' ? 'EJ. MATEO ALONZO PÉREZ' : 'EJ. MARÍA PÉREZ'}
                  placeholderTextColor={colors.muted}
                />

                {/* Edad manual O Fecha de nacimiento (lo que se tenga a mano) */}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'flex-start' }}>
                  <View style={{ flex: 1, minWidth: 120, gap: 2 }}>
                    <Text style={typography.muted}>
                      {edadCalc !== null ? 'Edad actual (calculada)' : 'Edad (años)'}
                    </Text>
                    <TextInput
                      style={styles.input}
                      value={edadMostrada}
                      editable={edadCalc === null}
                      onChangeText={(t) => {
                        const limpio = onlyDigits(t);
                        actualizarItem(i, { edadManual: limpio === '' ? null : normalizarEdadManual(limpio) });
                      }}
                      keyboardType="numeric"
                      inputMode="numeric"
                      placeholder="EJ. 7"
                      placeholderTextColor={colors.muted}
                    />
                  </View>
                  <View style={{ flex: 1.5, minWidth: 180, gap: 2 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                      <Text style={typography.muted}>Fecha de nacimiento (opcional)</Text>
                      {fam.fechaNacimiento ? (
                        <TouchableOpacity onPress={() => actualizarItem(i, { fechaNacimiento: '' })}>
                          <Text style={{ color: colors.danger, fontSize: 11, fontWeight: '800' }}>✕ Limpiar</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                    <DateField
                      value={fam.fechaNacimiento ?? ''}
                      onChange={(iso) => {
                        const nuevaEdad = calcularEdadDesdeFecha(iso);
                        actualizarItem(i, {
                          fechaNacimiento: iso,
                          ...(nuevaEdad !== null ? { edadManual: nuevaEdad } : {}),
                        });
                      }}
                      placeholder="Opcional"
                    />
                  </View>
                </View>

                {/* Sexo opcional (útil para listados de juguetes / dotación infantil) */}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginTop: 2 }}>
                  <Text style={[typography.muted, { marginRight: 4 }]}>Sexo (opcional):</Text>
                  {(
                    [
                      ['M', fam.parentesco === 'hijo' ? '👦 Niño (M)' : '👨 Masculino (M)'],
                      ['F', fam.parentesco === 'hijo' ? '👧 Niña (F)' : '👩 Femenino (F)'],
                    ] as const
                  ).map(([sxKey, sxLbl]) => {
                    const onSx = fam.sexo === sxKey;
                    return (
                      <TouchableOpacity
                        key={sxKey}
                        onPress={() => actualizarItem(i, { sexo: (onSx ? '' : sxKey) as SexoCargaFamiliar })}
                        style={{
                          paddingHorizontal: 10,
                          paddingVertical: 5,
                          borderRadius: radius.pill,
                          borderWidth: 1,
                          borderColor: onSx ? colors.primary : colors.border,
                          backgroundColor: onSx ? colors.primary : colors.surface,
                        }}
                      >
                        <Text style={{ color: onSx ? colors.primaryContrast : colors.text, fontWeight: '700', fontSize: 11.5 }}>
                          {sxLbl}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {/* Detalles opcionales de Carga Familiar (Cédula, Estudia, Condición médica y Observación) */}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'flex-end', marginTop: 2 }}>
                  <View style={{ flex: 1, minWidth: 130, gap: 2 }}>
                    <Text style={typography.muted}>Cédula (si es cedulado)</Text>
                    <TextInput
                      style={styles.input}
                      value={fam.cedula ?? ''}
                      onChangeText={(t) => actualizarItem(i, { cedula: t.toUpperCase() })}
                      placeholder="OPCIONAL"
                      placeholderTextColor={colors.muted}
                    />
                  </View>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingBottom: 2 }}>
                    <TouchableOpacity
                      onPress={() => actualizarItem(i, { estudia: !fam.estudia })}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 7,
                        borderRadius: radius.pill,
                        borderWidth: 1,
                        borderColor: fam.estudia ? colors.primary : colors.border,
                        backgroundColor: fam.estudia ? colors.primary : colors.surface,
                      }}
                    >
                      <Text style={{ color: fam.estudia ? colors.primaryContrast : colors.text, fontWeight: '700', fontSize: 11.5 }}>
                        {fam.estudia ? '✓ ' : ''}📚 Estudia
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => actualizarItem(i, { condicionMedica: !fam.condicionMedica })}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 7,
                        borderRadius: radius.pill,
                        borderWidth: 1,
                        borderColor: fam.condicionMedica ? '#D97706' : colors.border,
                        backgroundColor: fam.condicionMedica ? '#D97706' : colors.surface,
                      }}
                    >
                      <Text style={{ color: fam.condicionMedica ? '#fff' : colors.text, fontWeight: '700', fontSize: 11.5 }}>
                        {fam.condicionMedica ? '✓ ' : ''}🩺 Condición médica
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                <Text style={typography.muted}>Observación (si estudia, trabaja o detalle médico · opcional)</Text>
                <TextInput
                  style={styles.input}
                  value={fam.observacion ?? ''}
                  onChangeText={(t) => actualizarItem(i, { observacion: t })}
                  placeholder="EJ. CURSA 3ER GRADO / TRABAJA / ASMA LEVE…"
                  placeholderTextColor={colors.muted}
                />
              </View>
            );
          })}

          {lista.length < MAX_CARGA_FAMILIAR ? (
            <TouchableOpacity
              onPress={() => emitir([...lista, { nombre: '', parentesco: 'hijo', edadManual: null, sexo: '' }])}
              style={{
                alignSelf: 'flex-start',
                borderWidth: 1,
                borderColor: colors.primary,
                borderStyle: 'dashed',
                borderRadius: radius.md,
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.xs + 2,
              }}
            >
              <Text style={{ color: colors.primary, fontWeight: '800', fontSize: 12.5 }}>
                ＋ Agregar otro hijo(a) o familiar
              </Text>
            </TouchableOpacity>
          ) : (
            <Text style={{ color: colors.muted, fontSize: 11 }}>
              Máximo {MAX_CARGA_FAMILIAR} familiares registrados por trabajador.
            </Text>
          )}
        </View>
      ) : null}
    </View>
  );
}
