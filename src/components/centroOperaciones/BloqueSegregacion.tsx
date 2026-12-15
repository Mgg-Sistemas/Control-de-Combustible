// 🏭 CENTRO DE OPERACIONES — 📅 PARTE DIARIO · 7 · ♻️ ENTRADA DIARIA Y SALDO DE SEGREGACIÓN (14-dic-2026).
//
// Registra el peso diario (kg o t) recuperado por los segregadores a partir de los escombros
// para Plástico, Aluminio, Cobre y Tela (más otros materiales segregados activos de la lista),
// y muestra el inventario disponible en patio («Saldo anterior + Recuperado − Salidas»).
//
// ⭐ TODA LA LÓGICA VIVE EN `centroOperaciones.ts` y `centroOperacionesSegregacion.ts`.
// ⭐ HABLA CON LA BASE SOLO VÍA `centroOperacionesDb.ts` (candado de aislamiento).
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Card } from '../ui';
import { useToast } from '../ToastProvider';
import { useConfirm } from '../ConfirmProvider';
import { useTheme } from '../../theme/ThemeContext';
import { spacing, radius } from '../../theme';
import { levelMeets, PermLevel } from '../../lib/permissions';
import { calcularSaldoSegregacion, esSaldoInicialSegregacion, fechaValida } from '../../lib/centroOperaciones';
import type { ItemLista, Movimiento, ResumenSegregacion, Sitio } from '../../lib/centroOperaciones';
import { dmy, secuenciaDePedidos } from '../../lib/centroOperacionesCarga';
import {
  NO_SE_GUARDO,
  borrarMovimiento,
  cargarDatosReporteCompleto,
  guardarRecuperacionSegregada,
} from '../../lib/centroOperacionesDb';
import {
  CAMPOS_RUBROS_BASE,
  FormEditSegregacion,
  FormLoteSegregacion,
  UNIDADES_SEGREGACION,
  avisoKgSegregacion,
  conversionVivoSegregacion,
  formEditSegregacionDesde,
  formLoteSegregacionNuevo,
  iconoRubroSegregado,
  loteSegregacionSinGuardar,
  otrosMaterialesSegregacion,
  pastillasMaterialSegregado,
  recuperacionesDelDia,
  textoPesoSegregado,
  validarEditSegregacion,
  validarLoteSegregacion,
} from '../../lib/centroOperacionesSegregacion';
import { norm } from '../../lib/text';
import { CampoSugerido } from './CampoSugerido';
import type { DatosSalidas } from './BloqueSalidas';
import { mismoFormulario } from './salidasParteDiario';

type Props = {
  sitio: Sitio;
  nivel: PermLevel;
  fecha: string;
  datos: DatosSalidas;
  alSinGuardar?: (sinGuardar: boolean) => void;
  alSaldo?: (saldo: ResumenSegregacion | null) => void;
};

const DESCARTAR_SEGREGACION = {
  title: 'Descartar cambios sin guardar',
  message: 'Tienes datos escritos sin guardar en la recuperación de segregación. ¿Descartarlos?',
  confirmText: 'Descartar',
  cancelText: 'Seguir editando',
  danger: true,
};

