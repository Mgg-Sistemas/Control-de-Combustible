// Modal de despacho rápido en Cocina al escanear un QR grupal (`?comida_grupo=<id>`) (14-dic-2026).
// Muestra todos los integrantes activos marcados por defecto, bloquea automáticamente a quienes
// ya retiraron esa comida hoy (anti-duplicidad), permite desmarcar ausentes y despacha en 1 toque.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { spacing, radius } from '../theme';
import { selectAllRows } from '../lib/supabase';
import { MEALS, mealLabel } from '../lib/foodCompanyMeals';
import { MealType } from '../types/database';
import {
  ComidaQrGrupo,
  ComidaQrGrupoMiembro,
  EmpleadoGrupoQr,
  EntregaDiaMin,
  clasificarParaDespachoGrupal,
  cupoEfectivoGrupoQr,
  nombreCompletoEmpleadoQr,
  obtenerLimiteComidasGrupoQr,
  resolverIntegrantesGrupoQr,
  resumenCupoDiaGrupoQr,
} from '../lib/comidaQrGrupos';
import { cargarGruposQrComida, despacharGrupoQrComida } from '../lib/comidaQrGruposDb';
import { DEFAULT_GRUPOS_APARTADOS, type GrupoApartadoConfig } from '../lib/nominaGrupos';
import { leerGruposApartados } from '../lib/nominaGruposStorage';

type Props = {
  grupoId: string | null;
  onClose: () => void;
  hoy: string;
  comidaInicial: Exclude<MealType, 'otros'>;
  encargadoPorEmpleado?: Map<string, string> | null;
  createdBy?: string | null;
  createdByName?: string | null;
  onDespachado: (resumen: { mealType: Exclude<MealType, 'otros'>; despachados: number; extras?: number; adicionalesCupo?: number; duplicados: number; grupoNombre: string }) => void;
};

