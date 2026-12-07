// Pestaña «📄 Planilla PDVSA» dentro de Combustible (07-dic-2026).
// Genera automáticamente la planilla oficial PDVSA «VOLUMEN DE COMBUSTIBLES DESPACHADOS A ENTES PÚBLICOS DEL ESTADO»
// separada por chofer de camión de combustible (tanque responsable con respaldo en el usuario),
// con encabezado editable, vista previa de filas con edición rápida y exportación PDF horizontal lista para firmar.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Card } from '../ui';
import { DateField } from '../DateField';
import { useTheme } from '../../theme/ThemeContext';
import { spacing, radius } from '../../theme';
import { selectAllRows } from '../../lib/supabase';
import { caracasParts } from '../../lib/jornada';
import { exportPdf } from '../../lib/pdf';
import {
  DespachoPlanillaFuente,
  ENCABEZADO_PDVSA_BASE,
  EmpleadoPdvsa,
  EmpresaPdvsa,
  OverrideFilaPdvsa,
  PerfilPdvsa,
  TanquePdvsa,
  construirFilasPlanillaPdvsa,
  extraerOpcionesChoferes,
  formatearFechaDmyPdvsa,
} from '../../lib/planillaPdvsa';
import { HojaPlanillaPdvsa, construirHtmlPlanillaPdvsa } from '../../lib/planillaPdvsaPdf';

const STORAGE_KEY = 'sos_planilla_pdvsa_header_v1';

type HeaderPrefs = {
  estacionServicio: string;
  codigoSap: string;
  direccion: string;
  estado: string;
};

function leerHeaderPrefs(): HeaderPrefs {
  if (Platform.OS === 'web') {
    try {
      const raw = (globalThis as any).localStorage?.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          estacionServicio: String(parsed.estacionServicio ?? ENCABEZADO_PDVSA_BASE.estacionServicio),
          codigoSap: String(parsed.codigoSap ?? ''),
          direccion: String(parsed.direccion ?? ENCABEZADO_PDVSA_BASE.direccion),
          estado: String(parsed.estado ?? ENCABEZADO_PDVSA_BASE.estado),
        };
      }
    } catch { /* sin storage */ }
  }
  return { ...ENCABEZADO_PDVSA_BASE };
}

function guardarHeaderPrefs(p: HeaderPrefs) {
  if (Platform.OS !== 'web') return;
  try {
    (globalThis as any).localStorage?.setItem(STORAGE_KEY, JSON.stringify(p));
  } catch { /* ignorar */ }
}

const fmtL = (n: number) =>
  (Math.round((Number(n) || 0) * 100) / 100).toLocaleString('es-VE', { minimumFractionDigits: 0, maximumFractionDigits: 2 });

