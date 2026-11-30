// MODAL POR PESTAÑAS DEL EXPEDIENTE INTEGRAL DE RRHH Y SOPORTES DIGITALES (30-nov-2026)
//
// Mantiene la interfaz exterior de Empleados limpia y sin sobrecarga visual:
// - Pestaña 1: 🪪 Identificación, RIF, País nacimiento, Tel. habitación y Vigencia de Carnet.
// - Pestaña 2: 💳 Métodos de Pago (Pago Móvil Bs, Transferencia Bs, Binance USDT y Red TRC20).
// - Pestaña 3: 🩺 Salud (Alergias / Enfermedades en 3 estados + Tipiaje) y 🎓 Instrucción / Último Empleo.
// - Pestaña 4: 🏠 Dirección Exacta y Datos de Vivienda.
// - Pestaña 5: 👨‍👩‍👧‍👦 Carga Familiar Completa + Soportes (Partida nacimiento, Cédula, Informe médico).
// - Pestaña 6: 📎 Soportes Digitales (Cédula, RIF, CV, Tipiaje, Informe médico y Otros) + 📄 Hoja de Ingreso PDF.

import React, { useEffect, useState } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Linking,
  Platform,
} from 'react-native';
import { Employee } from '../types/database';
import { useTheme } from '../theme/ThemeContext';
import { spacing, radius } from '../theme';
import { useToast } from './ToastProvider';
import { useConfirm } from './ConfirmProvider';
import { DateField } from './DateField';
import { fullName } from '../lib/carnet';
import { canonicalCargo } from '../lib/cargos';
import { onlyDecimal, onlyDigits } from '../lib/text';
import { leerNumero } from '../lib/numeros';
import { BANCOS_VE_LIST } from '../lib/cartaBancoTercero';
import { MEMBRETES_CONSTANCIA, MEMBRETE_POR_DEFECTO } from '../lib/constancia';
import { exportPdf, urlToDataUri } from '../lib/pdf';
import { pickAndUploadDocFiles, takeAndUploadDocPhoto } from '../lib/photo';
import {
  FamiliarEmpleado,
  OPCIONES_PARENTESCO_FAMILIAR,
  ParentescoCargaFamiliar,
  SexoCargaFamiliar,
  SoporteFamiliar,
  calcularEdadDesdeFecha,
  limpiarCargaFamiliar,
  normalizarEdadManual,
  normalizarFamiliar,
} from '../lib/empleadosCargaFamiliar';
import { guardarCargaFamiliarEmpleado } from '../lib/empleadosCargaFamiliarStorage';
import {
  CONDICIONES_INMUEBLE_RRHH,
  CondicionInmuebleRrhh,
  DEFINICION_SOPORTES_FIJOS_RRHH,
  ExpedienteRrhhData,
  GRADOS_INSTRUCCION_RRHH,
  GradoInstruccionRrhh,
  MapaExpedienteRrhh,
  MetodoPagoRrhh,
  RespuestaSaludRrhh,
  SoporteExpedienteRrhh,
  TIPOS_METODO_PAGO_RRHH,
  TIPOS_VIVIENDA_RRHH,
  TipoMetodoPagoRrhh,
  TipoSoporteExpedienteRrhh,
  TipoViviendaRrhh,
  estadoVigenciaCarnet,
  formatearMetodoPagoParaCopiar,
  normalizarExpedienteRrhh,
  normalizarRifPersonal,
  resumenRecaudosExpediente,
  soportesActivosExpediente,
  validarMetodoPagoRrhh,
} from '../lib/expedienteRrhh';
import { guardarExpedienteRrhhEmpleado } from '../lib/expedienteRrhhStorage';
import { generarHojaIngresoHtml } from '../lib/hojaIngresoPdf';

export type TabExpedienteRrhh =
  | 'identificacion'
  | 'pagos'
  | 'salud_estudios'
  | 'vivienda'
  | 'familia'
  | 'soportes';

const TABS_EXPEDIENTE: readonly { key: TabExpedienteRrhh; label: string }[] = [
  { key: 'identificacion', label: '🪪 1. Datos y Carnet' },
  { key: 'pagos', label: '💳 2. Pagos / Binance' },
  { key: 'salud_estudios', label: '🩺 3. Salud y Estudios' },
  { key: 'vivienda', label: '🏠 4. Vivienda' },
  { key: 'familia', label: '👨‍👩‍👧‍👦 5. Familia' },
  { key: 'soportes', label: '📎 6. Soportes y PDF' },
];

const GRUPOS_SANGUINEOS = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];

async function copiarAlPortapapeles(texto: string): Promise<boolean> {
  try {
    const nav = (globalThis as unknown as { navigator?: { clipboard?: { writeText: (t: string) => Promise<void> } } }).navigator;
    if (nav?.clipboard?.writeText) {
      await nav.clipboard.writeText(texto);
      return true;
    }
  } catch {}
  return false;
}