const horaCaracas = (iso?: string | null) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('es-VE', {
    timeZone: 'America/Caracas',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(d);
};

export function ComidaQrGrupoDespachoModal({
  grupoId,
  onClose,
  hoy,
  comidaInicial,
  encargadoPorEmpleado,
  createdBy,
  createdByName,
  onDespachado,
}: Props) {
  const { colors } = useTheme();
  const [mealType, setMealType] = useState<Exclude<MealType, 'otros'>>(comidaInicial);
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [grupo, setGrupo] = useState<ComidaQrGrupo | null>(null);
  const [miembros, setMiembros] = useState<ComidaQrGrupoMiembro[]>([]);
  const [empleados, setEmpleados] = useState<EmpleadoGrupoQr[]>([]);
  const [gruposApartados, setGruposApartados] = useState<GrupoApartadoConfig[]>(DEFAULT_GRUPOS_APARTADOS);
  const [entregasHoy, setEntregasHoy] = useState<EntregaDiaMin[]>([]);
  const [desmarcados, setDesmarcados] = useState<Set<string>>(new Set());
  const [extrasMarcados, setExtrasMarcados] = useState<Set<string>>(new Set());
  const [motivoExtra, setMotivoExtra] = useState('');
  const [racionesAdic, setRacionesAdic] = useState(0);

  const cargar = useCallback(async () => {
    if (!grupoId) return;
    setCargando(true);
    setError(null);
    setDesmarcados(new Set());
    setExtrasMarcados(new Set());
    setMotivoExtra('');
    setRacionesAdic(0);
    try {
      const [gRes, empRows, distRows, payCos, grpsAp] = await Promise.all([
        cargarGruposQrComida(),
        selectAllRows('employees', 'id, first_name, last_name, cedula, cargo, department, status, payroll_company_id'),
        selectAllRows('food_distributions', 'id, employee_id, meal_type, meals, delivered_at, note', (q) => q.eq('distribution_date', hoy)),
        selectAllRows('payroll_companies', 'id, name').catch(() => []),
        leerGruposApartados().catch(() => DEFAULT_GRUPOS_APARTADOS),
      ]);
      const payMap = new Map<string, string>();
      (payCos as any[]).forEach((p) => {
        if (p?.id && p?.name) payMap.set(String(p.id), String(p.name));
      });
      const found = gRes.grupos.find((x) => x.id === grupoId) ?? null;
      if (!found) {
        setGrupo(null);
        setError('Este QR grupal no existe o fue eliminado.');
      } else if (!found.active) {
        setGrupo(found);
        setError(`El QR grupal «${found.nombre}» está desactivado.`);
      } else {
        setGrupo(found);
      }
      setMiembros(gRes.miembros);
      setGruposApartados(grpsAp);
      setEmpleados(
        (empRows as any[]).map((e) => ({
          ...e,
          payroll_company_name: e.payroll_company_id ? (payMap.get(String(e.payroll_company_id)) ?? null) : null,
        })) as EmpleadoGrupoQr[],
      );
      setEntregasHoy(distRows as EntregaDiaMin[]);
    } catch (e: any) {
      setError(`No se pudo cargar el grupo: ${e?.message ?? 'revisa la conexión'}`);
    } finally {
      setCargando(false);
    }
  }, [grupoId, hoy]);

  useEffect(() => {
    if (grupoId) {
      setMealType(comidaInicial);
      cargar();
    }
  }, [grupoId, comidaInicial, cargar]);

  const integrantes = useMemo(
    () => (grupo ? resolverIntegrantesGrupoQr(grupo, empleados, miembros, gruposApartados) : []),
    [grupo, empleados, miembros, gruposApartados],
  );

  const { listos, yaRetiraron } = useMemo(
    () => clasificarParaDespachoGrupal(integrantes, entregasHoy, mealType),
    [integrantes, entregasHoy, mealType],
  );

  const seleccionados = useMemo(
    () => listos.filter((e) => !desmarcados.has(e.id)),
    [listos, desmarcados],
  );

  const extrasSeleccionados = useMemo(
    () => yaRetiraron.filter((item) => extrasMarcados.has(item.emp.id)),
    [yaRetiraron, extrasMarcados],
  );

  const limiteComidas = useMemo(
    () => (grupo ? obtenerLimiteComidasGrupoQr(grupo) : null),
    [grupo],
  );
  const cupoTotal = useMemo(
    () => (grupo ? cupoEfectivoGrupoQr(grupo, integrantes.length) : integrantes.length),
    [grupo, integrantes.length],
  );
  const resumenCupo = useMemo(
    () => resumenCupoDiaGrupoQr(integrantes, entregasHoy, { limiteComidas, grupoId: grupo?.id }),
    [integrantes, entregasHoy, limiteComidas, grupo?.id],
  );
  const cupoComidaActual = resumenCupo.porComida[mealType];
  const cupoAdicionalMax = useMemo(() => {
    if (!limiteComidas || limiteComidas <= integrantes.length) return 0;
    return Math.max(0, cupoComidaActual.disponibles - seleccionados.length);
  }, [limiteComidas, integrantes.length, cupoComidaActual.disponibles, seleccionados.length]);
  const racionesAdicEfectivas = Math.min(racionesAdic, cupoAdicionalMax);

  const totalADespachar = seleccionados.length + extrasSeleccionados.length + racionesAdicEfectivas;

  const togglePersona = (id: string) => {
    setDesmarcados((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleExtra = (id: string) => {
    setExtrasMarcados((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const despachar = async () => {
    if (!grupo || !grupo.active || totalADespachar === 0) return;
    setGuardando(true);
    setError(null);
    try {
      const res = await despacharGrupoQrComida({
        grupo,
        empleados: seleccionados,
        empleadosExtra: extrasSeleccionados.map((x) => ({ emp: x.emp, entregaId: x.entregaId })),
        racionesAdicionales: racionesAdicEfectivas,
        motivoExtra: motivoExtra.trim() || null,
        mealType,
        fecha: hoy,
        encargadoPorEmpleado,
        createdBy,
        createdByName,
      });
      if (res.errores.length > 0 && res.despachados === 0 && res.extras === 0 && res.adicionalesCupo === 0) {
        setError(`❌ No se pudo despachar: ${res.errores[0]}`);
        return;
      }
      onDespachado({
        mealType,
        despachados: res.despachados,
        extras: res.extras,
        adicionalesCupo: res.adicionalesCupo,
        duplicados: res.duplicados,
        grupoNombre: grupo.nombre,
      });
      onClose();
    } finally {
      setGuardando(false);
    }
  };

  const chip = (activo: boolean) => ({
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: activo ? colors.brand : colors.border,
    backgroundColor: activo ? colors.brand : colors.surface,
  });
  const chipTxt = (activo: boolean) => ({
    color: activo ? colors.brandContrast : colors.text,
    fontWeight: '800' as const,
    fontSize: 12,
  });

  return (
    <Modal visible={Boolean(grupoId)} transparent animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
        <View style={{ backgroundColor: colors.background, borderTopLeftRadius: radius.lg, borderTopRightRadius: radius.lg, maxHeight: '90%', padding: spacing.lg }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.text, fontWeight: '900', fontSize: 17 }}>
                👥 QR GRUPAL{grupo ? `: ${grupo.nombre.toUpperCase()}` : ''}
              </Text>
              <Text style={{ color: colors.muted, fontSize: 12 }}>
                {integrantes.length} integrante(s) activo(s){limiteComidas ? ` · Comidas disponibles: ${cupoTotal}` : ''} · {hoy}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={{ paddingHorizontal: spacing.sm, paddingVertical: 6 }}>
              <Text style={{ color: colors.brandText, fontWeight: '800' }}>Cerrar ✕</Text>
            </TouchableOpacity>
          </View>

          {cargando ? (
            <View style={{ paddingVertical: 40, alignItems: 'center' }}>
              <ActivityIndicator color={colors.brand} size="large" />
              <Text style={{ color: colors.muted, marginTop: spacing.sm }}>Cargando integrantes y entregas de hoy…</Text>
            </View>
          ) : error && !grupo?.active ? (
            <View style={{ paddingVertical: spacing.md }}>
              <Text style={{ color: colors.danger, fontWeight: '700' }}>❌ {error}</Text>
            </View>
          ) : (
            <ScrollView showsVerticalScrollIndicator={false}>
              <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginBottom: 6 }}>
                ELIGE LA COMIDA A DESPACHAR
              </Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.md }}>
                {MEALS.map((m) => (
                  <TouchableOpacity
                    key={m.key}
                    onPress={() => { setMealType(m.key as Exclude<MealType, 'otros'>); setDesmarcados(new Set()); setExtrasMarcados(new Set()); setRacionesAdic(0); }}
                    style={chip(mealType === m.key)}
                  >
                    <Text style={chipTxt(mealType === m.key)}>{m.icon} {m.label}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {error ? (
                <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 12, marginBottom: spacing.sm }}>{error}</Text>
              ) : null}

              {/* Resumen rápido */}
              <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap', marginBottom: spacing.sm }}>
                <View style={{ flex: 1, minWidth: 130, padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.success, backgroundColor: colors.surfaceAlt }}>
                  <Text style={{ color: colors.success, fontWeight: '900', fontSize: 18 }}>{seleccionados.length}</Text>
                  <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>✅ LISTOS A DESPACHAR</Text>
                </View>
                <View style={{ flex: 1, minWidth: 130, padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.warning, backgroundColor: colors.surfaceAlt }}>
                  <Text style={{ color: colors.warning, fontWeight: '900', fontSize: 18 }}>{yaRetiraron.length}</Text>
                  <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>⚠️ YA RETIRARON HOY</Text>
                </View>
              </View>

              {/* Listos para despachar (todos marcados por defecto; toca para desmarcar ausentes) */}
              {listos.length > 0 ? (
                <View style={{ marginBottom: spacing.md }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                    <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>
                      ✅ Integrantes listos (toca para desmarcar si alguien faltó)
                    </Text>
                    <TouchableOpacity onPress={() => setDesmarcados(desmarcados.size > 0 ? new Set() : new Set(listos.map((x) => x.id)))}>
                      <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11 }}>
                        {desmarcados.size > 0 ? 'Marcar todos' : 'Desmarcar todos'}
                      </Text>
                    </TouchableOpacity>
                  </View>
                  <View style={{ gap: 4 }}>
                    {listos.map((emp) => {
                      const marcado = !desmarcados.has(emp.id);
                      return (
                        <TouchableOpacity
                          key={emp.id}
                          onPress={() => togglePersona(emp.id)}
                          style={{
                            flexDirection: 'row',
                            alignItems: 'center',
                            gap: 8,
                            paddingVertical: 7,
                            paddingHorizontal: spacing.sm,
                            borderRadius: radius.sm,
                            borderWidth: 1,
                            borderColor: marcado ? colors.brand : colors.border,
                            backgroundColor: marcado ? colors.brand + '18' : colors.surface,
                          }}
                        >
                          <Text style={{ fontSize: 15 }}>{marcado ? '☑️' : '⬜'}</Text>
                          <View style={{ flex: 1 }}>
                            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>{nombreCompletoEmpleadoQr(emp)}</Text>
                            <Text style={{ color: colors.muted, fontSize: 11 }}>
                              {[emp.cedula ? `C.I. ${emp.cedula}` : '', emp.cargo].filter(Boolean).join(' · ')}
                            </Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ) : (
                <Text style={{ color: colors.warning, fontWeight: '700', fontSize: 13, marginBottom: spacing.md }}>
                  ⚠️ Todos los integrantes activos de este grupo ya retiraron {mealLabel(mealType).toLowerCase()} hoy.
                </Text>
              )}

              {/* Ya retiraron hoy — con check opcional de excepción (Comida extra +1) */}
              {yaRetiraron.length > 0 ? (
                <View style={{ marginBottom: spacing.md, gap: 4 }}>
                  <Text style={{ color: colors.muted, fontWeight: '800', fontSize: 12, marginBottom: 2 }}>
                    ⚠️ Ya retiraron {mealLabel(mealType).toLowerCase()} hoy (se omiten automáticamente · marca la casilla solo para comida extra autorizada)
                  </Text>
                  {yaRetiraron.map(({ emp, meals, delivered_at }) => {
                    const marcadoExtra = extrasMarcados.has(emp.id);
                    return (
                      <TouchableOpacity
                        key={emp.id}
                        onPress={() => toggleExtra(emp.id)}
                        style={{
                          flexDirection: 'row',
                          alignItems: 'center',
                          gap: 8,
                          paddingVertical: 6,
                          paddingHorizontal: spacing.sm,
                          borderRadius: radius.sm,
                          borderWidth: 1,
                          borderColor: marcadoExtra ? colors.warning : colors.border,
                          backgroundColor: marcadoExtra ? colors.warning + '18' : colors.surface,
                        }}
                      >
                        <Text style={{ fontSize: 14 }}>{marcadoExtra ? '☑️' : '⬜'}</Text>
                        <View style={{ flex: 1 }}>
                          <Text style={{ color: colors.text, fontSize: 12, fontWeight: marcadoExtra ? '800' : '600' }}>
                            {nombreCompletoEmpleadoQr(emp)}{delivered_at ? ` · ${horaCaracas(delivered_at)}` : ''}{meals > 1 ? ` (×${meals})` : ''}
                          </Text>
                          <Text style={{ color: marcadoExtra ? colors.warning : colors.muted, fontSize: 10.5, fontWeight: '700' }}>
                            {marcadoExtra ? '✅ Excepción autorizada: entregar +1 comida extra' : 'Omitido · toca para autorizar comida extra (+1)'}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                  {extrasSeleccionados.length > 0 ? (
                    <TextInput
                      value={motivoExtra}
                      onChangeText={setMotivoExtra}
                      placeholder="Motivo de excepción / quién autoriza (opcional)…"
                      placeholderTextColor={colors.muted}
                      style={{
                        marginTop: 4,
                        backgroundColor: colors.surface,
                        borderWidth: 1,
                        borderColor: colors.warning,
                        borderRadius: radius.sm,
                        paddingHorizontal: spacing.sm,
                        paddingVertical: 7,
                        color: colors.text,
                        fontSize: 12,
                      }}
                    />
                  ) : null}
                </View>
              ) : null}

              {/* Cupo adicional autorizado por límite personalizado (ej. 50 comidas para 40 integrantes) */}
              {limiteComidas && limiteComidas > integrantes.length ? (
                <View style={{ marginBottom: spacing.md, padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.accent, backgroundColor: colors.surfaceAlt, gap: 6 }}>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>
                    🍽️ Cupo adicional autorizado (límite {limiteComidas} vs. {integrantes.length} integrantes)
                  </Text>
                  <Text style={{ color: colors.muted, fontSize: 11 }}>
                    Retiradas del cupo adicional hoy: {cupoComidaActual.adicionalesCupo} · Disponibles ahora: {cupoAdicionalMax}
                  </Text>
                  {cupoAdicionalMax > 0 ? (
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                      <TouchableOpacity
                        onPress={() => setRacionesAdic((v) => Math.max(0, v - 1))}
                        style={{ paddingHorizontal: 14, paddingVertical: 6, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface }}
                      >
                        <Text style={{ color: colors.text, fontWeight: '900', fontSize: 15 }}>−</Text>
                      </TouchableOpacity>
                      <Text style={{ color: colors.text, fontWeight: '900', fontSize: 16, minWidth: 32, textAlign: 'center' }}>
                        {racionesAdicEfectivas}
                      </Text>
                      <TouchableOpacity
                        onPress={() => setRacionesAdic((v) => Math.min(cupoAdicionalMax, v + 1))}
                        style={{ paddingHorizontal: 14, paddingVertical: 6, borderRadius: radius.sm, borderWidth: 1, borderColor: colors.brand, backgroundColor: colors.brand }}
                      >
                        <Text style={{ color: colors.brandContrast, fontWeight: '900', fontSize: 15 }}>+</Text>
                      </TouchableOpacity>
                      <Text style={{ color: colors.muted, fontSize: 11, flex: 1 }}>
                        ración(es) extra del cupo a entregar ahora
                      </Text>
                    </View>
                  ) : null}
                </View>
              ) : null}

              <TouchableOpacity
                disabled={guardando || totalADespachar === 0}
                onPress={despachar}
                style={{
                  backgroundColor: colors.brand,
                  borderRadius: radius.md,
                  paddingVertical: 14,
                  alignItems: 'center',
                  opacity: guardando || totalADespachar === 0 ? 0.5 : 1,
                  marginBottom: spacing.md,
                }}
              >
                <Text style={{ color: colors.brandContrast, fontWeight: '900', fontSize: 14 }}>
                  {guardando
                    ? '⏳ Despachando…'
                    : extrasSeleccionados.length > 0 || racionesAdicEfectivas > 0
                      ? `🍽️ Despachar ${mealLabel(mealType).toUpperCase()} (${totalADespachar} total)`
                      : `🍽️ Despachar ${mealLabel(mealType).toUpperCase()} a todos (${seleccionados.length})`}
                </Text>
              </TouchableOpacity>
            </ScrollView>
          )}
        </View>
      </View>
    </Modal>
  );
}