export function BloqueSegregacion({ sitio, nivel, fecha, datos, alSinGuardar, alSaldo }: Props) {
  const { colors } = useTheme();
  const toast = useToast();
  const confirm = useConfirm();
  const puedeEscribir = levelMeets(nivel, 'escritura');
  const esFull = nivel === 'full';

  const [formLote, setFormLote] = useState<FormLoteSegregacion>(() => formLoteSegregacionNuevo('kg'));
  const [mostrarOtro, setMostrarOtro] = useState(false);
  const [editando, setEditando] = useState<Movimiento | null>(null);
  const [formEdit, setFormEdit] = useState<FormEditSegregacion | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [errorGuardar, setErrorGuardar] = useState<string | null>(null);

  const [previos, setPrevios] = useState<{ sitioId: string; fecha: string; movs: Movimiento[] } | null>(null);
  const [cargandoSaldo, setCargandoSaldo] = useState(false);
  const [errorSaldo, setErrorSaldo] = useState<string | null>(null);

  const enVuelo = useRef(false);
  const vivo = useRef(true);
  const editandoRef = useRef<Movimiento | null>(null);
  editandoRef.current = editando;
  const sitioPrevio = useRef(sitio.id);

  useEffect(() => {
    vivo.current = true;
    return () => { vivo.current = false; };
  }, []);

  useEffect(() => {
    if (sitioPrevio.current === sitio.id) return;
    sitioPrevio.current = sitio.id;
    setFormLote(formLoteSegregacionNuevo('kg'));
    setMostrarOtro(false);
    setEditando(null);
    setFormEdit(null);
    setErrorGuardar(null);
  }, [sitio.id]);

  const pedidosSaldo = useRef(secuenciaDePedidos()).current;
  const recargarSaldo = useCallback(async () => {
    if (!fechaValida(fecha)) return;
    const n = pedidosSaldo.nuevo();
    setCargandoSaldo(true);
    setErrorSaldo(null);
    try {
      const d = await cargarDatosReporteCompleto(sitio.id, fecha, fecha);
      if (!vivo.current || !pedidosSaldo.vigente(n)) return;
      setPrevios({ sitioId: sitio.id, fecha, movs: d.anteriores });
    } catch (err: any) {
      if (!vivo.current || !pedidosSaldo.vigente(n)) return;
      setErrorSaldo(err?.message || 'No se pudo cargar el saldo acumulado de patio.');
    } finally {
      if (vivo.current && pedidosSaldo.vigente(n)) setCargandoSaldo(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sitio, fecha]);

  useFocusEffect(useCallback(() => { recargarSaldo(); }, [recargarSaldo]));

  const saldoListo = !!previos && previos.sitioId === sitio.id && previos.fecha === fecha && datos.listasCargadas;
  const saldo = useMemo<ResumenSegregacion | null>(
    () => (saldoListo && previos ? calcularSaldoSegregacion(datos.delDia, previos.movs) : null),
    [saldoListo, previos, datos.delDia],
  );

  useEffect(() => { alSaldo?.(saldo); }, [saldo, alSaldo]);

  const sinGuardarEdit = useMemo(
    () => (editando && formEdit ? !mismoFormulario(formEdit, formEditSegregacionDesde(editando)) : false),
    [editando, formEdit],
  );
  const sinGuardarLote = useMemo(() => loteSegregacionSinGuardar(formLote), [formLote]);
  const sinGuardar = editando ? sinGuardarEdit : sinGuardarLote;
  useEffect(() => { alSinGuardar?.(sinGuardar); }, [sinGuardar, alSinGuardar]);

  const entradasHoy = useMemo(() => recuperacionesDelDia(datos.delDia), [datos.delDia]);
  const otrosSugeridos = useMemo(() => otrosMaterialesSegregacion(datos.listas), [datos.listas]);
  const pastillasEdicion = useMemo(() => pastillasMaterialSegregado(datos.listas), [datos.listas]);
  const itemsMaterial = useMemo(() => datos.listas.filter((i: ItemLista) => i.clase === 'material'), [datos.listas]);

  const guardarLote = async () => {
    if (enVuelo.current || !puedeEscribir) return;
    if (!datos.listasCargadas) {
      const msg = datos.cargando
        ? 'Espera a que terminen de cargar las listas del sitio.'
        : 'Las listas del sitio no cargaron: toca 🔄 Actualizar antes de anotar.';
      setErrorGuardar(msg);
      toast.error(msg);
      return;
    }
    const { errores, renglones } = validarLoteSegregacion(formLote, fecha, datos.listas);
    if (errores.length > 0) {
      setErrorGuardar(errores[0]);
      toast.error(errores[0]);
      return;
    }
    enVuelo.current = true;
    setGuardando(true);
    setErrorGuardar(null);
    const guardadosMat = new Set<string>();
    try {
      for (const r of renglones) {
        await guardarRecuperacionSegregada({ ...r, sitioId: sitio.id });
        if (r.material) guardadosMat.add(norm(r.material));
      }
      if (!vivo.current) return;
      toast.success(
        renglones.length === 1
          ? 'Recuperación del día guardada.'
          : `${renglones.length} materiales recuperados guardados en la jornada.`,
      );
      setFormLote(formLoteSegregacionNuevo(formLote.unidad));
      setMostrarOtro(false);
      datos.recargar();
    } catch (err: any) {
      if (!vivo.current) return;
      const msg = err?.message || NO_SE_GUARDO;
      // Limpia solo las casillas que sí entraron para evitar duplicados al reintentar; conserva las pendientes.
      if (guardadosMat.size > 0) {
        setFormLote((prev) => ({
          ...prev,
          plastico: guardadosMat.has('plastico') ? '' : prev.plastico,
          aluminio: guardadosMat.has('aluminio') ? '' : prev.aluminio,
          cobre: guardadosMat.has('cobre') ? '' : prev.cobre,
          tela: guardadosMat.has('tela') ? '' : prev.tela,
          otroCantidad: prev.otroMaterial.texto && guardadosMat.has(norm(prev.otroMaterial.texto)) ? '' : prev.otroCantidad,
          otroMaterial: prev.otroMaterial.texto && guardadosMat.has(norm(prev.otroMaterial.texto)) ? { texto: '', listaId: null } : prev.otroMaterial,
        }));
      }
      const detalle = guardadosMat.size > 0
        ? `Se guardaron ${guardadosMat.size} de ${renglones.length} materiales; revisa el resto: ${msg}`
        : msg;
      setErrorGuardar(detalle);
      toast.error(detalle);
      datos.recargar();
    } finally {
      enVuelo.current = false;
      if (vivo.current) setGuardando(false);
    }
  };

  const abrirEdicion = (m: Movimiento) => {
    if (enVuelo.current || !puedeEscribir) return;
    if (editandoRef.current?.id === m.id) return;
    const poner = () => {
      if (enVuelo.current || !vivo.current) return;
      setEditando(m);
      setFormEdit(formEditSegregacionDesde(m));
      setErrorGuardar(null);
    };
    if (!sinGuardar) { poner(); return; }
    confirm(DESCARTAR_SEGREGACION).then((descartar) => { if (descartar) poner(); });
  };

  const cancelarEdicion = () => {
    if (enVuelo.current) return;
    const cerrar = () => {
      if (enVuelo.current || !vivo.current) return;
      setEditando(null);
      setFormEdit(null);
      setErrorGuardar(null);
    };
    if (!sinGuardarEdit) { cerrar(); return; }
    confirm(DESCARTAR_SEGREGACION).then((descartar) => { if (descartar) cerrar(); });
  };

  const guardarEdicion = async () => {
    const ed = editandoRef.current;
    if (enVuelo.current || !puedeEscribir || !ed || !formEdit) return;
    if (!datos.listasCargadas) {
      const msg = 'Las listas del sitio no cargaron: toca 🔄 Actualizar antes de guardar.';
      setErrorGuardar(msg);
      toast.error(msg);
      return;
    }
    const { errores, datos: cambio } = validarEditSegregacion(formEdit, fecha, datos.listas, ed);
    if (errores.length > 0) {
      setErrorGuardar(errores[0]);
      toast.error(errores[0]);
      return;
    }
    enVuelo.current = true;
    setGuardando(true);
    setErrorGuardar(null);
    try {
      await guardarRecuperacionSegregada(cambio);
      if (!vivo.current) return;
      toast.success('Recuperación actualizada.');
      setEditando(null);
      setFormEdit(null);
      datos.recargar();
    } catch (err: any) {
      if (!vivo.current) return;
      const msg = err?.message || NO_SE_GUARDO;
      setErrorGuardar(msg);
      toast.error(msg);
      datos.recargar();
    } finally {
      enVuelo.current = false;
      if (vivo.current) setGuardando(false);
    }
  };

  const borrar = async (m: Movimiento) => {
    if (enVuelo.current || nivel !== 'full') return;
    const ok = await confirm({
      title: 'Borrar recuperación segregada',
      message: `¿Borrar ${m.material || 'el registro'} (${textoPesoSegregado(m.toneladas)}) del ${dmy(m.fecha)}? No se puede deshacer.`,
      confirmText: 'Borrar',
      danger: true,
    });
    if (!ok || !vivo.current || enVuelo.current) return;
    enVuelo.current = true;
    setGuardando(true);
    try {
      await borrarMovimiento(m.id);
      if (!vivo.current) return;
      toast.success('Registro de recuperación borrado.');
      if (editandoRef.current?.id === m.id) {
        setEditando(null);
        setFormEdit(null);
      }
      datos.recargar();
    } catch (err: any) {
      if (!vivo.current) return;
      toast.error(err?.message || 'No se borró el registro.');
      datos.recargar();
    } finally {
      enVuelo.current = false;
      if (vivo.current) setGuardando(false);
    }
  };

  const input = {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.sm,
    color: colors.text,
    marginTop: 4,
  } as const;
  const etiqueta = { color: colors.muted, fontSize: 11, fontWeight: '800' as const, marginTop: spacing.xs };
  const pastilla = (on: boolean) => ({
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: on ? colors.brand : colors.border,
    backgroundColor: on ? colors.brand : colors.surface,
  });
  const textoPastilla = (on: boolean) => ({
    color: on ? colors.brandContrast : colors.text,
    fontWeight: '700' as const,
    fontSize: 12,
  });

  return (
    <View style={{ gap: spacing.sm, paddingBottom: spacing.sm, borderBottomWidth: 1, borderBottomColor: colors.border }}>
      {/* ── 1) DISPONIBLE EN PATIO POR MATERIAL ── */}
      <Card>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: spacing.xs }}>
          <Text style={{ color: colors.text, fontWeight: '900', fontSize: 13 }}>
            📦 Disponible en patio al {dmy(fecha)}
          </Text>
          <TouchableOpacity onPress={() => { datos.recargar(); recargarSaldo(); }} disabled={cargandoSaldo || datos.cargando}>
            <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '700' }}>
              {cargandoSaldo ? 'Calculando…' : '🔄 Actualizar saldo'}
            </Text>
          </TouchableOpacity>
        </View>
        <Text style={{ color: colors.muted, fontSize: 11, marginTop: 2 }}>
          Saldo anterior + entradas diarias de segregadores − salidas despachadas (sin alterar despachos históricos).
        </Text>

        {errorSaldo ? (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm, marginTop: spacing.xs }}>
            <Text style={{ color: colors.danger, fontSize: 12, fontWeight: '700', flex: 1, minWidth: 180 }}>
              ⚠️ {errorSaldo}
            </Text>
            <TouchableOpacity
              onPress={recargarSaldo}
              disabled={cargandoSaldo}
              style={{ paddingHorizontal: spacing.sm, paddingVertical: 4, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.danger }}
            >
              <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 12 }}>🔄 Reintentar</Text>
            </TouchableOpacity>
          </View>
        ) : !saldo ? (
          <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.xs }}>Calculando saldo en patio…</Text>
        ) : (
          <>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: spacing.xs }}>
              {saldo.rubros.map((r) => (
                <View
                  key={r.material}
                  style={{
                    flex: 1,
                    minWidth: 145,
                    borderWidth: 1,
                    borderColor: r.disponibleKg > 0 ? colors.brand : colors.border,
                    borderRadius: radius.md,
                    padding: spacing.sm,
                    backgroundColor: colors.surface,
                  }}
                >
                  <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800' }}>
                    {iconoRubroSegregado(r.material)} {r.material}
                  </Text>
                  <Text style={{ color: colors.brandText, fontSize: 15, fontWeight: '900', marginTop: 2 }}>
                    {r.disponibleKg.toLocaleString('es-VE')} kg
                  </Text>
                  <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>
                    {r.disponibleTon.toLocaleString('es-VE', { minimumFractionDigits: 3, maximumFractionDigits: 3 })} t disponibles
                  </Text>
                  <Text style={{ color: colors.muted, fontSize: 10, marginTop: 4 }}>
                    Ant: {r.saldoAnteriorKg.toLocaleString('es-VE')} · +Hoy: {r.recuperadoKg.toLocaleString('es-VE')} · −Sal: {r.despachadoKg.toLocaleString('es-VE')} kg
                  </Text>
                </View>
              ))}
            </View>
            {saldo.avisos.map((av, idx) => (
              <Text key={idx} style={{ color: colors.muted, fontSize: 11, marginTop: 4 }}>
                ℹ️ {av}
              </Text>
            ))}
          </>
        )}
      </Card>

      {/* ── 2) FORMULARIO DE ENTRADA / RECUPERACIÓN DIARIA (SEGREGADORES) ── */}
      {puedeEscribir ? (
        editando && formEdit ? (
          <View style={{ gap: spacing.xs }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm }}>
              <Text style={{ color: colors.text, fontWeight: '900', fontSize: 14, flex: 1 }}>
                ✏️ Editando recuperación del {dmy(editando.fecha)}
              </Text>
              <TouchableOpacity onPress={cancelarEdicion}>
                <Text style={{ color: colors.primary, fontWeight: '800', fontSize: 12 }}>Cancelar</Text>
              </TouchableOpacity>
            </View>

            <Text style={etiqueta}>MATERIAL SEGREGADO</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: 4 }}>
              {pastillasEdicion.map((mat) => {
                const on = norm(formEdit.material.texto) === norm(mat);
                return (
                  <TouchableOpacity
                    key={mat}
                    onPress={() => setFormEdit((prev) => (prev ? {
                      ...prev,
                      material: {
                        texto: mat,
                        listaId: itemsMaterial.find((i) => i.activo && norm(i.nombre.trim()) === norm(mat))?.id ?? null,
                      },
                    } : prev))}
                    style={pastilla(on)}
                  >
                    <Text style={textoPastilla(on)}>{iconoRubroSegregado(mat)} {mat}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <CampoSugerido
              etiqueta="U otro material"
              valor={formEdit.material}
              onChange={(v) => setFormEdit((prev) => (prev ? { ...prev, material: v } : prev))}
              sugerencias={pastillasEdicion}
              items={itemsMaterial}
              placeholder="Plástico, Aluminio, Cobre, Tela…"
            />

            <Text style={etiqueta}>PESO RECUPERADO</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'center' }}>
              <TextInput
                value={formEdit.cantidad}
                onChangeText={(v) => setFormEdit((prev) => (prev ? { ...prev, cantidad: v } : prev))}
                keyboardType="decimal-pad"
                placeholder={formEdit.unidad === 'kg' ? 'Ej. 180' : 'Ej. 0,18'}
                placeholderTextColor={colors.muted}
                style={[input, { flex: 1, minWidth: 130 }]}
              />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginTop: 4 }}>
                {UNIDADES_SEGREGACION.map((u) => {
                  const on = formEdit.unidad === u.key;
                  return (
                    <TouchableOpacity
                      key={u.key}
                      onPress={() => setFormEdit((prev) => (prev ? { ...prev, unidad: u.key } : prev))}
                      style={pastilla(on)}
                    >
                      <Text style={textoPastilla(on)}>{u.label}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
            {conversionVivoSegregacion(formEdit.cantidad, formEdit.unidad) ? (
              <Text style={{ color: colors.success, fontSize: 12, fontWeight: '800' }}>
                {conversionVivoSegregacion(formEdit.cantidad, formEdit.unidad)}
              </Text>
            ) : null}
            {avisoKgSegregacion(formEdit.cantidad, formEdit.unidad) ? (
              <Text style={{ color: colors.warning, fontSize: 12, fontWeight: '800' }}>
                {avisoKgSegregacion(formEdit.cantidad, formEdit.unidad)}
              </Text>
            ) : null}

            <Text style={etiqueta}>CUADRILLA / TURNO / OBSERVACIÓN (OPCIONAL)</Text>
            <TextInput
              value={formEdit.observacion}
              onChangeText={(v) => setFormEdit((prev) => (prev ? { ...prev, observacion: v } : prev))}
              placeholder="Ej. Segregadores turno día, cuadrilla 1…"
              placeholderTextColor={colors.muted}
              style={input}
            />

            <TouchableOpacity
              onPress={() => setFormEdit((prev) => (prev ? { ...prev, esInicial: !prev.esInicial } : prev))}
              style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: 4 }}
            >
              <Text style={{ fontSize: 16 }}>{formEdit.esInicial ? '☑️' : '⬜'}</Text>
              <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700', flex: 1 }}>
                📦 Es inventario inicial en patio (stock físico previo acumulado)
              </Text>
            </TouchableOpacity>

            {errorGuardar ? <Text style={{ color: colors.danger, fontSize: 12, fontWeight: '700' }}>⚠️ {errorGuardar}</Text> : null}

            <TouchableOpacity
              onPress={guardarEdicion}
              disabled={guardando}
              style={{
                backgroundColor: colors.primary,
                borderRadius: radius.md,
                padding: spacing.md,
                alignItems: 'center',
                marginTop: spacing.xs,
                opacity: guardando ? 0.6 : 1,
              }}
            >
              <Text style={{ color: colors.primaryContrast, fontWeight: '900' }}>
                {guardando ? 'Guardando…' : '💾 Guardar cambios'}
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={{ gap: spacing.xs }}>
            <Text style={{ color: colors.text, fontWeight: '900', fontSize: 14 }}>
              📥 Entrada / Recuperación diaria (Segregadores)
            </Text>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              Carga el peso recuperado de los escombros hoy ({dmy(fecha)}). Puedes llenar uno o los cuatro rubros a la vez, y hacer varias pesadas en el día.
            </Text>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs, marginTop: 2 }}>
              <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>UNIDAD DE PESO:</Text>
              {UNIDADES_SEGREGACION.map((u) => {
                const on = formLote.unidad === u.key;
                return (
                  <TouchableOpacity
                    key={u.key}
                    onPress={() => setFormLote((prev) => ({ ...prev, unidad: u.key }))}
                    style={pastilla(on)}
                  >
                    <Text style={textoPastilla(on)}>{u.label}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
              {CAMPOS_RUBROS_BASE.map((r) => {
                const val = formLote[r.campo];
                const eqVivo = conversionVivoSegregacion(val, formLote.unidad);
                const avKg = avisoKgSegregacion(val, formLote.unidad);
                return (
                  <View key={r.campo} style={{ flex: 1, minWidth: 145 }}>
                    <Text style={etiqueta}>
                      {r.icono} {r.material.toUpperCase()} ({formLote.unidad})
                    </Text>
                    <TextInput
                      value={val}
                      onChangeText={(v) => setFormLote((prev) => ({ ...prev, [r.campo]: v }))}
                      keyboardType="decimal-pad"
                      placeholder={formLote.unidad === 'kg' ? r.placeholderKg : r.placeholderTon}
                      placeholderTextColor={colors.muted}
                      style={input}
                    />
                    {eqVivo ? (
                      <Text style={{ color: colors.success, fontSize: 11, fontWeight: '800', marginTop: 2 }}>{eqVivo}</Text>
                    ) : null}
                    {avKg ? (
                      <Text style={{ color: colors.warning, fontSize: 11, fontWeight: '800', marginTop: 2 }}>{avKg}</Text>
                    ) : null}
                  </View>
                );
              })}
            </View>

            <TouchableOpacity
              onPress={() => setMostrarOtro((v) => !v)}
              style={{ alignSelf: 'flex-start', marginTop: 2 }}
            >
              <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '800' }}>
                {mostrarOtro || formLote.otroMaterial.texto || formLote.otroCantidad
                  ? '▲ Ocultar otro material segregado'
                  : '➕ Agregar otro material segregado de la lista'}
              </Text>
            </TouchableOpacity>

            {mostrarOtro || formLote.otroMaterial.texto || formLote.otroCantidad ? (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'flex-start' }}>
                <View style={{ flex: 1, minWidth: 170 }}>
                  <CampoSugerido
                    etiqueta="Otro material"
                    valor={formLote.otroMaterial}
                    onChange={(v) => setFormLote((prev) => ({ ...prev, otroMaterial: v }))}
                    sugerencias={otrosSugeridos}
                    items={itemsMaterial}
                    placeholder="Cartón, bronce…"
                  />
                </View>
                <View style={{ flex: 1, minWidth: 130 }}>
                  <Text style={etiqueta}>PESO ({formLote.unidad})</Text>
                  <TextInput
                    value={formLote.otroCantidad}
                    onChangeText={(v) => setFormLote((prev) => ({ ...prev, otroCantidad: v }))}
                    keyboardType="decimal-pad"
                    placeholder={formLote.unidad === 'kg' ? 'Ej. 75' : 'Ej. 0,075'}
                    placeholderTextColor={colors.muted}
                    style={input}
                  />
                  {conversionVivoSegregacion(formLote.otroCantidad, formLote.unidad) ? (
                    <Text style={{ color: colors.success, fontSize: 11, fontWeight: '800', marginTop: 2 }}>
                      {conversionVivoSegregacion(formLote.otroCantidad, formLote.unidad)}
                    </Text>
                  ) : null}
                  {avisoKgSegregacion(formLote.otroCantidad, formLote.unidad) ? (
                    <Text style={{ color: colors.warning, fontSize: 11, fontWeight: '800', marginTop: 2 }}>
                      {avisoKgSegregacion(formLote.otroCantidad, formLote.unidad)}
                    </Text>
                  ) : null}
                </View>
              </View>
            ) : null}

            <Text style={etiqueta}>CUADRILLA / TURNO / OBSERVACIÓN (OPCIONAL)</Text>
            <TextInput
              value={formLote.observacion}
              onChangeText={(v) => setFormLote((prev) => ({ ...prev, observacion: v }))}
              placeholder="Ej. Segregadores turno día, cuadrilla patio norte…"
              placeholderTextColor={colors.muted}
              style={input}
            />

            <TouchableOpacity
              onPress={() => setFormLote((prev) => ({ ...prev, esInicial: !prev.esInicial }))}
              style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: 4 }}
            >
              <Text style={{ fontSize: 16 }}>{formLote.esInicial ? '☑️' : '⬜'}</Text>
              <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700', flex: 1 }}>
                📦 Es inventario inicial en patio (usar para cargar el stock físico ya acumulado)
              </Text>
            </TouchableOpacity>

            {errorGuardar ? <Text style={{ color: colors.danger, fontSize: 12, fontWeight: '700' }}>⚠️ {errorGuardar}</Text> : null}

            <TouchableOpacity
              onPress={guardarLote}
              disabled={guardando}
              style={{
                backgroundColor: colors.primary,
                borderRadius: radius.md,
                padding: spacing.md,
                alignItems: 'center',
                marginTop: spacing.xs,
                opacity: guardando ? 0.6 : 1,
              }}
            >
              <Text style={{ color: colors.primaryContrast, fontWeight: '900' }}>
                {guardando ? 'Guardando…' : '💾 Guardar recuperación del día'}
              </Text>
            </TouchableOpacity>
            <Text style={{ color: colors.muted, fontSize: 11 }}>
              Se anota en la jornada del {dmy(fecha)}.
            </Text>
          </View>
        )
      ) : null}

      {/* ── 3) LISTA DE LO RECUPERADO EN ESTA JORNADA ── */}
      <View style={{ marginTop: spacing.xs }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ color: colors.text, fontWeight: '900', fontSize: 13, flex: 1 }}>
            📥 Recuperado por segregadores el {dmy(fecha)}
          </Text>
          <TouchableOpacity onPress={datos.recargar}>
            <Text style={{ color: colors.primary, fontSize: 12, fontWeight: '700' }}>🔄 Actualizar</Text>
          </TouchableOpacity>
        </View>
        {datos.cargando && entradasHoy.length === 0 ? (
          <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>Cargando…</Text>
        ) : entradasHoy.length === 0 ? (
          <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
            {datos.errorDatos && !datos.listasCargadas
              ? 'No se sabe todavía (la carga falló).'
              : 'Todavía no hay recuperación de segregadores anotada ese día.'}
          </Text>
        ) : (
          entradasHoy.map((m) => (
            <View
              key={m.id}
              style={{
                flexDirection: 'row',
                alignItems: 'flex-start',
                gap: spacing.xs,
                paddingVertical: spacing.xs,
                borderTopWidth: 1,
                borderTopColor: colors.border,
                marginTop: 4,
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontSize: 13, fontWeight: '800' }}>
                  {iconoRubroSegregado(m.material)} {m.material || 'Sin material'}
                  {esSaldoInicialSegregacion(m) ? ' · 📦 Inventario inicial' : ''}
                </Text>
                <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '700' }}>
                  {textoPesoSegregado(m.toneladas)}
                </Text>
                {m.observacion ? (
                  <Text style={{ color: colors.muted, fontSize: 11, fontStyle: 'italic' }}>📝 {m.observacion}</Text>
                ) : null}
              </View>
              {!guardando && puedeEscribir ? (
                <TouchableOpacity onPress={() => abrirEdicion(m)} style={{ padding: 6 }}>
                  <Text style={{ fontSize: 16 }}>✏️</Text>
                </TouchableOpacity>
              ) : null}
              {!guardando && esFull ? (
                <TouchableOpacity onPress={() => borrar(m)} style={{ padding: 6 }}>
                  <Text style={{ fontSize: 16 }}>🗑️</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ))
        )}
      </View>
    </View>
  );
}

export default BloqueSegregacion;