function sumarMesesIso(meses: number): string {
  const d = new Date();
  d.setMonth(d.getMonth() + meses);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function ExpedienteRrhhModal({
  visible,
  emp,
  expedienteActual,
  cargaFamiliarActual,
  companyName,
  currentUserName,
  initialTab = 'identificacion',
  onClose,
  onSaved,
}: {
  visible: boolean;
  emp: Employee | null;
  expedienteActual?: ExpedienteRrhhData | null;
  cargaFamiliarActual?: readonly FamiliarEmpleado[];
  companyName?: string | null;
  currentUserName?: string | null;
  initialTab?: TabExpedienteRrhh;
  onClose: () => void;
  onSaved?: (res: {
    expediente: ExpedienteRrhhData;
    mapaExpediente: MapaExpedienteRrhh;
    cargaFamiliar: FamiliarEmpleado[];
  }) => void;
}) {
  const { colors } = useTheme();
  const toast = useToast();
  const confirm = useConfirm();

  const [tab, setTab] = useState<TabExpedienteRrhh>(initialTab);
  const [form, setForm] = useState<ExpedienteRrhhData>(() => normalizarExpedienteRrhh({}));
  const [bloodType, setBloodType] = useState<string>('');
  const [sueldoAnteriorTxt, setSueldoAnteriorTxt] = useState<string>('');
  const [familia, setFamilia] = useState<FamiliarEmpleado[]>([]);
  const [saving, setSaving] = useState(false);
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);
  const [otroTituloDoc, setOtroTituloDoc] = useState('');
  const [bancoPickerOpenIdx, setBancoPickerOpenIdx] = useState<number | null>(null);
  const [bancoPickerQ, setBancoPickerQ] = useState('');

  // Opciones de Hoja de Ingreso PDF
  const [membreteKey, setMembreteKey] = useState<string>(MEMBRETE_POR_DEFECTO.key);
  const [hojaEnBlanco, setHojaEnBlanco] = useState(false);
  const [incluirChecklist, setIncluirChecklist] = useState(true);
  const [generandoPdf, setGenerandoPdf] = useState(false);

  useEffect(() => {
    if (!visible || !emp) return;
    setTab(initialTab);
    const base = normalizarExpedienteRrhh(expedienteActual ?? {});
    // Si aún no tiene métodos de pago en el expediente pero sí cuenta bancaria en `employees`, precargarla
    let metodos = base.metodosPago;
    if (metodos.length === 0 && (emp.bank_name || emp.bank_account)) {
      metodos = [
        {
          id: `mp-init-${Date.now()}`,
          tipo: 'transferencia',
          banco: emp.bank_name || '',
          cuenta: onlyDigits(emp.bank_account || ''),
          tipoCuenta: 'corriente',
          titular: emp.bank_holder || fullName(emp),
          cedula: emp.bank_cedula || emp.cedula || '',
          principal: true,
        },
      ];
    }
    setForm({
      ...base,
      paisNacimiento: base.paisNacimiento || 'VENEZUELA',
      domicilio: {
        ...base.domicilio,
        ciudad: base.domicilio.ciudad || emp.city || '',
        estado: base.domicilio.estado || emp.state || '',
      },
      metodosPago: metodos,
    });
    setBloodType(emp.blood_type || '');
    setSueldoAnteriorTxt(
      base.ultimoTrabajo.sueldo !== null && base.ultimoTrabajo.sueldo !== undefined
        ? String(base.ultimoTrabajo.sueldo)
        : ''
    );
    setFamilia((cargaFamiliarActual ?? []).map(normalizarFamiliar));
    setOtroTituloDoc('');
    setBancoPickerOpenIdx(null);
    setBancoPickerQ('');
  }, [visible, emp?.id, initialTab]);

  if (!emp) return null;

  const inp = {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: 9,
    color: colors.text,
    fontSize: 13.5,
  };
  const lbl = {
    color: colors.muted,
    fontSize: 11.5,
    fontWeight: '700' as const,
    marginBottom: 3,
  };

  const subirSoporteExpediente = async (
    tipo: TipoSoporteExpedienteRrhh,
    origen: 'camara' | 'galeria',
    etiquetaPersonalizada?: string
  ) => {
    if (tipo === 'otro' && !String(etiquetaPersonalizada ?? '').trim()) {
      toast.error('Escribe primero el nombre del documento (ej. Título, Constancia, Curso…).');
      return;
    }
    const keyBusy = `exp-${tipo}-${origen}`;
    setUploadingKey(keyBusy);
    try {
      const nuevos: SoporteExpedienteRrhh[] = [];
      const hoy = new Date().toISOString().slice(0, 10);
      const etiquetaBase =
        tipo === 'otro'
          ? String(etiquetaPersonalizada ?? '').trim().toUpperCase()
          : DEFINICION_SOPORTES_FIJOS_RRHH.find((d) => d.tipo === tipo)?.label || 'Soporte';

      if (origen === 'camara') {
        const res = await takeAndUploadDocPhoto('rrhh_expediente', emp.id);
        if (res.ok && res.url) {
          nuevos.push({
            id: `sop-${Date.now()}`,
            tipo,
            etiqueta: etiquetaBase,
            nombreArchivo: res.name || `${tipo}_${hoy}.jpg`,
            url: res.url,
            kind: 'image',
            fecha: hoy,
            subidoPor: currentUserName || undefined,
          });
        } else if (res.error) {
          toast.error(res.error);
        }
      } else {
        const res = await pickAndUploadDocFiles('rrhh_expediente', emp.id);
        if (res.ok && res.files && res.files.length > 0) {
          res.files.forEach((f, idx) => {
            nuevos.push({
              id: `sop-${Date.now()}-${idx}`,
              tipo,
              etiqueta: etiquetaBase,
              nombreArchivo: f.name || `${tipo}_${hoy}`,
              url: f.url,
              kind: f.kind,
              fecha: hoy,
              subidoPor: currentUserName || undefined,
            });
          });
        } else if (res.error) {
          toast.error(res.error);
        }
      }

      if (nuevos.length > 0) {
        setForm((prev) => {
          // En tipos fijos (cédula, rif, cv, tipiaje, informe_medico) si ya había uno activo, lo marcamos anulado y dejamos el nuevo activo (nada se pierde)
          const anteriores = prev.soportes.map((s) =>
            tipo !== 'otro' && s.tipo === tipo && !s.anulado
              ? { ...s, anulado: true, anuladoAt: new Date().toISOString() }
              : s
          );
          return { ...prev, soportes: [...anteriores, ...nuevos] };
        });
        if (tipo === 'otro') setOtroTituloDoc('');
        toast.success('Soporte cargado. Recuerda pulsar «💾 Guardar Expediente».');
      }
    } finally {
      setUploadingKey(null);
    }
  };

  const quitarSoporteExpediente = async (sop: SoporteExpedienteRrhh) => {
    const ok = await confirm({
      title: 'Quitar soporte del expediente',
      message: `¿Ocultar «${sop.etiqueta}» (${sop.nombreArchivo}) del expediente activo? El archivo no se borra del almacenamiento por auditoría.`,
      confirmText: 'Quitar',
      danger: true,
    });
    if (!ok) return;
    setForm((prev) => ({
      ...prev,
      soportes: prev.soportes.map((s) =>
        s.id === sop.id ? { ...s, anulado: true, anuladoAt: new Date().toISOString() } : s
      ),
    }));
  };

  const subirSoporteFamiliar = async (
    famIdx: number,
    tipoDoc: SoporteFamiliar['tipo'],
    origen: 'camara' | 'galeria'
  ) => {
    const keyBusy = `fam-${famIdx}-${tipoDoc}-${origen}`;
    setUploadingKey(keyBusy);
    try {
      const hoy = new Date().toISOString().slice(0, 10);
      const nuevos: SoporteFamiliar[] = [];
      const etiq =
        tipoDoc === 'partida_nacimiento'
          ? 'Partida de nacimiento'
          : tipoDoc === 'cedula'
          ? 'Cédula familiar'
          : tipoDoc === 'informe_medico'
          ? 'Informe médico'
          : 'Soporte familiar';

      if (origen === 'camara') {
        const res = await takeAndUploadDocPhoto('rrhh_familia', emp.id);
        if (res.ok && res.url) {
          nuevos.push({
            id: `sf-${Date.now()}`,
            tipo: tipoDoc,
            nombre: etiq,
            url: res.url,
            kind: 'image',
            fecha: hoy,
          });
        } else if (res.error) toast.error(res.error);
      } else {
        const res = await pickAndUploadDocFiles('rrhh_familia', emp.id);
        if (res.ok && res.files && res.files.length > 0) {
          res.files.forEach((f, idx) => {
            nuevos.push({
              id: `sf-${Date.now()}-${idx}`,
              tipo: tipoDoc,
              nombre: `${etiq} (${f.name})`,
              url: f.url,
              kind: f.kind,
              fecha: hoy,
            });
          });
        } else if (res.error) toast.error(res.error);
      }

      if (nuevos.length > 0) {
        setFamilia((prev) =>
          prev.map((f, j) =>
            j === famIdx ? { ...f, soportes: [...(f.soportes ?? []), ...nuevos] } : f
          )
        );
        toast.success('Soporte del familiar cargado. Recuerda pulsar «💾 Guardar Expediente».');
      }
    } finally {
      setUploadingKey(null);
    }
  };

  const guardarTodo = async () => {
    // Validar métodos de pago agregados
    for (const mp of form.metodosPago) {
      const errMp = validarMetodoPagoRrhh(mp);
      if (errMp) {
        setTab('pagos');
        toast.error(errMp);
        return;
      }
    }
    // Validar salud si marcó Sí
    if (form.salud.tieneAlergias === true && form.salud.alergiasDetalle.trim().length < 2) {
      setTab('salud_estudios');
      toast.error('Indica a qué es alérgico el trabajador (marcaste «Sí»).');
      return;
    }
    if (form.salud.tieneEnfermedad === true && form.salud.enfermedadDetalle.trim().length < 2) {
      setTab('salud_estudios');
      toast.error('Indica qué enfermedad o condición médica padece (marcaste «Sí»).');
      return;
    }

    const sueldoParsed = sueldoAnteriorTxt.trim() ? leerNumero(sueldoAnteriorTxt) : null;
    const expAGuardar: ExpedienteRrhhData = {
      ...form,
      rif: normalizarRifPersonal(form.rif),
      ultimoTrabajo: {
        ...form.ultimoTrabajo,
        sueldo: sueldoParsed,
      },
      updatedBy: currentUserName || undefined,
    };

    setSaving(true);
    const [resExp, resFam] = await Promise.all([
      guardarExpedienteRrhhEmpleado({
        employeeId: emp.id,
        expediente: expAGuardar,
        bloodType,
        sincronizarUbicacionBase: true,
      }),
      guardarCargaFamiliarEmpleado(emp.id, limpiarCargaFamiliar(familia)),
    ]);
    setSaving(false);

    if (!resExp.ok) {
      toast.error(resExp.error || 'No se pudo guardar el expediente.');
      return;
    }
    if (!resFam.ok && resFam.error) {
      toast.error(`Expediente guardado, pero falló carga familiar: ${resFam.error}`);
      return;
    }

    toast.success(`✓ Expediente RRHH de ${fullName(emp)} guardado correctamente.`);
    onSaved?.({
      expediente: resExp.expediente,
      mapaExpediente: resExp.mapa,
      cargaFamiliar: resFam.lista,
    });
    onClose();
  };

  const imprimirHojaIngreso = async () => {
    setGenerandoPdf(true);
    try {
      const sueldoParsed = sueldoAnteriorTxt.trim() ? leerNumero(sueldoAnteriorTxt) : null;
      const expActualizado = normalizarExpedienteRrhh({
        ...form,
        ultimoTrabajo: { ...form.ultimoTrabajo, sueldo: sueldoParsed },
      });
      const photoUri = !hojaEnBlanco && emp.photo_url ? await urlToDataUri(emp.photo_url) : null;
      const html = generarHojaIngresoHtml({
        emp: { ...emp, blood_type: bloodType || emp.blood_type },
        exp: expActualizado,
        cargaFamiliar: limpiarCargaFamiliar(familia),
        companyName,
        opciones: {
          membreteKey,
          modoEnBlanco: hojaEnBlanco,
          incluirSegundaHojaChecklist: incluirChecklist,
          photoDataUri: photoUri,
        },
      });
      const sufijoModo = hojaEnBlanco ? 'En Blanco' : fullName(emp);
      const mb = MEMBRETES_CONSTANCIA.find((m) => m.key === membreteKey) ?? MEMBRETE_POR_DEFECTO;
      const sufijoMb = mb.key !== 'sos' ? ` - ${mb.nombre}` : '';
      await exportPdf(html, `Hoja de Ingreso - ${sufijoModo}${sufijoMb}`);
    } finally {
      setGenerandoPdf(false);
    }
  };

  const rec = resumenRecaudosExpediente(form);
  const sopsActivos = soportesActivosExpediente(form);
  const estCarnet = estadoVigenciaCarnet(form.carnetVence);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View
        style={{
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.55)',
          justifyContent: 'center',
          alignItems: 'center',
          padding: spacing.sm,
        }}
      >
        <View
          style={{
            width: '100%',
            maxWidth: 740,
            maxHeight: '94%',
            backgroundColor: colors.background,
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: colors.border,
            padding: spacing.md,
          }}
        >
          {/* Cabecera */}
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: spacing.sm,
              marginBottom: spacing.xs,
            }}
          >
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ color: colors.text, fontWeight: '900', fontSize: 16 }} numberOfLines={1}>
                📋 Expediente RRHH y Soportes
              </Text>
              <Text style={{ color: colors.muted, fontSize: 12 }} numberOfLines={1}>
                {fullName(emp)}
                {emp.cedula ? ` · C.I. ${emp.cedula}` : ''}
                {emp.cargo ? ` · ${canonicalCargo(emp.cargo)}` : ''}
                {` · 📎 Recaudos básicos: ${rec.cargadosBasicos}/${rec.totalBasicos}`}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={{ paddingHorizontal: 8, paddingVertical: 4 }}>
              <Text style={{ color: colors.muted, fontWeight: '900', fontSize: 18 }}>✕</Text>
            </TouchableOpacity>
          </View>

          {/* Barra de pestañas con flexWrap (apta para ratón en PC y táctil en teléfono) */}
          <View
            style={{
              flexDirection: 'row',
              flexWrap: 'wrap',
              gap: 6,
              paddingBottom: spacing.xs,
              borderBottomWidth: 1,
              borderBottomColor: colors.border,
              marginBottom: spacing.sm,
            }}
          >
            {TABS_EXPEDIENTE.map((t) => {
              const on = tab === t.key;
              const badgeExtra =
                t.key === 'soportes'
                  ? ` (${rec.cargadosBasicos}/${rec.totalBasicos})`
                  : t.key === 'familia' && limpiarCargaFamiliar(familia).length > 0
                  ? ` (${limpiarCargaFamiliar(familia).length})`
                  : t.key === 'pagos' && form.metodosPago.length > 0
                  ? ` (${form.metodosPago.length})`
                  : '';
              return (
                <TouchableOpacity
                  key={t.key}
                  onPress={() => setTab(t.key)}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: radius.pill,
                    borderWidth: 1,
                    borderColor: on ? colors.brand : colors.border,
                    backgroundColor: on ? colors.brand : colors.surface,
                  }}
                >
                  <Text
                    style={{
                      color: on ? colors.brandContrast : colors.text,
                      fontWeight: '800',
                      fontSize: 11.5,
                    }}
                  >
                    {t.label}
                    {badgeExtra}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* Cuerpo desplazable de la pestaña activa */}
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: spacing.sm, paddingBottom: spacing.md }}
          >
            {/* ================= PESTAÑA 1: IDENTIFICACIÓN Y CARNET ================= */}
            {tab === 'identificacion' ? (
              <View style={{ gap: spacing.sm }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                  <View style={{ flex: 1, minWidth: 180 }}>
                    <Text style={lbl}>🆔 RIF Personal (SENIAT)</Text>
                    <TextInput
                      value={form.rif}
                      onChangeText={(t) => setForm((p) => ({ ...p, rif: t.toUpperCase() }))}
                      onBlur={() => setForm((p) => ({ ...p, rif: normalizarRifPersonal(p.rif) }))}
                      autoCapitalize="characters"
                      placeholder="EJ. V-12345678-9"
                      placeholderTextColor={colors.muted}
                      style={inp}
                    />
                  </View>
                  <View style={{ flex: 1, minWidth: 180 }}>
                    <Text style={lbl}>🌎 País de nacimiento</Text>
                    <TextInput
                      value={form.paisNacimiento}
                      onChangeText={(t) => setForm((p) => ({ ...p, paisNacimiento: t.toUpperCase() }))}
                      autoCapitalize="characters"
                      placeholder="EJ. VENEZUELA"
                      placeholderTextColor={colors.muted}
                      style={inp}
                    />
                  </View>
                </View>

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                  <View style={{ flex: 1, minWidth: 180 }}>
                    <Text style={lbl}>☎️ Teléfono de habitación / fijo (opcional)</Text>
                    <TextInput
                      value={form.telefonoHabitacion}
                      onChangeText={(t) => setForm((p) => ({ ...p, telefonoHabitacion: t }))}
                      keyboardType="phone-pad"
                      inputMode="tel"
                      placeholder="EJ. 0212-3310000"
                      placeholderTextColor={colors.muted}
                      style={inp}
                    />
                  </View>
                  <View style={{ flex: 1, minWidth: 210 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                      <Text style={lbl}>🪪 Fecha de vencimiento del carnet</Text>
                      {form.carnetVence ? (
                        <TouchableOpacity onPress={() => setForm((p) => ({ ...p, carnetVence: '' }))}>
                          <Text style={{ color: colors.danger, fontSize: 11, fontWeight: '800' }}>✕ Limpiar</Text>
                        </TouchableOpacity>
                      ) : null}
                    </View>
                    <DateField
                      value={form.carnetVence}
                      onChange={(iso) => setForm((p) => ({ ...p, carnetVence: iso }))}
                      placeholder="Sin fecha de vencimiento"
                    />
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                      {(
                        [
                          ['+6 meses', sumarMesesIso(6)],
                          ['+1 año', sumarMesesIso(12)],
                          [`Fin ${new Date().getFullYear()}`, `${new Date().getFullYear()}-12-31`],
                        ] as const
                      ).map(([atajoLbl, isoVal]) => (
                        <TouchableOpacity
                          key={atajoLbl}
                          onPress={() => setForm((p) => ({ ...p, carnetVence: isoVal }))}
                          style={{
                            paddingHorizontal: 9,
                            paddingVertical: 4,
                            borderRadius: radius.pill,
                            borderWidth: 1,
                            borderColor: colors.border,
                            backgroundColor: colors.surfaceAlt,
                          }}
                        >
                          <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '800' }}>
                            📅 {atajoLbl}
                          </Text>
                        </TouchableOpacity>
                      ))}
                      {estCarnet.etiqueta ? (
                        <Text
                          style={{
                            color:
                              estCarnet.estado === 'vencido'
                                ? colors.danger
                                : estCarnet.estado === 'por_vencer'
                                ? '#D97706'
                                : '#16A34A',
                            fontSize: 11.5,
                            fontWeight: '800',
                            alignSelf: 'center',
                          }}
                        >
                          ● {estCarnet.etiqueta}
                        </Text>
                      ) : null}
                    </View>
                  </View>
                </View>

                {/* Accesos rápidos a los 3 soportes de identidad aquí mismo */}
                <View
                  style={{
                    marginTop: 4,
                    padding: spacing.sm,
                    borderRadius: radius.md,
                    borderWidth: 1,
                    borderColor: colors.border,
                    backgroundColor: colors.surfaceAlt,
                    gap: spacing.xs,
                  }}
                >
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12.5 }}>
                    📎 Copia de Cédula, RIF y Resumen Curricular (PDF o Foto)
                  </Text>
                  {(['cedula', 'rif', 'cv'] as const).map((tipoFijo) => {
                    const def = DEFINICION_SOPORTES_FIJOS_RRHH.find((d) => d.tipo === tipoFijo)!;
                    const cargado = sopsActivos.find((s) => s.tipo === tipoFijo);
                    return (
                      <View
                        key={tipoFijo}
                        style={{
                          flexDirection: 'row',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 6,
                          paddingVertical: 6,
                          borderTopWidth: 1,
                          borderTopColor: colors.border,
                        }}
                      >
                        <View style={{ flex: 1, minWidth: 170 }}>
                          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12.5 }}>
                            {def.icono} {def.label}{' '}
                            <Text style={{ color: cargado ? '#16A34A' : colors.muted, fontSize: 11 }}>
                              {cargado ? '✅ Cargado' : '· Pendiente'}
                            </Text>
                          </Text>
                          {cargado ? (
                            <TouchableOpacity onPress={() => Linking.openURL(cargado.url)}>
                              <Text style={{ color: colors.brandText, fontSize: 11.5, fontWeight: '700' }} numberOfLines={1}>
                                👁️ Ver archivo ({cargado.nombreArchivo})
                              </Text>
                            </TouchableOpacity>
                          ) : (
                            <Text style={{ color: colors.muted, fontSize: 11 }}>{def.ayuda}</Text>
                          )}
                        </View>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                          <TouchableOpacity
                            disabled={Boolean(uploadingKey)}
                            onPress={() => subirSoporteExpediente(tipoFijo, 'camara')}
                            style={{
                              paddingHorizontal: 10,
                              paddingVertical: 6,
                              borderRadius: radius.sm,
                              backgroundColor: colors.success,
                            }}
                          >
                            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 11.5 }}>📷 Cámara</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            disabled={Boolean(uploadingKey)}
                            onPress={() => subirSoporteExpediente(tipoFijo, 'galeria')}
                            style={{
                              paddingHorizontal: 10,
                              paddingVertical: 6,
                              borderRadius: radius.sm,
                              backgroundColor: '#2563EB',
                            }}
                          >
                            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 11.5 }}>🖼️ Galería / PDF</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  })}
                </View>
              </View>
            ) : null}

            {/* ================= PESTAÑA 2: MÉTODOS DE PAGO / BINANCE / TRC20 ================= */}
            {tab === 'pagos' ? (
              <View style={{ gap: spacing.sm }}>
                <Text style={{ color: colors.muted, fontSize: 12 }}>
                  Registra las cuentas del trabajador para transferencias, Pago Móvil, Binance o USDT TRC20.
                </Text>

                {/* Botones para agregar cada tipo de método */}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {TIPOS_METODO_PAGO_RRHH.map((tm) => (
                    <TouchableOpacity
                      key={tm.tipo}
                      onPress={() =>
                        setForm((prev) => ({
                          ...prev,
                          metodosPago: [
                            ...prev.metodosPago,
                            {
                              id: `mp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                              tipo: tm.tipo,
                              cedula: emp.cedula || '',
                              titular: fullName(emp),
                              tipoCuenta: 'corriente',
                              principal: prev.metodosPago.length === 0,
                            },
                          ],
                        }))
                      }
                      style={{
                        paddingHorizontal: 11,
                        paddingVertical: 7,
                        borderRadius: radius.pill,
                        borderWidth: 1,
                        borderColor: colors.brand,
                        backgroundColor: colors.surface,
                      }}
                    >
                      <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>
                        ＋ {tm.icono} {tm.label} ({tm.moneda})
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                {form.metodosPago.length === 0 ? (
                  <Text style={{ color: colors.muted, fontSize: 12.5, fontStyle: 'italic', paddingVertical: 8 }}>
                    Aún no hay métodos adicionales registrados. Toca uno de los botones de arriba para agregar Pago Móvil, Cuenta, Binance o TRC20.
                  </Text>
                ) : null}

                {form.metodosPago.map((mp, idx) => {
                  const meta = TIPOS_METODO_PAGO_RRHH.find((x) => x.tipo === mp.tipo)!;
                  const updMp = (cambios: Partial<MetodoPagoRrhh>) =>
                    setForm((prev) => ({
                      ...prev,
                      metodosPago: prev.metodosPago.map((item, j) =>
                        j === idx ? { ...item, ...cambios } : item
                      ),
                    }));

                  return (
                    <View
                      key={mp.id}
                      style={{
                        borderWidth: 1,
                        borderColor: mp.principal ? colors.brand : colors.border,
                        borderRadius: radius.md,
                        padding: spacing.sm,
                        backgroundColor: colors.surfaceAlt,
                        gap: 6,
                      }}
                    >
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>
                          {meta.icono} {meta.label} ({meta.moneda})
                        </Text>
                        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
                          <TouchableOpacity
                            onPress={async () => {
                              const copiado = await copiarAlPortapapeles(formatearMetodoPagoParaCopiar(mp));
                              if (copiado) toast.success('Datos copiados al portapapeles.');
                              else toast.info(formatearMetodoPagoParaCopiar(mp));
                            }}
                          >
                            <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11.5 }}>📋 Copiar</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() =>
                              setForm((prev) => ({
                                ...prev,
                                metodosPago: prev.metodosPago.filter((_, j) => j !== idx),
                              }))
                            }
                          >
                            <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 11.5 }}>🗑 Quitar</Text>
                          </TouchableOpacity>
                        </View>
                      </View>

                      {(mp.tipo === 'pago_movil' || mp.tipo === 'transferencia') ? (
                        <View>
                          <Text style={lbl}>Banco</Text>
                          <TouchableOpacity
                            onPress={() => {
                              setBancoPickerOpenIdx(bancoPickerOpenIdx === idx ? null : idx);
                              setBancoPickerQ('');
                            }}
                            style={[inp, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}
                          >
                            <Text style={{ color: mp.banco ? colors.text : colors.muted, fontSize: 13.5, flex: 1 }} numberOfLines={1}>
                              {mp.banco || 'Seleccionar banco…'}
                            </Text>
                            <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>
                              {bancoPickerOpenIdx === idx ? '▲' : '▼'}
                            </Text>
                          </TouchableOpacity>
                          {bancoPickerOpenIdx === idx ? (
                            <View style={{ marginTop: 4, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.surface, overflow: 'hidden' }}>
                              <TextInput
                                value={bancoPickerQ}
                                onChangeText={setBancoPickerQ}
                                placeholder="🔎 Buscar banco o código (ej. 0102, Banesco)…"
                                placeholderTextColor={colors.muted}
                                style={[inp, { margin: 6, paddingVertical: 6 }]}
                              />
                              <ScrollView style={{ maxHeight: 160 }} nestedScrollEnabled keyboardShouldPersistTaps="handled">
                                {BANCOS_VE_LIST.filter(
                                  (b) => !bancoPickerQ.trim() || b.toLowerCase().includes(bancoPickerQ.trim().toLowerCase())
                                ).map((b) => (
                                  <TouchableOpacity
                                    key={b}
                                    onPress={() => {
                                      updMp({ banco: b });
                                      setBancoPickerOpenIdx(null);
                                    }}
                                    style={{
                                      paddingVertical: 8,
                                      paddingHorizontal: spacing.md,
                                      borderBottomWidth: 1,
                                      borderBottomColor: colors.border,
                                      backgroundColor: mp.banco === b ? colors.brand : 'transparent',
                                    }}
                                  >
                                    <Text style={{ color: mp.banco === b ? colors.brandContrast : colors.text, fontSize: 12.5, fontWeight: '700' }}>
                                      {b}
                                    </Text>
                                  </TouchableOpacity>
                                ))}
                              </ScrollView>
                            </View>
                          ) : null}
                        </View>
                      ) : null}

                      {mp.tipo === 'pago_movil' ? (
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                          <View style={{ flex: 1, minWidth: 150 }}>
                            <Text style={lbl}>Teléfono Pago Móvil</Text>
                            <TextInput
                              value={mp.telefono ?? ''}
                              onChangeText={(t) => updMp({ telefono: t })}
                              keyboardType="phone-pad"
                              placeholder="0414-1234567"
                              placeholderTextColor={colors.muted}
                              style={inp}
                            />
                          </View>
                          <View style={{ flex: 1, minWidth: 150 }}>
                            <Text style={lbl}>Cédula asociada</Text>
                            <TextInput
                              value={mp.cedula ?? ''}
                              onChangeText={(t) => updMp({ cedula: t.toUpperCase() })}
                              placeholder="V-12345678"
                              placeholderTextColor={colors.muted}
                              style={inp}
                            />
                          </View>
                        </View>
                      ) : null}

                      {mp.tipo === 'transferencia' ? (
                        <View style={{ gap: 6 }}>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                            <Text style={lbl}>N° de Cuenta (20 dígitos)</Text>
                            <Text style={{ color: onlyDigits(mp.cuenta ?? '').length === 20 ? '#16A34A' : colors.muted, fontSize: 11, fontWeight: '800' }}>
                              {onlyDigits(mp.cuenta ?? '').length}/20
                            </Text>
                          </View>
                          <TextInput
                            value={mp.cuenta ?? ''}
                            onChangeText={(t) => updMp({ cuenta: onlyDigits(t).slice(0, 20) })}
                            keyboardType="numeric"
                            placeholder="01020000000000000000"
                            placeholderTextColor={colors.muted}
                            style={inp}
                          />
                          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                            <View style={{ flex: 1, minWidth: 160 }}>
                              <Text style={lbl}>Titular</Text>
                              <TextInput
                                value={mp.titular ?? ''}
                                onChangeText={(t) => updMp({ titular: t.toUpperCase() })}
                                placeholder="NOMBRE DEL TITULAR"
                                placeholderTextColor={colors.muted}
                                style={inp}
                              />
                            </View>
                            <View style={{ flex: 1, minWidth: 130 }}>
                              <Text style={lbl}>Cédula / RIF Titular</Text>
                              <TextInput
                                value={mp.cedula ?? ''}
                                onChangeText={(t) => updMp({ cedula: t.toUpperCase() })}
                                placeholder="V-12345678"
                                placeholderTextColor={colors.muted}
                                style={inp}
                              />
                            </View>
                          </View>
                        </View>
                      ) : null}

                      {mp.tipo === 'binance' ? (
                        <View>
                          <Text style={lbl}>Correo, Usuario o Binance Pay ID</Text>
                          <TextInput
                            value={mp.binanceUsuario ?? ''}
                            onChangeText={(t) => updMp({ binanceUsuario: t })}
                            autoCapitalize="none"
                            placeholder="usuario@correo.com o ID de Binance"
                            placeholderTextColor={colors.muted}
                            style={inp}
                          />
                        </View>
                      ) : null}

                      {mp.tipo === 'trc20' ? (
                        <View>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                            <Text style={lbl}>Dirección USDT · Red TRC20 (TRON)</Text>
                            <Text style={{ color: (mp.trc20Direccion ?? '').trim().length === 34 ? '#16A34A' : colors.muted, fontSize: 11, fontWeight: '800' }}>
                              {(mp.trc20Direccion ?? '').trim().length}/34
                            </Text>
                          </View>
                          <TextInput
                            value={mp.trc20Direccion ?? ''}
                            onChangeText={(t) => updMp({ trc20Direccion: t.trim() })}
                            autoCapitalize="none"
                            placeholder="T..."
                            placeholderTextColor={colors.muted}
                            style={inp}
                          />
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            ) : null}

            {/* ================= PESTAÑA 3: SALUD, TIPIAJE, INSTRUCCIÓN Y ÚLTIMO TRABAJO ================= */}
            {tab === 'salud_estudios' ? (
              <View style={{ gap: spacing.sm }}>
                {/* Bloque de Grupo Sanguíneo + Tipiaje */}
                <View style={{ padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt, gap: 6 }}>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>🩸 Grupo Sanguíneo y Soporte de Tipiaje</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {GRUPOS_SANGUINEOS.map((gs) => {
                      const on = bloodType === gs;
                      return (
                        <TouchableOpacity
                          key={gs}
                          onPress={() => setBloodType(on ? '' : gs)}
                          style={{
                            paddingHorizontal: 12,
                            paddingVertical: 6,
                            borderRadius: radius.pill,
                            borderWidth: 1,
                            borderColor: on ? colors.brand : colors.border,
                            backgroundColor: on ? colors.brand : colors.surface,
                          }}
                        >
                          <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12 }}>
                            {gs}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  {(() => {
                    const sopTip = sopsActivos.find((s) => s.tipo === 'tipiaje');
                    return (
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginTop: 4 }}>
                        <View style={{ flex: 1, minWidth: 160 }}>
                          <Text style={{ color: sopTip ? '#16A34A' : colors.muted, fontSize: 12, fontWeight: '700' }}>
                            {sopTip ? `✅ Tipiaje cargado (${sopTip.nombreArchivo})` : '📎 Soporte de tipiaje pendiente'}
                          </Text>
                          {sopTip ? (
                            <TouchableOpacity onPress={() => Linking.openURL(sopTip.url)}>
                              <Text style={{ color: colors.brandText, fontSize: 11.5, fontWeight: '800' }}>👁️ Ver tipiaje</Text>
                            </TouchableOpacity>
                          ) : null}
                        </View>
                        <View style={{ flexDirection: 'row', gap: 6 }}>
                          <TouchableOpacity
                            disabled={Boolean(uploadingKey)}
                            onPress={() => subirSoporteExpediente('tipiaje', 'camara')}
                            style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.sm, backgroundColor: colors.success }}
                          >
                            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 11.5 }}>📷 Cámara</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            disabled={Boolean(uploadingKey)}
                            onPress={() => subirSoporteExpediente('tipiaje', 'galeria')}
                            style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.sm, backgroundColor: '#2563EB' }}
                          >
                            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 11.5 }}>🖼️ Galería / PDF</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  })()}
                </View>

                {/* Condición de salud (3 estados: Sin indicar / No / Sí) */}
                <View style={{ padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt, gap: 8 }}>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>🩺 Condición de Salud</Text>

                  {/* Alergias */}
                  <View style={{ gap: 4 }}>
                    <Text style={lbl}>¿Padece alguna alergia?</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      {(
                        [
                          [null, 'Sin indicar'],
                          [false, 'No'],
                          [true, 'Sí'],
                        ] as [RespuestaSaludRrhh, string][]
                      ).map(([valOpt, txtOpt]) => {
                        const on = form.salud.tieneAlergias === valOpt;
                        return (
                          <TouchableOpacity
                            key={txtOpt}
                            onPress={() =>
                              setForm((p) => ({
                                ...p,
                                salud: {
                                  ...p.salud,
                                  tieneAlergias: valOpt,
                                  alergiasDetalle: valOpt === true ? p.salud.alergiasDetalle : '',
                                },
                              }))
                            }
                            style={{
                              paddingHorizontal: 12,
                              paddingVertical: 6,
                              borderRadius: radius.pill,
                              borderWidth: 1,
                              borderColor: on ? colors.brand : colors.border,
                              backgroundColor: on ? colors.brand : colors.surface,
                            }}
                          >
                            <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12 }}>
                              {txtOpt}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                    {form.salud.tieneAlergias === true ? (
                      <TextInput
                        value={form.salud.alergiasDetalle}
                        onChangeText={(t) =>
                          setForm((p) => ({ ...p, salud: { ...p.salud, alergiasDetalle: t } }))
                        }
                        placeholder="Indica a qué es alérgico (ej. Penicilina, polvo, mariscos…)"
                        placeholderTextColor={colors.muted}
                        style={inp}
                      />
                    ) : null}
                  </View>

                  {/* Enfermedades */}
                  <View style={{ gap: 4 }}>
                    <Text style={lbl}>¿Padece alguna enfermedad o condición médica?</Text>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                      {(
                        [
                          [null, 'Sin indicar'],
                          [false, 'No'],
                          [true, 'Sí'],
                        ] as [RespuestaSaludRrhh, string][]
                      ).map(([valOpt, txtOpt]) => {
                        const on = form.salud.tieneEnfermedad === valOpt;
                        return (
                          <TouchableOpacity
                            key={txtOpt}
                            onPress={() =>
                              setForm((p) => ({
                                ...p,
                                salud: {
                                  ...p.salud,
                                  tieneEnfermedad: valOpt,
                                  enfermedadDetalle: valOpt === true ? p.salud.enfermedadDetalle : '',
                                },
                              }))
                            }
                            style={{
                              paddingHorizontal: 12,
                              paddingVertical: 6,
                              borderRadius: radius.pill,
                              borderWidth: 1,
                              borderColor: on ? colors.brand : colors.border,
                              backgroundColor: on ? colors.brand : colors.surface,
                            }}
                          >
                            <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12 }}>
                              {txtOpt}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                    {form.salud.tieneEnfermedad === true ? (
                      <TextInput
                        value={form.salud.enfermedadDetalle}
                        onChangeText={(t) =>
                          setForm((p) => ({ ...p, salud: { ...p.salud, enfermedadDetalle: t } }))
                        }
                        placeholder="Indica la condición o enfermedad (ej. Hipertensión, asma, diabetes…)"
                        placeholderTextColor={colors.muted}
                        style={inp}
                      />
                    ) : null}
                  </View>

                  {(form.salud.tieneAlergias === true || form.salud.tieneEnfermedad === true) ? (() => {
                    const sopMed = sopsActivos.find((s) => s.tipo === 'informe_medico');
                    return (
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 6, paddingTop: 4, borderTopWidth: 1, borderTopColor: colors.border }}>
                        <View style={{ flex: 1, minWidth: 170 }}>
                          <Text style={{ color: sopMed ? '#16A34A' : '#B45309', fontWeight: '800', fontSize: 12 }}>
                            {sopMed ? `✅ Informe médico cargado (${sopMed.nombreArchivo})` : '⚠️ Adjuntar copia de Informe Médico'}
                          </Text>
                          {sopMed ? (
                            <TouchableOpacity onPress={() => Linking.openURL(sopMed.url)}>
                              <Text style={{ color: colors.brandText, fontSize: 11.5, fontWeight: '800' }}>👁️ Abrir informe médico</Text>
                            </TouchableOpacity>
                          ) : null}
                        </View>
                        <View style={{ flexDirection: 'row', gap: 6 }}>
                          <TouchableOpacity
                            disabled={Boolean(uploadingKey)}
                            onPress={() => subirSoporteExpediente('informe_medico', 'camara')}
                            style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.sm, backgroundColor: colors.success }}
                          >
                            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 11.5 }}>📷 Cámara</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            disabled={Boolean(uploadingKey)}
                            onPress={() => subirSoporteExpediente('informe_medico', 'galeria')}
                            style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.sm, backgroundColor: '#2563EB' }}
                          >
                            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 11.5 }}>🖼️ Galería / PDF</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  })() : null}
                </View>

                {/* Grado de Instrucción + Título */}
                <View style={{ padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt, gap: 6 }}>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>🎓 Grado de Instrucción y Título</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {GRADOS_INSTRUCCION_RRHH.map((g) => {
                      const on = form.gradoInstruccion === g.key;
                      return (
                        <TouchableOpacity
                          key={g.key}
                          onPress={() =>
                            setForm((p) => ({
                              ...p,
                              gradoInstruccion: on ? '' : (g.key as GradoInstruccionRrhh),
                            }))
                          }
                          style={{
                            paddingHorizontal: 10,
                            paddingVertical: 6,
                            borderRadius: radius.pill,
                            borderWidth: 1,
                            borderColor: on ? colors.brand : colors.border,
                            backgroundColor: on ? colors.brand : colors.surface,
                          }}
                        >
                          <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 11.5 }}>
                            {g.codigo ? `${g.codigo} · ` : ''}{g.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                  {form.gradoInstruccion && form.gradoInstruccion !== 'ninguno' ? (
                    <View>
                      <Text style={lbl}>Título obtenido</Text>
                      <TextInput
                        value={form.tituloObtenido}
                        onChangeText={(t) => setForm((p) => ({ ...p, tituloObtenido: t.toUpperCase() }))}
                        autoCapitalize="characters"
                        placeholder="EJ. BACHILLER EN CIENCIAS / TSU EN MECÁNICA…"
                        placeholderTextColor={colors.muted}
                        style={inp}
                      />
                    </View>
                  ) : null}
                </View>

                {/* Último Trabajo */}
                <View style={{ padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt, gap: 6 }}>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>💼 Información del Último Trabajo</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                    <View style={{ flex: 1, minWidth: 180 }}>
                      <Text style={lbl}>Nombre de la empresa</Text>
                      <TextInput
                        value={form.ultimoTrabajo.empresa}
                        onChangeText={(t) =>
                          setForm((p) => ({ ...p, ultimoTrabajo: { ...p.ultimoTrabajo, empresa: t.toUpperCase() } }))
                        }
                        placeholder="EJ. CONSTRUCTORA NORTE C.A."
                        placeholderTextColor={colors.muted}
                        style={inp}
                      />
                    </View>
                    <View style={{ flex: 1, minWidth: 180 }}>
                      <Text style={lbl}>Cargo desempeñado</Text>
                      <TextInput
                        value={form.ultimoTrabajo.cargo}
                        onChangeText={(t) =>
                          setForm((p) => ({ ...p, ultimoTrabajo: { ...p.ultimoTrabajo, cargo: t.toUpperCase() } }))
                        }
                        placeholder="EJ. OPERADOR / MECÁNICO"
                        placeholderTextColor={colors.muted}
                        style={inp}
                      />
                    </View>
                  </View>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                    <View style={{ flex: 1, minWidth: 160 }}>
                      <Text style={lbl}>Tiempo que duró</Text>
                      <TextInput
                        value={form.ultimoTrabajo.duracion}
                        onChangeText={(t) =>
                          setForm((p) => ({ ...p, ultimoTrabajo: { ...p.ultimoTrabajo, duracion: t.toUpperCase() } }))
                        }
                        placeholder="EJ. 2 AÑOS Y 4 MESES"
                        placeholderTextColor={colors.muted}
                        style={inp}
                      />
                    </View>
                    <View style={{ flex: 1, minWidth: 160 }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={lbl}>Último sueldo</Text>
                        <View style={{ flexDirection: 'row', gap: 4 }}>
                          {(['USD', 'Bs'] as const).map((mon) => {
                            const onMon = form.ultimoTrabajo.moneda === mon;
                            return (
                              <TouchableOpacity
                                key={mon}
                                onPress={() =>
                                  setForm((p) => ({
                                    ...p,
                                    ultimoTrabajo: { ...p.ultimoTrabajo, moneda: mon },
                                  }))
                                }
                                style={{
                                  paddingHorizontal: 7,
                                  paddingVertical: 1,
                                  borderRadius: radius.pill,
                                  backgroundColor: onMon ? colors.brand : colors.surface,
                                  borderWidth: 1,
                                  borderColor: onMon ? colors.brand : colors.border,
                                }}
                              >
                                <Text style={{ color: onMon ? colors.brandContrast : colors.text, fontSize: 10.5, fontWeight: '800' }}>
                                  {mon}
                                </Text>
                              </TouchableOpacity>
                            );
                          })}
                        </View>
                      </View>
                      <TextInput
                        value={sueldoAnteriorTxt}
                        onChangeText={(t) => setSueldoAnteriorTxt(onlyDecimal(t))}
                        keyboardType="decimal-pad"
                        inputMode="decimal"
                        placeholder="0.00"
                        placeholderTextColor={colors.muted}
                        style={inp}
                      />
                    </View>
                  </View>
                </View>
              </View>
            ) : null}

            {/* ================= PESTAÑA 4: DIRECCIÓN EXACTA Y VIVIENDA ================= */}
            {tab === 'vivienda' ? (
              <View style={{ gap: spacing.sm }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                  <View style={{ flex: 1.5, minWidth: 200 }}>
                    <Text style={lbl}>Calle / Avenida / Manzana</Text>
                    <TextInput
                      value={form.domicilio.calleAvenida}
                      onChangeText={(t) =>
                        setForm((p) => ({ ...p, domicilio: { ...p.domicilio, calleAvenida: t.toUpperCase() } }))
                      }
                      placeholder="EJ. AV. Soublette, Sector El Cardonal"
                      placeholderTextColor={colors.muted}
                      style={inp}
                    />
                  </View>
                  <View style={{ flex: 1, minWidth: 160 }}>
                    <Text style={lbl}>Casa / Edificio / Quinta</Text>
                    <TextInput
                      value={form.domicilio.casaEdificio}
                      onChangeText={(t) =>
                        setForm((p) => ({ ...p, domicilio: { ...p.domicilio, casaEdificio: t.toUpperCase() } }))
                      }
                      placeholder="EJ. RES. PARQUE MAR"
                      placeholderTextColor={colors.muted}
                      style={inp}
                    />
                  </View>
                </View>

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                  <View style={{ flex: 1, minWidth: 130 }}>
                    <Text style={lbl}>Piso / Nivel</Text>
                    <TextInput
                      value={form.domicilio.pisoNivel}
                      onChangeText={(t) =>
                        setForm((p) => ({ ...p, domicilio: { ...p.domicilio, pisoNivel: t.toUpperCase() } }))
                      }
                      placeholder="EJ. PISO 2 / PB"
                      placeholderTextColor={colors.muted}
                      style={inp}
                    />
                  </View>
                  <View style={{ flex: 1, minWidth: 150 }}>
                    <Text style={lbl}>N° de Casa / Apto / Local</Text>
                    <TextInput
                      value={form.domicilio.numeroInmueble}
                      onChangeText={(t) =>
                        setForm((p) => ({ ...p, domicilio: { ...p.domicilio, numeroInmueble: t.toUpperCase() } }))
                      }
                      placeholder="EJ. APTO 2-B / CASA 14"
                      placeholderTextColor={colors.muted}
                      style={inp}
                    />
                  </View>
                  <View style={{ flex: 1.5, minWidth: 200 }}>
                    <Text style={lbl}>Punto de referencia</Text>
                    <TextInput
                      value={form.domicilio.puntoReferencia}
                      onChangeText={(t) =>
                        setForm((p) => ({ ...p, domicilio: { ...p.domicilio, puntoReferencia: t.toUpperCase() } }))
                      }
                      placeholder="EJ. FRENTE A LA PANADERÍA…"
                      placeholderTextColor={colors.muted}
                      style={inp}
                    />
                  </View>
                </View>

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                  <View style={{ flex: 1, minWidth: 135 }}>
                    <Text style={lbl}>Región</Text>
                    <TextInput
                      value={form.domicilio.region}
                      onChangeText={(t) =>
                        setForm((p) => ({ ...p, domicilio: { ...p.domicilio, region: t.toUpperCase() } }))
                      }
                      placeholder="EJ. CAPITAL / CENTRAL"
                      placeholderTextColor={colors.muted}
                      style={inp}
                    />
                  </View>
                  <View style={{ flex: 1, minWidth: 135 }}>
                    <Text style={lbl}>Estado</Text>
                    <TextInput
                      value={form.domicilio.estado}
                      onChangeText={(t) =>
                        setForm((p) => ({ ...p, domicilio: { ...p.domicilio, estado: t.toUpperCase() } }))
                      }
                      placeholder="EJ. LA GUAIRA"
                      placeholderTextColor={colors.muted}
                      style={inp}
                    />
                  </View>
                  <View style={{ flex: 1, minWidth: 135 }}>
                    <Text style={lbl}>Ciudad</Text>
                    <TextInput
                      value={form.domicilio.ciudad}
                      onChangeText={(t) =>
                        setForm((p) => ({ ...p, domicilio: { ...p.domicilio, ciudad: t.toUpperCase() } }))
                      }
                      placeholder="EJ. LA GUAIRA / CATIA LA MAR"
                      placeholderTextColor={colors.muted}
                      style={inp}
                    />
                  </View>
                </View>

                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                  <View style={{ flex: 1, minWidth: 140 }}>
                    <Text style={lbl}>Municipio</Text>
                    <TextInput
                      value={form.domicilio.municipio}
                      onChangeText={(t) =>
                        setForm((p) => ({ ...p, domicilio: { ...p.domicilio, municipio: t.toUpperCase() } }))
                      }
                      placeholder="EJ. VARGAS"
                      placeholderTextColor={colors.muted}
                      style={inp}
                    />
                  </View>
                  <View style={{ flex: 1, minWidth: 140 }}>
                    <Text style={lbl}>Parroquia</Text>
                    <TextInput
                      value={form.domicilio.parroquia}
                      onChangeText={(t) =>
                        setForm((p) => ({ ...p, domicilio: { ...p.domicilio, parroquia: t.toUpperCase() } }))
                      }
                      placeholder="EJ. CARABALLEDA / URIMARE"
                      placeholderTextColor={colors.muted}
                      style={inp}
                    />
                  </View>
                  <View style={{ flex: 0.8, minWidth: 110 }}>
                    <Text style={lbl}>Zona postal</Text>
                    <TextInput
                      value={form.domicilio.zonaPostal}
                      onChangeText={(t) =>
                        setForm((p) => ({ ...p, domicilio: { ...p.domicilio, zonaPostal: t.toUpperCase() } }))
                      }
                      placeholder="EJ. 1162"
                      placeholderTextColor={colors.muted}
                      style={inp}
                    />
                  </View>
                </View>

                <View style={{ padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt, gap: 8 }}>
                  <Text style={lbl}>Condición del inmueble</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {CONDICIONES_INMUEBLE_RRHH.map((c) => {
                      const on = form.domicilio.condicionInmueble === c.key;
                      return (
                        <TouchableOpacity
                          key={c.key}
                          onPress={() =>
                            setForm((p) => ({
                              ...p,
                              domicilio: {
                                ...p.domicilio,
                                condicionInmueble: on ? '' : (c.key as CondicionInmuebleRrhh),
                              },
                            }))
                          }
                          style={{
                            paddingHorizontal: 11,
                            paddingVertical: 6,
                            borderRadius: radius.pill,
                            borderWidth: 1,
                            borderColor: on ? colors.brand : colors.border,
                            backgroundColor: on ? colors.brand : colors.surface,
                          }}
                        >
                          <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>
                            {c.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <Text style={lbl}>Tipo de vivienda</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {TIPOS_VIVIENDA_RRHH.map((tv) => {
                      const on = form.domicilio.tipoVivienda === tv.key;
                      return (
                        <TouchableOpacity
                          key={tv.key}
                          onPress={() =>
                            setForm((p) => ({
                              ...p,
                              domicilio: {
                                ...p.domicilio,
                                tipoVivienda: on ? '' : (tv.key as TipoViviendaRrhh),
                              },
                            }))
                          }
                          style={{
                            paddingHorizontal: 11,
                            paddingVertical: 6,
                            borderRadius: radius.pill,
                            borderWidth: 1,
                            borderColor: on ? colors.brand : colors.border,
                            backgroundColor: on ? colors.brand : colors.surface,
                          }}
                        >
                          <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>
                            {tv.label}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <View>
                    <Text style={lbl}>Tiempo que tiene viviendo allí</Text>
                    <TextInput
                      value={form.domicilio.tiempoResidencia}
                      onChangeText={(t) =>
                        setForm((p) => ({ ...p, domicilio: { ...p.domicilio, tiempoResidencia: t.toUpperCase() } }))
                      }
                      placeholder="EJ. 5 AÑOS / 8 MESES"
                      placeholderTextColor={colors.muted}
                      style={inp}
                    />
                  </View>
                </View>
              </View>
            ) : null}

            {/* ================= PESTAÑA 5: CARGA FAMILIAR Y SOPORTES DE FAMILIARES ================= */}
            {tab === 'familia' ? (
              <View style={{ gap: spacing.sm }}>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                  <TouchableOpacity
                    onPress={() => setFamilia([])}
                    style={{
                      flex: 1,
                      minWidth: 130,
                      paddingVertical: 9,
                      borderRadius: radius.md,
                      borderWidth: 1.5,
                      borderColor: familia.length === 0 ? colors.brand : colors.border,
                      backgroundColor: familia.length === 0 ? colors.brand : colors.surface,
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ color: familia.length === 0 ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 13 }}>
                      {familia.length === 0 ? '● ' : '○ '}No tiene carga familiar
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => {
                      if (familia.length === 0) {
                        setFamilia([{ nombre: '', parentesco: 'hijo', edadManual: null, sexo: '' }]);
                      }
                    }}
                    style={{
                      flex: 1,
                      minWidth: 150,
                      paddingVertical: 9,
                      borderRadius: radius.md,
                      borderWidth: 1.5,
                      borderColor: familia.length > 0 ? colors.brand : colors.border,
                      backgroundColor: familia.length > 0 ? colors.brand : colors.surface,
                      alignItems: 'center',
                    }}
                  >
                    <Text style={{ color: familia.length > 0 ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 13 }}>
                      {familia.length > 0 ? '● ' : '○ '}Sí (Hijos / Carga familiar)
                    </Text>
                  </TouchableOpacity>
                </View>

                {familia.map((fam, idx) => {
                  const edadCalc = calcularEdadDesdeFecha(fam.fechaNacimiento);
                  const edadVal =
                    edadCalc !== null
                      ? String(edadCalc)
                      : fam.edadManual != null
                      ? String(fam.edadManual)
                      : '';
                  const updFam = (cambios: Partial<FamiliarEmpleado>) =>
                    setFamilia((prev) => prev.map((it, j) => (j === idx ? { ...it, ...cambios } : it)));
                  const sopsFamActivos = (fam.soportes ?? []).filter((s) => !s.anulado);

                  return (
                    <View
                      key={idx}
                      style={{
                        borderWidth: 1,
                        borderColor: colors.border,
                        borderRadius: radius.md,
                        padding: spacing.sm,
                        backgroundColor: colors.surfaceAlt,
                        gap: 6,
                      }}
                    >
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>
                          👨‍👩‍👧‍👦 Familiar #{idx + 1}
                        </Text>
                        <TouchableOpacity onPress={() => setFamilia((prev) => prev.filter((_, j) => j !== idx))}>
                          <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 12 }}>🗑 Quitar</Text>
                        </TouchableOpacity>
                      </View>

                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                        {OPCIONES_PARENTESCO_FAMILIAR.map((op) => {
                          const on = fam.parentesco === op.key;
                          return (
                            <TouchableOpacity
                              key={op.key}
                              onPress={() => updFam({ parentesco: op.key as ParentescoCargaFamiliar })}
                              style={{
                                paddingHorizontal: 10,
                                paddingVertical: 6,
                                borderRadius: radius.pill,
                                borderWidth: 1,
                                borderColor: on ? colors.brand : colors.border,
                                backgroundColor: on ? colors.brand : colors.surface,
                              }}
                            >
                              <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 11.5 }}>
                                {op.icon} {op.label}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>

                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                        <View style={{ flex: 1.6, minWidth: 180 }}>
                          <Text style={lbl}>Nombre y apellido</Text>
                          <TextInput
                            value={fam.nombre}
                            onChangeText={(t) => updFam({ nombre: t.toUpperCase() })}
                            placeholder="NOMBRE Y APELLIDO"
                            placeholderTextColor={colors.muted}
                            style={inp}
                          />
                        </View>
                        <View style={{ flex: 1, minWidth: 120 }}>
                          <Text style={lbl}>Cédula (si aplica)</Text>
                          <TextInput
                            value={fam.cedula ?? ''}
                            onChangeText={(t) => updFam({ cedula: t.toUpperCase() })}
                            placeholder="OPCIONAL"
                            placeholderTextColor={colors.muted}
                            style={inp}
                          />
                        </View>
                      </View>

                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                        <View style={{ flex: 1, minWidth: 110 }}>
                          <Text style={lbl}>{edadCalc !== null ? 'Edad (calculada)' : 'Edad (años)'}</Text>
                          <TextInput
                            value={edadVal}
                            editable={edadCalc === null}
                            onChangeText={(t) => {
                              const d = onlyDigits(t);
                              updFam({ edadManual: d === '' ? null : normalizarEdadManual(d) });
                            }}
                            keyboardType="numeric"
                            placeholder="EJ. 7"
                            placeholderTextColor={colors.muted}
                            style={inp}
                          />
                        </View>
                        <View style={{ flex: 1.5, minWidth: 170 }}>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                            <Text style={lbl}>Fecha de nacimiento</Text>
                            {fam.fechaNacimiento ? (
                              <TouchableOpacity onPress={() => updFam({ fechaNacimiento: '' })}>
                                <Text style={{ color: colors.danger, fontSize: 11, fontWeight: '800' }}>✕</Text>
                              </TouchableOpacity>
                            ) : null}
                          </View>
                          <DateField
                            value={fam.fechaNacimiento ?? ''}
                            onChange={(iso) => updFam({ fechaNacimiento: iso })}
                            placeholder="Opcional"
                          />
                        </View>
                      </View>

                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                        {(['M', 'F'] as const).map((sx) => {
                          const onSx = fam.sexo === sx;
                          return (
                            <TouchableOpacity
                              key={sx}
                              onPress={() => updFam({ sexo: (onSx ? '' : sx) as SexoCargaFamiliar })}
                              style={{
                                paddingHorizontal: 10,
                                paddingVertical: 5,
                                borderRadius: radius.pill,
                                borderWidth: 1,
                                borderColor: onSx ? colors.brand : colors.border,
                                backgroundColor: onSx ? colors.brand : colors.surface,
                              }}
                            >
                              <Text style={{ color: onSx ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 11.5 }}>
                                {sx === 'M' ? '👦 Masculino' : '👧 Femenino'}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                        <TouchableOpacity
                          onPress={() => updFam({ estudia: !fam.estudia })}
                          style={{
                            paddingHorizontal: 10,
                            paddingVertical: 5,
                            borderRadius: radius.pill,
                            borderWidth: 1,
                            borderColor: fam.estudia ? colors.brand : colors.border,
                            backgroundColor: fam.estudia ? colors.brand : colors.surface,
                          }}
                        >
                          <Text style={{ color: fam.estudia ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 11.5 }}>
                            {fam.estudia ? '✓ ' : ''}📚 Estudia
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => updFam({ condicionMedica: !fam.condicionMedica })}
                          style={{
                            paddingHorizontal: 10,
                            paddingVertical: 5,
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

                      <View>
                        <Text style={lbl}>Observación (si estudia, trabaja o condición médica)</Text>
                        <TextInput
                          value={fam.observacion ?? ''}
                          onChangeText={(t) => updFam({ observacion: t })}
                          placeholder="EJ. CURSA PRIMARIA / TRABAJA / ALERGIA…"
                          placeholderTextColor={colors.muted}
                          style={inp}
                        />
                      </View>

                      {/* Soportes digitales de este familiar (Partida, Cédula, Informe médico) */}
                      <View style={{ paddingTop: 6, borderTopWidth: 1, borderTopColor: colors.border, gap: 6 }}>
                        <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>
                          📎 SOPORTES DE ESTE FAMILIAR (Partida de nacimiento / Cédula / Informe médico):
                        </Text>
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                          {(
                            [
                              ['partida_nacimiento', '📜 Partida nac.'],
                              ['cedula', '🪪 Cédula'],
                              ...(fam.condicionMedica ? ([['informe_medico', '🩺 Informe médico']] as const) : []),
                            ] as const
                          ).map(([tDoc, tLbl]) => (
                            <View key={tDoc} style={{ flexDirection: 'row', gap: 4, alignItems: 'center', backgroundColor: colors.surface, paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border }}>
                              <Text style={{ color: colors.text, fontSize: 11.5, fontWeight: '700' }}>{tLbl}:</Text>
                              <TouchableOpacity
                                disabled={Boolean(uploadingKey)}
                                onPress={() => subirSoporteFamiliar(idx, tDoc, 'camara')}
                                style={{ paddingHorizontal: 6, paddingVertical: 3, borderRadius: 4, backgroundColor: colors.success }}
                              >
                                <Text style={{ color: '#fff', fontSize: 10.5, fontWeight: '800' }}>📷</Text>
                              </TouchableOpacity>
                              <TouchableOpacity
                                disabled={Boolean(uploadingKey)}
                                onPress={() => subirSoporteFamiliar(idx, tDoc, 'galeria')}
                                style={{ paddingHorizontal: 6, paddingVertical: 3, borderRadius: 4, backgroundColor: '#2563EB' }}
                              >
                                <Text style={{ color: '#fff', fontSize: 10.5, fontWeight: '800' }}>🖼️/PDF</Text>
                              </TouchableOpacity>
                            </View>
                          ))}
                        </View>
                        {sopsFamActivos.map((sf) => (
                          <View key={sf.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                            <TouchableOpacity onPress={() => Linking.openURL(sf.url)} style={{ flex: 1 }}>
                              <Text style={{ color: colors.brandText, fontSize: 11.5, fontWeight: '700' }} numberOfLines={1}>
                                👁️ {sf.nombre} ({sf.fecha})
                              </Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                              onPress={() =>
                                updFam({
                                  soportes: (fam.soportes ?? []).map((x) =>
                                    x.id === sf.id ? { ...x, anulado: true } : x
                                  ),
                                })
                              }
                            >
                              <Text style={{ color: colors.danger, fontSize: 11, fontWeight: '800' }}>✕ Quitar</Text>
                            </TouchableOpacity>
                          </View>
                        ))}
                      </View>
                    </View>
                  );
                })}

                {familia.length > 0 ? (
                  <TouchableOpacity
                    onPress={() =>
                      setFamilia((prev) => [
                        ...prev,
                        { nombre: '', parentesco: 'hijo', edadManual: null, sexo: '' },
                      ])
                    }
                    style={{
                      alignSelf: 'flex-start',
                      borderWidth: 1,
                      borderColor: colors.brand,
                      borderStyle: 'dashed',
                      borderRadius: radius.md,
                      paddingHorizontal: spacing.md,
                      paddingVertical: 8,
                    }}
                  >
                    <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12.5 }}>
                      ＋ Agregar otro hijo(a) o familiar
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : null}

            {/* ================= PESTAÑA 6: SOPORTES DIGITALES Y HOJA DE INGRESO PDF ================= */}
            {tab === 'soportes' ? (
              <View style={{ gap: spacing.sm }}>
                {/* Recaudos fijos */}
                <View style={{ padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt, gap: 6 }}>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>
                    📎 Carpeta de Soportes del Trabajador ({rec.cargadosBasicos}/{rec.totalBasicos} básicos)
                  </Text>
                  {DEFINICION_SOPORTES_FIJOS_RRHH.map((def) => {
                    const actual = sopsActivos.find((s) => s.tipo === def.tipo);
                    return (
                      <View
                        key={def.tipo}
                        style={{
                          flexDirection: 'row',
                          flexWrap: 'wrap',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 6,
                          paddingVertical: 6,
                          borderTopWidth: 1,
                          borderTopColor: colors.border,
                        }}
                      >
                        <View style={{ flex: 1, minWidth: 180 }}>
                          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12.5 }}>
                            {def.icono} {def.label}{' '}
                            <Text style={{ color: actual ? '#16A34A' : colors.muted, fontSize: 11 }}>
                              {actual ? '✅ Cargado' : def.esBasico ? '· Pendiente' : '· Si aplica'}
                            </Text>
                          </Text>
                          {actual ? (
                            <View style={{ flexDirection: 'row', gap: 10, marginTop: 2 }}>
                              <TouchableOpacity onPress={() => Linking.openURL(actual.url)}>
                                <Text style={{ color: colors.brandText, fontSize: 11.5, fontWeight: '800' }}>
                                  👁️ Abrir ({actual.nombreArchivo})
                                </Text>
                              </TouchableOpacity>
                              <TouchableOpacity onPress={() => quitarSoporteExpediente(actual)}>
                                <Text style={{ color: colors.danger, fontSize: 11.5, fontWeight: '800' }}>✕ Quitar</Text>
                              </TouchableOpacity>
                            </View>
                          ) : (
                            <Text style={{ color: colors.muted, fontSize: 11 }}>{def.ayuda}</Text>
                          )}
                        </View>
                        <View style={{ flexDirection: 'row', gap: 6 }}>
                          <TouchableOpacity
                            disabled={Boolean(uploadingKey)}
                            onPress={() => subirSoporteExpediente(def.tipo, 'camara')}
                            style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.sm, backgroundColor: colors.success }}
                          >
                            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 11.5 }}>📷 Cámara</Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            disabled={Boolean(uploadingKey)}
                            onPress={() => subirSoporteExpediente(def.tipo, 'galeria')}
                            style={{ paddingHorizontal: 10, paddingVertical: 6, borderRadius: radius.sm, backgroundColor: '#2563EB' }}
                          >
                            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 11.5 }}>🖼️ Galería / PDF</Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  })}
                </View>

                {/* Otros soportes adicionales con nombre libre */}
                <View style={{ padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt, gap: 6 }}>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>
                    📂 Otros Soportes Adicionales (Título, Constancias, Cursos, Referencias…)
                  </Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                    <TextInput
                      value={otroTituloDoc}
                      onChangeText={setOtroTituloDoc}
                      placeholder="Nombre del documento (ej. TÍTULO UNIVERSITARIO, CONSTANCIA TRABAJO…)"
                      placeholderTextColor={colors.muted}
                      style={[inp, { flex: 1, minWidth: 200 }]}
                    />
                    <TouchableOpacity
                      disabled={Boolean(uploadingKey)}
                      onPress={() => subirSoporteExpediente('otro', 'camara', otroTituloDoc)}
                      style={{ paddingHorizontal: 10, paddingVertical: 9, borderRadius: radius.md, backgroundColor: colors.success }}
                    >
                      <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>📷 Cámara</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      disabled={Boolean(uploadingKey)}
                      onPress={() => subirSoporteExpediente('otro', 'galeria', otroTituloDoc)}
                      style={{ paddingHorizontal: 10, paddingVertical: 9, borderRadius: radius.md, backgroundColor: '#2563EB' }}
                    >
                      <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>🖼️ Galería / PDF</Text>
                    </TouchableOpacity>
                  </View>

                  {sopsActivos
                    .filter((s) => s.tipo === 'otro')
                    .map((s) => (
                      <View
                        key={s.id}
                        style={{
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          paddingVertical: 6,
                          borderTopWidth: 1,
                          borderTopColor: colors.border,
                          gap: 8,
                        }}
                      >
                        <TouchableOpacity onPress={() => Linking.openURL(s.url)} style={{ flex: 1 }}>
                          <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }} numberOfLines={1}>
                            📄 {s.etiqueta} · <Text style={{ color: colors.muted, fontWeight: '600' }}>{s.nombreArchivo}</Text>
                          </Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => quitarSoporteExpediente(s)}>
                          <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 11.5 }}>✕ Quitar</Text>
                        </TouchableOpacity>
                      </View>
                    ))}
                </View>

                {/* Generador de Hoja de Ingreso PDF (2 páginas: Planilla + Checklist de Copias a Consignar) */}
                <View style={{ padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.brand, backgroundColor: colors.surface, gap: 8 }}>
                  <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 13.5 }}>
                    🖨️ Imprimir Planilla de Ingreso + Lista de Documentos a Consignar (PDF)
                  </Text>
                  <Text style={lbl}>🏢 Membrete del documento:</Text>
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                    {MEMBRETES_CONSTANCIA.map((mb) => {
                      const on = membreteKey === mb.key;
                      return (
                        <TouchableOpacity
                          key={mb.key}
                          onPress={() => setMembreteKey(mb.key)}
                          style={{
                            paddingHorizontal: 10,
                            paddingVertical: 5,
                            borderRadius: radius.pill,
                            borderWidth: 1,
                            borderColor: on ? colors.brand : colors.border,
                            backgroundColor: on ? colors.brand : colors.surfaceAlt,
                          }}
                        >
                          <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 11.5 }}>
                            {mb.chip}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>

                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                    <TouchableOpacity
                      onPress={() => setIncluirChecklist((v) => !v)}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        borderRadius: radius.pill,
                        borderWidth: 1,
                        borderColor: incluirChecklist ? colors.brand : colors.border,
                        backgroundColor: incluirChecklist ? colors.brand : colors.surfaceAlt,
                      }}
                    >
                      <Text style={{ color: incluirChecklist ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 11.5 }}>
                        {incluirChecklist ? '☑ ' : '☐ '}Incluir 2da hoja (Checklist de Copias)
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => setHojaEnBlanco((v) => !v)}
                      style={{
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        borderRadius: radius.pill,
                        borderWidth: 1,
                        borderColor: hojaEnBlanco ? '#D97706' : colors.border,
                        backgroundColor: hojaEnBlanco ? '#D97706' : colors.surfaceAlt,
                      }}
                    >
                      <Text style={{ color: hojaEnBlanco ? '#fff' : colors.text, fontWeight: '800', fontSize: 11.5 }}>
                        {hojaEnBlanco ? '☑ ' : '☐ '}Modo planilla en blanco (para llenar a mano)
                      </Text>
                    </TouchableOpacity>
                  </View>

                  <TouchableOpacity
                    disabled={generandoPdf}
                    onPress={imprimirHojaIngreso}
                    style={{
                      backgroundColor: '#1E3A5F',
                      paddingVertical: 11,
                      borderRadius: radius.md,
                      alignItems: 'center',
                      opacity: generandoPdf ? 0.6 : 1,
                    }}
                  >
                    <Text style={{ color: '#fff', fontWeight: '800', fontSize: 13 }}>
                      {generandoPdf ? 'Generando PDF…' : '📄 Descargar / Imprimir Hoja de Ingreso (PDF)'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}
          </ScrollView>

          {/* Pie de guardado */}
          <View
            style={{
              flexDirection: 'row',
              gap: spacing.sm,
              paddingTop: spacing.xs,
              borderTopWidth: 1,
              borderTopColor: colors.border,
            }}
          >
            <TouchableOpacity
              onPress={onClose}
              style={{
                flex: 1,
                paddingVertical: 11,
                borderRadius: radius.md,
                backgroundColor: colors.surfaceAlt,
                alignItems: 'center',
              }}
            >
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13.5 }}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              disabled={saving || Boolean(uploadingKey)}
              onPress={guardarTodo}
              style={{
                flex: 1.6,
                paddingVertical: 11,
                borderRadius: radius.md,
                backgroundColor: colors.brand,
                alignItems: 'center',
                opacity: saving || Boolean(uploadingKey) ? 0.6 : 1,
              }}
            >
              <Text style={{ color: colors.brandContrast, fontWeight: '900', fontSize: 13.5 }}>
                {saving ? 'Guardando…' : uploadingKey ? 'Subiendo archivo…' : '💾 Guardar Expediente'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}