export default function PlanillaPdvsaPanel() {
  const { colors } = useTheme();
  const hoy = useMemo(() => caracasParts(new Date()).iso, []);

  const [desde, setDesde] = useState(hoy);
  const [hasta, setHasta] = useState(hoy);
  const [cargando, setCargando] = useState(false);
  const [exportando, setExportando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  const [despachos, setDespachos] = useState<DespachoPlanillaFuente[]>([]);
  const [tanques, setTanques] = useState<TanquePdvsa[]>([]);
  const [empresas, setEmpresas] = useState<EmpresaPdvsa[]>([]);
  const [empleados, setEmpleados] = useState<EmpleadoPdvsa[]>([]);
  const [perfiles, setPerfiles] = useState<PerfilPdvsa[]>([]);

  const [choferClave, setChoferClave] = useState<string>('');
  const [headerOpen, setHeaderOpen] = useState(true);
  const [prefs, setPrefs] = useState<HeaderPrefs>(() => leerHeaderPrefs());
  const [repNombre, setRepNombre] = useState('');
  const [repCi, setRepCi] = useState('');
  const [overrides, setOverrides] = useState<Record<string, OverrideFilaPdvsa>>({});
  const [editFilaId, setEditFilaId] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    setAviso(null);
    const d1 = desde <= hasta ? desde : hasta;
    const d2 = desde <= hasta ? hasta : desde;
    try {
      const [dispRows, tankRows, compRows, empRows, profRows] = await Promise.all([
        selectAllRows(
          'dispatches',
          '*, machine:machinery_id(code, plate, tipo, clasificacion, machinery_type, company_id, operator_id), vehicle:vehicle_id(plate, name, brand, model, vehicle_type, clasificacion, company_id, encargado), tank:tank_id(id, name, fuel, responsable, chofer, active)',
          (q) => q.gte('dispatch_date', d1).lte('dispatch_date', d2),
        ),
        selectAllRows('tanks', 'id, name, fuel, responsable, chofer, active').catch(() => []),
        selectAllRows('companies', 'id, name, rif').catch(() => []),
        selectAllRows('employees', 'id, first_name, last_name, cedula').catch(() => []),
        selectAllRows('profiles', 'id, full_name, role').catch(() => []),
      ]);
      setDespachos(dispRows as DespachoPlanillaFuente[]);
      setTanques(tankRows as TanquePdvsa[]);
      setEmpresas(compRows as EmpresaPdvsa[]);
      setEmpleados(empRows as EmpleadoPdvsa[]);
      setPerfiles(profRows as PerfilPdvsa[]);
    } catch (e: any) {
      setAviso(`❌ No se pudieron cargar los despachos: ${e?.message ?? 'revisa la conexión'}`);
    } finally {
      setCargando(false);
    }
  }, [desde, hasta]);

  useEffect(() => { cargar(); }, [cargar]);

  const empresasPorId = useMemo(() => new Map(empresas.map((e) => [e.id, e])), [empresas]);
  const perfilesPorId = useMemo(() => new Map(perfiles.map((p) => [p.id, p])), [perfiles]);

  const opcionesChoferes = useMemo(
    () => extraerOpcionesChoferes(despachos, tanques, perfilesPorId, empleados),
    [despachos, tanques, perfilesPorId, empleados],
  );

  // Seleccionar automáticamente el primer chofer disponible y prellenar Representante E/S (editable)
  useEffect(() => {
    if (!opcionesChoferes.length) return;
    const existe = opcionesChoferes.find((c) => c.clave === choferClave);
    if (!existe) {
      const primero = opcionesChoferes.find((c) => c.conteo > 0) ?? opcionesChoferes[0];
      setChoferClave(primero.clave);
      setRepNombre(primero.nombre);
      setRepCi(primero.ci);
    }
  }, [opcionesChoferes, choferClave]);

  const seleccionarChofer = (clave: string) => {
    setChoferClave(clave);
    setEditFilaId(null);
    const opt = opcionesChoferes.find((c) => c.clave === clave);
    if (opt) {
      setRepNombre(opt.nombre);
      setRepCi(opt.ci);
    }
  };

  const actualizarPref = (campo: keyof HeaderPrefs, val: string) => {
    setPrefs((prev) => {
      const next = { ...prev, [campo]: val };
      guardarHeaderPrefs(next);
      return next;
    });
  };

  const actualizarOverride = (id: string, campo: keyof OverrideFilaPdvsa, val: string) => {
    setOverrides((prev) => ({
      ...prev,
      [id]: { ...(prev[id] ?? {}), [campo]: val },
    }));
  };

  const choferActual = useMemo(
    () => opcionesChoferes.find((c) => c.clave === choferClave) ?? null,
    [opcionesChoferes, choferClave],
  );

  const fechaTexto = useMemo(() => {
    const d1 = desde <= hasta ? desde : hasta;
    const d2 = desde <= hasta ? hasta : desde;
    return d1 === d2 ? formatearFechaDmyPdvsa(d1) : `${formatearFechaDmyPdvsa(d1)} al ${formatearFechaDmyPdvsa(d2)}`;
  }, [desde, hasta]);

  const resultado = useMemo(() => {
    if (!choferClave) return { filas: [], totalGasolina: 0, totalDiesel: 0 };
    return construirFilasPlanillaPdvsa(despachos, {
      choferClave,
      empresasPorId,
      perfilesPorId,
      empleados,
      overrides,
    });
  }, [despachos, choferClave, empresasPorId, perfilesPorId, empleados, overrides]);

  const exportarUna = async () => {
    if (!choferActual) { setAviso('⚠️ Selecciona un chofer de camión de combustible.'); return; }
    setExportando(true);
    setAviso(null);
    try {
      const hoja: HojaPlanillaPdvsa = {
        encabezado: {
          ...prefs,
          fecha: fechaTexto,
          representanteNombre: repNombre.trim(),
          representanteCi: repCi.trim(),
        },
        filas: resultado.filas,
        totalGasolina: resultado.totalGasolina,
        totalDiesel: resultado.totalDiesel,
      };
      const html = construirHtmlPlanillaPdvsa([hoja]);
      const nombreLimpio = choferActual.nombre.replace(/\s+/g, '_');
      await exportPdf(html, `Planilla_PDVSA_${nombreLimpio}_${desde === hasta ? desde : `${desde}_a_${hasta}`}`);
    } catch (e: any) {
      setAviso(`❌ No se pudo generar el PDF: ${e?.message ?? 'intenta de nuevo'}`);
    } finally {
      setExportando(false);
    }
  };

  const exportarTodasSeparadas = async () => {
    const conDatos = opcionesChoferes.filter((c) => c.conteo > 0);
    if (!conDatos.length) { setAviso('⚠️ No hay despachos en el rango de fechas elegido.'); return; }
    setExportando(true);
    setAviso(null);
    try {
      const hojas: HojaPlanillaPdvsa[] = conDatos.map((c) => {
        const res = construirFilasPlanillaPdvsa(despachos, {
          choferClave: c.clave,
          empresasPorId,
          perfilesPorId,
          empleados,
          overrides,
        });
        return {
          encabezado: {
            ...prefs,
            fecha: fechaTexto,
            representanteNombre: c.clave === choferClave ? repNombre.trim() : c.nombre,
            representanteCi: c.clave === choferClave ? repCi.trim() : c.ci,
          },
          filas: res.filas,
          totalGasolina: res.totalGasolina,
          totalDiesel: res.totalDiesel,
        };
      });
      const html = construirHtmlPlanillaPdvsa(hojas);
      await exportPdf(html, `Planillas_PDVSA_Separadas_${desde === hasta ? desde : `${desde}_a_${hasta}`}`);
    } catch (e: any) {
      setAviso(`❌ No se pudo generar el PDF: ${e?.message ?? 'intenta de nuevo'}`);
    } finally {
      setExportando(false);
    }
  };

  const input = {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: 8,
    color: colors.text,
    fontSize: 13,
  } as const;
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
    fontWeight: '700' as const,
    fontSize: 12,
  });

  const conDespachosCount = opcionesChoferes.filter((c) => c.conteo > 0).length;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={{ padding: spacing.md, gap: spacing.sm, paddingBottom: 40 }}>
      {aviso ? (
        <TouchableOpacity
          onPress={() => setAviso(null)}
          style={{
            backgroundColor: colors.surfaceAlt,
            borderLeftWidth: 4,
            borderLeftColor: aviso.startsWith('❌') ? colors.danger : colors.warning,
            borderRadius: radius.md,
            padding: spacing.sm,
          }}
        >
          <Text style={{ color: colors.text, fontSize: 13 }}>{aviso}</Text>
        </TouchableOpacity>
      ) : null}

      <Card>
        <Text style={{ color: colors.text, fontWeight: '900', fontSize: 16 }}>
          📄 PLANILLA OFICIAL PDVSA
        </Text>
        <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2, marginBottom: spacing.sm }}>
          Volumen de combustibles despachados a entes públicos del Estado. Se separa automáticamente por chofer de camión de combustible (tanque responsable con respaldo en el usuario).
        </Text>

        {/* Rango de fecha */}
        <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap', marginBottom: spacing.sm }}>
          <View style={{ flex: 1, minWidth: 150 }}>
            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700', marginBottom: 4 }}>DESDE</Text>
            <DateField value={desde} onChange={(v) => { setDesde(v); if (v > hasta) setHasta(v); }} />
          </View>
          <View style={{ flex: 1, minWidth: 150 }}>
            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700', marginBottom: 4 }}>HASTA</Text>
            <DateField value={hasta} onChange={(v) => { setHasta(v); if (v < desde) setDesde(v); }} />
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginBottom: spacing.sm }}>
          <TouchableOpacity onPress={() => { setDesde(hoy); setHasta(hoy); }} style={chip(desde === hoy && hasta === hoy)}>
            <Text style={chipTxt(desde === hoy && hasta === hoy)}>📅 Hoy</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={cargar} style={chip(false)}>
            <Text style={chipTxt(false)}>🔄 Actualizar</Text>
          </TouchableOpacity>
        </View>

        {/* Selector de Chofer de Camión de Combustible */}
        <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700', marginBottom: 6 }}>
          PLANILLA INDEPENDIENTE POR CHOFER DE CAMIÓN DE COMBUSTIBLE
        </Text>
        {cargando && opcionesChoferes.length === 0 ? (
          <ActivityIndicator color={colors.brand} style={{ marginVertical: spacing.sm }} />
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
            {opcionesChoferes.map((c) => {
              const on = c.clave === choferClave;
              const totL = c.gasolina + c.diesel;
              return (
                <TouchableOpacity key={c.clave} onPress={() => seleccionarChofer(c.clave)} style={chip(on)}>
                  <Text style={chipTxt(on)}>
                    🚛 {c.nombre} ({c.conteo} · {fmtL(totL)} L)
                  </Text>
                </TouchableOpacity>
              );
            })}
            {opcionesChoferes.length === 0 ? (
              <Text style={{ color: colors.muted, fontSize: 12 }}>No se encontraron tanques ni despachos en estas fechas.</Text>
            ) : null}
          </View>
        )}
      </Card>

      {/* Datos del encabezado y pie (prellenados y editables) */}
      <Card>
        <TouchableOpacity
          onPress={() => setHeaderOpen((v) => !v)}
          style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
        >
          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>
            📝 Encabezado y Representante E/S (prellenado y editable)
          </Text>
          <Text style={{ color: colors.muted, fontWeight: '700', fontSize: 12 }}>{headerOpen ? '▲ Ocultar' : '▼ Editar'}</Text>
        </TouchableOpacity>

        {headerOpen ? (
          <View style={{ marginTop: spacing.sm, gap: spacing.xs }}>
            <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
              <View style={{ flex: 2, minWidth: 200 }}>
                <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Estación de Servicio</Text>
                <TextInput value={prefs.estacionServicio} onChangeText={(v) => actualizarPref('estacionServicio', v)} style={input} placeholderTextColor={colors.muted} />
              </View>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Código SAP</Text>
                <TextInput value={prefs.codigoSap} onChangeText={(v) => actualizarPref('codigoSap', v)} placeholder="Ej. 100234" style={input} placeholderTextColor={colors.muted} />
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
              <View style={{ flex: 2, minWidth: 200 }}>
                <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Dirección</Text>
                <TextInput value={prefs.direccion} onChangeText={(v) => actualizarPref('direccion', v)} style={input} placeholderTextColor={colors.muted} />
              </View>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Estado</Text>
                <TextInput value={prefs.estado} onChangeText={(v) => actualizarPref('estado', v)} style={input} placeholderTextColor={colors.muted} />
              </View>
            </View>
            <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap', paddingTop: spacing.xs, borderTopWidth: 1, borderTopColor: colors.border }}>
              <View style={{ flex: 2, minWidth: 200 }}>
                <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Representante de la E/S (pie de planilla)</Text>
                <TextInput value={repNombre} onChangeText={setRepNombre} placeholder="Nombre y apellido" style={input} placeholderTextColor={colors.muted} />
              </View>
              <View style={{ flex: 1, minWidth: 130 }}>
                <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>C.I. del Representante E/S</Text>
                <TextInput value={repCi} onChangeText={setRepCi} placeholder="Ej. 12345678" style={input} placeholderTextColor={colors.muted} />
              </View>
            </View>
          </View>
        ) : null}
      </Card>

      {/* Botones de exportación */}
      <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
        <TouchableOpacity
          disabled={exportando || !choferActual}
          onPress={exportarUna}
          style={{
            flex: 1,
            minWidth: 220,
            backgroundColor: colors.brand,
            borderRadius: radius.md,
            paddingVertical: spacing.md,
            paddingHorizontal: spacing.md,
            alignItems: 'center',
            opacity: exportando || !choferActual ? 0.6 : 1,
          }}
        >
          <Text style={{ color: colors.brandContrast, fontWeight: '900', fontSize: 13 }}>
            {exportando ? '⏳ Generando PDF…' : `📄 Vista previa / PDF de ${choferActual?.nombre ?? 'chofer'}`}
          </Text>
        </TouchableOpacity>

        {conDespachosCount > 1 ? (
          <TouchableOpacity
            disabled={exportando}
            onPress={exportarTodasSeparadas}
            style={{
              borderWidth: 1.5,
              borderColor: colors.brand,
              backgroundColor: colors.surface,
              borderRadius: radius.md,
              paddingVertical: spacing.md,
              paddingHorizontal: spacing.md,
              alignItems: 'center',
              opacity: exportando ? 0.6 : 1,
            }}
          >
            <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 13 }}>
              📋 Generar todas por separado ({conDespachosCount})
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Vista previa de despachos que entrarán en la planilla */}
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.xs }}>
          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14 }}>
            🚛 {choferActual?.nombre ?? 'Sin chofer'} · {resultado.filas.length} despacho(s)
          </Text>
          <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>
            Gasolina: {fmtL(resultado.totalGasolina)} L · Diésel: {fmtL(resultado.totalDiesel)} L
          </Text>
        </View>
        <Text style={{ color: colors.muted, fontSize: 11, marginBottom: spacing.sm }}>
          Fecha en planilla: {fechaTexto}. Si falta algún RIF o C.I. del chofer, toca «✏️» para completarlo antes de imprimir (no altera la base).
        </Text>

        {resultado.filas.length === 0 ? (
          <Text style={{ color: colors.muted, fontSize: 13 }}>
            Sin despachos registrados para este chofer en {fechaTexto}. Puedes imprimir igual la planilla en blanco (15 filas) si la necesitas en campo.
          </Text>
        ) : (
          <View style={{ gap: spacing.xs }}>
            {resultado.filas.map((f) => {
              const abierta = editFilaId === f.id;
              return (
                <View
                  key={f.id}
                  style={{
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: radius.sm,
                    padding: spacing.sm,
                    backgroundColor: colors.surfaceAlt,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: spacing.xs }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>
                        #{f.numero} · {f.tipoVehiculo || 'Equipo'}{f.placa ? ` (${f.placa})` : ''} · {f.gasolina > 0 ? `Gasolina ${fmtL(f.gasolina)} L` : `Diésel ${fmtL(f.diesel)} L`}
                      </Text>
                      <Text style={{ color: colors.muted, fontSize: 11, marginTop: 2 }}>
                        Ente: {f.entePublico || '—'} · RIF: {f.rifInstitucional || '—'}
                      </Text>
                      <Text style={{ color: colors.muted, fontSize: 11 }}>
                        Chofer: {f.nombreChofer || '—'} · C.I.: {f.ciChofer || '—'}
                      </Text>
                    </View>
                    <TouchableOpacity onPress={() => setEditFilaId(abierta ? null : f.id)} style={chip(abierta)}>
                      <Text style={chipTxt(abierta)}>{abierta ? '✓ Listo' : '✏️'}</Text>
                    </TouchableOpacity>
                  </View>

                  {abierta ? (
                    <View style={{ marginTop: spacing.xs, paddingTop: spacing.xs, borderTopWidth: 1, borderTopColor: colors.border, gap: 6 }}>
                      <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' }}>
                        <View style={{ flex: 2, minWidth: 160 }}>
                          <Text style={{ color: colors.muted, fontSize: 10 }}>Ente Público / Institución</Text>
                          <TextInput value={f.entePublico} onChangeText={(v) => actualizarOverride(f.id, 'entePublico', v)} style={input} />
                        </View>
                        <View style={{ flex: 1, minWidth: 110 }}>
                          <Text style={{ color: colors.muted, fontSize: 10 }}>RIF Institucional</Text>
                          <TextInput value={f.rifInstitucional} onChangeText={(v) => actualizarOverride(f.id, 'rifInstitucional', v)} style={input} />
                        </View>
                      </View>
                      <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' }}>
                        <View style={{ flex: 2, minWidth: 160 }}>
                          <Text style={{ color: colors.muted, fontSize: 10 }}>Tipo de Vehículo / Maquinaria</Text>
                          <TextInput value={f.tipoVehiculo} onChangeText={(v) => actualizarOverride(f.id, 'tipoVehiculo', v)} style={input} />
                        </View>
                        <View style={{ flex: 1, minWidth: 110 }}>
                          <Text style={{ color: colors.muted, fontSize: 10 }}>Placa</Text>
                          <TextInput value={f.placa} onChangeText={(v) => actualizarOverride(f.id, 'placa', v)} style={input} />
                        </View>
                      </View>
                      <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' }}>
                        <View style={{ flex: 2, minWidth: 160 }}>
                          <Text style={{ color: colors.muted, fontSize: 10 }}>Nombre y Apellido del Chofer</Text>
                          <TextInput value={f.nombreChofer} onChangeText={(v) => actualizarOverride(f.id, 'nombreChofer', v)} style={input} />
                        </View>
                        <View style={{ flex: 1, minWidth: 110 }}>
                          <Text style={{ color: colors.muted, fontSize: 10 }}>C.I. del Chofer</Text>
                          <TextInput value={f.ciChofer} onChangeText={(v) => actualizarOverride(f.id, 'ciChofer', v)} style={input} />
                        </View>
                      </View>
                    </View>
                  ) : null}
                </View>
              );
            })}
          </View>
        )}
      </Card>
    </ScrollView>
  );
}
