// Panel de gestión y descarga de QR grupales (Operadores / Departamentos) en Distribución de comida (14-dic-2026).
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Card } from './ui';
import { useTheme } from '../theme/ThemeContext';
import { spacing, radius } from '../theme';
import { selectAllRows } from '../lib/supabase';
import { comidaGrupoQrUrl, qrPngDataUri } from '../lib/qr';
import { LOGO_DATA_URI } from '../lib/logoData';
import { exportCardImage } from '../lib/pdf';
import {
  ComidaQrGrupo,
  ComidaQrGrupoMiembro,
  EmpleadoGrupoQr,
  EntregaDiaMin,
  ModoGrupoQr,
  codificarFiltroAparte,
  combinarFiltroBaseYLimite,
  cupoEfectivoGrupoQr,
  empleadoActivoParaQrGrupo,
  esGrupoPorAparte,
  etiquetaModoGrupoQr,
  extraerFiltroBaseYLimite,
  extraerIdAparteDeFiltro,
  nombreCompletoEmpleadoQr,
  normalizarTextoQrGrupo,
  obtenerLimiteComidasGrupoQr,
  resolverIntegrantesGrupoQr,
  resumenCupoDiaGrupoQr,
  validarGrupoQr,
} from '../lib/comidaQrGrupos';
import { DEFAULT_GRUPOS_APARTADOS, grupoApartado, type GrupoApartadoConfig } from '../lib/nominaGrupos';
import { leerGruposApartados } from '../lib/nominaGruposStorage';
import {
  actualizarGrupoQrComida,
  cargarGruposQrComida,
  crearGrupoQrComida,
  eliminarGrupoQrComida,
  guardarMiembroGrupoQr,
  quitarMiembroGrupoQr,
} from '../lib/comidaQrGruposDb';

type Props = {
  canEdit: boolean;
  usuarioId?: string | null;
  usuarioNombre?: string | null;
  fecha?: string | null;
  entregasDia?: readonly EntregaDiaMin[] | null;
};

const HORA_CARACAS = (iso?: string | null) => {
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

const LABEL_COMIDA_CORTO: Record<string, string> = {
  desayuno: 'Desayuno',
  almuerzo: 'Almuerzo',
  lunch: 'Lunch',
  cena: 'Cena',
};

export function ComidaQrGruposPanel({ canEdit, usuarioId, usuarioNombre, fecha, entregasDia }: Props) {
  const { colors } = useTheme();
  const [abiertoPanel, setAbiertoPanel] = useState(false);
  const [grupos, setGrupos] = useState<ComidaQrGrupo[]>([]);
  const [miembros, setMiembros] = useState<ComidaQrGrupoMiembro[]>([]);
  const [empleados, setEmpleados] = useState<EmpleadoGrupoQr[]>([]);
  const [gruposApartados, setGruposApartados] = useState<GrupoApartadoConfig[]>(DEFAULT_GRUPOS_APARTADOS);
  const [sinTabla, setSinTabla] = useState(false);
  const [errorTabla, setErrorTabla] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  type ModoUi = ModoGrupoQr | 'auto_aparte';
  const [nuevoOpen, setNuevoOpen] = useState(false);
  const [nombre, setNombre] = useState('');
  const [modo, setModo] = useState<ModoUi>('auto_cargo');
  const [filtroValor, setFiltroValor] = useState('OPERADORES DE MAQUINARIA');
  const [busqAparte, setBusqAparte] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [qrBusy, setQrBusy] = useState<string | null>(null);

  const [editGrupoId, setEditGrupoId] = useState<string | null>(null);
  const [editNombre, setEditNombre] = useState('');
  const [editModo, setEditModo] = useState<ModoUi>('auto_cargo');
  const [editFiltroValor, setEditFiltroValor] = useState('');
  const [editBusqAparte, setEditBusqAparte] = useState('');
  const [confirmEliminarId, setConfirmEliminarId] = useState<string | null>(null);
  const [limiteEditGrupoId, setLimiteEditGrupoId] = useState<string | null>(null);
  const [limiteEditVal, setLimiteEditVal] = useState('');

  const [grupoAbiertoId, setGrupoAbiertoId] = useState<string | null>(null);
  const [busqEmp, setBusqEmp] = useState('');
  const [busqGrupo, setBusqGrupo] = useState('');
  const [opcionesGrupoId, setOpcionesGrupoId] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    try {
      const [gRes, empRows, payCos, grpsAp] = await Promise.all([
        cargarGruposQrComida(),
        selectAllRows('employees', 'id, first_name, last_name, cedula, cargo, department, status, payroll_company_id').catch(() => []),
        selectAllRows('payroll_companies', 'id, name').catch(() => []),
        leerGruposApartados().catch(() => DEFAULT_GRUPOS_APARTADOS),
      ]);
      const payMap = new Map<string, string>();
      (payCos as any[]).forEach((p) => {
        if (p?.id && p?.name) payMap.set(String(p.id), String(p.name));
      });
      setGrupos(gRes.grupos);
      setMiembros(gRes.miembros);
      setSinTabla(gRes.sinTabla);
      setErrorTabla(gRes.errorDetalle ?? null);
      setGruposApartados(grpsAp);
      setEmpleados(
        (empRows as any[]).map((e) => ({
          ...e,
          payroll_company_name: e.payroll_company_id ? (payMap.get(String(e.payroll_company_id)) ?? null) : null,
        })) as EmpleadoGrupoQr[],
      );
    } catch (e: any) {
      setAviso(`❌ No se pudieron cargar los QR grupales: ${e?.message ?? 'revisa la conexión'}`);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    if (abiertoPanel) cargar();
  }, [abiertoPanel, cargar]);

  const empleadosActivos = useMemo(() => empleados.filter(empleadoActivoParaQrGrupo), [empleados]);

  const cargosUnicos = useMemo(() => {
    const m = new Map<string, number>();
    empleadosActivos.forEach((e) => {
      const c = String(e.cargo ?? '').trim().toUpperCase();
      if (c) m.set(c, (m.get(c) ?? 0) + 1);
    });
    return Array.from(m.entries())
      .map(([nombreCargo, count]) => ({ nombre: nombreCargo, count }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }, [empleadosActivos]);

  const deptosUnicos = useMemo(() => {
    const m = new Map<string, number>();
    empleadosActivos.forEach((e) => {
      const d = String(e.department ?? '').trim().toUpperCase();
      if (d) m.set(d, (m.get(d) ?? 0) + 1);
    });
    return Array.from(m.entries())
      .map(([nombreDepto, count]) => ({ nombre: nombreDepto, count }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  }, [empleadosActivos]);

  const apartesUnicos = useMemo(() => {
    const conteo = new Map<string, number>();
    empleadosActivos.forEach((e) => {
      const gid = grupoApartado(e.payroll_company_name ?? null, e.cargo ?? null, e.department ?? null, gruposApartados);
      if (gid) conteo.set(gid, (conteo.get(gid) ?? 0) + 1);
    });
    return gruposApartados.map((g) => ({
      id: g.id,
      label: g.label.toUpperCase(),
      count: conteo.get(g.id) ?? 0,
    }));
  }, [empleadosActivos, gruposApartados]);

  const filtrarOpciones = (lista: { nombre: string; count: number }[], texto: string) => {
    const q = normalizarTextoQrGrupo(texto);
    const filtradas = q ? lista.filter((x) => normalizarTextoQrGrupo(x.nombre).includes(q)) : lista;
    return filtradas.slice(0, 20);
  };

  const crear = async () => {
    setAviso(null);
    const modoDb: ModoGrupoQr = modo === 'auto_aparte' ? 'auto_depto' : modo;
    const valorDb = modo === 'manual' ? null : (modo === 'auto_aparte' ? (filtroValor ? codificarFiltroAparte(filtroValor) : '') : filtroValor);
    const err = validarGrupoQr({ nombre, modo: modoDb, filtroValor: valorDb }, grupos);
    if (err) { setAviso(`❌ ${err}`); return; }
    setOcupado(true);
    const res = await crearGrupoQrComida({
      nombre,
      modo: modoDb,
      filtroValor: valorDb,
      usuarioId,
      usuarioNombre,
    });
    setOcupado(false);
    if (res.error) { setAviso(`❌ ${res.error}`); return; }
    setNombre('');
    setNuevoOpen(false);
    if (res.grupo) setGrupoAbiertoId(res.grupo.id);
    setAviso(`✅ QR grupal «${res.grupo?.nombre}» creado. Ya puedes descargar su imagen QR.`);
    await cargar();
  };

  const toggleActivo = async (g: ComidaQrGrupo) => {
    setOcupado(true);
    setAviso(null);
    const res = await actualizarGrupoQrComida(g.id, { active: !g.active });
    setOcupado(false);
    if (res.error) { setAviso(`❌ ${res.error}`); return; }
    setAviso(g.active ? `✅ Grupo «${g.nombre}» desactivado.` : `✅ Grupo «${g.nombre}» reactivado.`);
    await cargar();
  };

  const abrirEdicionGrupo = (g: ComidaQrGrupo) => {
    if (editGrupoId === g.id) { setEditGrupoId(null); return; }
    setEditGrupoId(g.id);
    setEditNombre(g.nombre);
    if (esGrupoPorAparte(g.modo, g.filtro_valor)) {
      setEditModo('auto_aparte');
      setEditFiltroValor(extraerIdAparteDeFiltro(g.filtro_valor) ?? '');
      setEditBusqAparte('');
    } else {
      setEditModo(g.modo);
      setEditFiltroValor(extraerFiltroBaseYLimite(g.filtro_valor).base);
    }
  };

  const guardarEdicionGrupo = async (g: ComidaQrGrupo) => {
    setAviso(null);
    const limPrev = obtenerLimiteComidasGrupoQr(g);
    const modoDb: ModoGrupoQr = editModo === 'auto_aparte' ? 'auto_depto' : editModo;
    const baseDb = editModo === 'manual' ? null : (editModo === 'auto_aparte' ? (editFiltroValor ? codificarFiltroAparte(editFiltroValor) : '') : editFiltroValor);
    const valorDb = combinarFiltroBaseYLimite(baseDb, limPrev);
    const err = validarGrupoQr({ nombre: editNombre, modo: modoDb, filtroValor: valorDb }, grupos, g.id);
    if (err) { setAviso(`❌ ${err}`); return; }
    setOcupado(true);
    const res = await actualizarGrupoQrComida(g.id, {
      nombre: editNombre,
      modo: modoDb,
      filtroValor: valorDb,
    });
    setOcupado(false);
    if (res.error) { setAviso(`❌ ${res.error}`); return; }
    setEditGrupoId(null);
    setAviso(`✅ Grupo «${editNombre.trim()}» actualizado.`);
    await cargar();
  };

  const guardarLimiteComidas = async (g: ComidaQrGrupo, nuevoLimite: number | null) => {
    setAviso(null);
    const base = extraerFiltroBaseYLimite(g.filtro_valor).base;
    const valorDb = combinarFiltroBaseYLimite(base, nuevoLimite);
    setOcupado(true);
    const res = await actualizarGrupoQrComida(g.id, { filtroValor: valorDb });
    setOcupado(false);
    if (res.error) { setAviso(`❌ ${res.error}`); return; }
    setLimiteEditGrupoId(null);
    setAviso(
      nuevoLimite && nuevoLimite > 0
        ? `✅ Límite de comidas de «${g.nombre}» actualizado a ${nuevoLimite} comidas disponibles.`
        : `✅ Límite personalizado quitado de «${g.nombre}» (usará la cantidad de integrantes activos).`,
    );
    await cargar();
  };

  const eliminarGrupo = async (g: ComidaQrGrupo) => {
    if (confirmEliminarId !== g.id) {
      setConfirmEliminarId(g.id);
      return;
    }
    setOcupado(true);
    setAviso(null);
    const res = await eliminarGrupoQrComida(g.id);
    setOcupado(false);
    setConfirmEliminarId(null);
    if (res.error) { setAviso(`❌ ${res.error}`); return; }
    if (grupoAbiertoId === g.id) setGrupoAbiertoId(null);
    if (editGrupoId === g.id) setEditGrupoId(null);
    setAviso(`🗑️ Grupo «${g.nombre}» eliminado.`);
    await cargar();
  };

  const descargarQrGrupo = async (g: ComidaQrGrupo, totalIntegrantes: number) => {
    setQrBusy(g.id);
    try {
      const qr = await qrPngDataUri(comidaGrupoQrUrl(g.id), 520);
      const styles = `
        *{box-sizing:border-box;-webkit-print-color-adjust:exact;print-color-adjust:exact}
        html,body{margin:0;padding:0}
        .qcard{width:90mm;height:54mm;background:#fff;font-family:Tahoma,Geneva,Verdana,sans-serif;
          display:flex;flex-direction:column;align-items:center;justify-content:center;padding:4mm}
        .qrow{display:flex;align-items:center;gap:7mm}
        .qlogo{height:28mm;width:auto}
        .qimg{width:36mm;height:36mm}
        .qname{margin-top:2.5mm;font-weight:800;font-size:4.8mm;color:#16324F;text-align:center;letter-spacing:.2mm}
        .qsub{margin-top:0.8mm;font-weight:700;font-size:2.9mm;color:#475569;text-align:center;text-transform:uppercase}`;
      const safeName = g.nombre.replace(/[&<>]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[ch] as string));
      const card = `<div class="qcard"><div class="qrow"><img class="qlogo" src="${LOGO_DATA_URI}"/><img class="qimg" src="${qr}"/></div><div class="qname">👥 ${safeName}</div><div class="qsub">QR GRUPAL DE COMIDA · ${totalIntegrantes} ACTIVO(S)</div></div>`;
      await exportCardImage({
        styles,
        card,
        mmW: 90,
        mmH: 54,
        dpi: 300,
        fileName: `QR comida grupo - ${g.nombre}`,
        htmlForFallback: `<!doctype html><html><head><meta charset="utf-8"/><style>${styles}</style></head><body>${card}</body></html>`,
      });
    } finally {
      setQrBusy(null);
    }
  };

  const incluirPersona = async (g: ComidaQrGrupo, emp: EmpleadoGrupoQr) => {
    setOcupado(true);
    setAviso(null);
    const res = await guardarMiembroGrupoQr(g.id, emp.id, 'incluir');
    setOcupado(false);
    if (res.error) { setAviso(`❌ ${res.error}`); return; }
    setBusqEmp('');
    setAviso(`✅ ${nombreCompletoEmpleadoQr(emp)} incluido en «${g.nombre}».`);
    await cargar();
  };

  const quitarPersona = async (g: ComidaQrGrupo, emp: EmpleadoGrupoQr) => {
    setOcupado(true);
    setAviso(null);
    // Si es grupo manual, borramos la fila; si es automático, guardamos una exclusión para que no entre por cargo/depto.
    const res = g.modo === 'manual'
      ? await quitarMiembroGrupoQr(g.id, emp.id)
      : await guardarMiembroGrupoQr(g.id, emp.id, 'excluir');
    setOcupado(false);
    if (res.error) { setAviso(`❌ ${res.error}`); return; }
    setAviso(`✅ ${nombreCompletoEmpleadoQr(emp)} quitado de «${g.nombre}».`);
    await cargar();
  };

  const restaurarExcluido = async (g: ComidaQrGrupo, empId: string) => {
    setOcupado(true);
    const res = await quitarMiembroGrupoQr(g.id, empId);
    setOcupado(false);
    if (res.error) { setAviso(`❌ ${res.error}`); return; }
    await cargar();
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

  return (
    <View style={{ gap: spacing.xs }}>
      <TouchableOpacity
        onPress={() => setAbiertoPanel((v) => !v)}
        style={{ backgroundColor: colors.accent, borderRadius: radius.md, padding: spacing.md, alignItems: 'center' }}
      >
        <Text style={{ color: colors.accentContrast, fontWeight: '800' }}>
          {abiertoPanel ? '▲ Ocultar QR grupales (Operadores / Departamentos)' : '👥 QR grupales (Operadores / Departamentos)'}
        </Text>
      </TouchableOpacity>

      {abiertoPanel ? (
        <Card>
          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14, marginBottom: 4 }}>
            👥 QR grupales de comida (un solo QR para todo un grupo)
          </Text>
          <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.sm }}>
            Agrupa a los Operadores (o a cualquier departamento) en un solo código QR. Al escanearlo en Cocina, se marca la comida despachada a todos los integrantes activos del grupo sin duplicar a quien ya retiró hoy.
          </Text>

          {aviso ? (
            <TouchableOpacity
              onPress={() => setAviso(null)}
              style={{
                marginBottom: spacing.sm,
                backgroundColor: colors.surfaceAlt,
                borderLeftWidth: 4,
                borderLeftColor: aviso.startsWith('❌') ? colors.danger : colors.success,
                borderRadius: radius.sm,
                padding: spacing.xs,
              }}
            >
              <Text style={{ color: colors.text, fontSize: 12 }}>{aviso}</Text>
            </TouchableOpacity>
          ) : null}

          {sinTabla ? (
            <View style={{ borderWidth: 1, borderColor: colors.warning, backgroundColor: colors.warning + '18', borderRadius: radius.md, padding: spacing.sm, marginBottom: spacing.sm, gap: 6 }}>
              <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>
                ⚠️ Falta correr el SQL de QR grupales (`comida_qr_grupos` y `comida_qr_grupo_miembros`) o recargar la caché de esquema (`NOTIFY pgrst, 'reload schema';`) en Supabase.
              </Text>
              {errorTabla ? (
                <Text style={{ color: colors.muted, fontSize: 11 }}>Detalle: {errorTabla}</Text>
              ) : null}
              <TouchableOpacity onPress={cargar} style={{ alignSelf: 'flex-start', ...chip(false) }}>
                <Text style={chipTxt(false)}>🔄 Reintentar</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {canEdit && !sinTabla ? (
            <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginBottom: spacing.sm }}>
              <TouchableOpacity onPress={() => setNuevoOpen((v) => !v)} style={chip(nuevoOpen)}>
                <Text style={chipTxt(nuevoOpen)}>{nuevoOpen ? '✕ Cerrar formulario' : '➕ Nuevo QR grupal'}</Text>
              </TouchableOpacity>
              {!grupos.some((g) => normalizarTextoQrGrupo(g.nombre) === 'OPERADORES') ? (
                <TouchableOpacity
                  onPress={() => {
                    setNombre('Operadores');
                    setModo('auto_cargo');
                    setFiltroValor('OPERADORES DE MAQUINARIA');
                    setNuevoOpen(true);
                  }}
                  style={chip(false)}
                >
                  <Text style={chipTxt(false)}>🚜 Plantilla rápida: Operadores</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}

          {nuevoOpen && canEdit ? (
            <View style={{ padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt, gap: spacing.xs, marginBottom: spacing.sm }}>
              <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>NOMBRE DEL QR GRUPAL</Text>
              <TextInput
                value={nombre}
                onChangeText={setNombre}
                placeholder="Ej. Operadores, Taller Mecánico, Administración…"
                placeholderTextColor={colors.muted}
                style={input}
              />
              <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700', marginTop: 4 }}>¿CÓMO SE LLENA ESTE GRUPO?</Text>
              <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' }}>
                {([
                  ['auto_cargo', '🏷️ Automático por Cargo'],
                  ['auto_depto', '🗂️ Automático por Departamento'],
                  ['auto_aparte', '📂 Pestaña Aparte (Nómina)'],
                  ['manual', '✋ Lista manual'],
                ] as const).map(([k, lbl]) => (
                  <TouchableOpacity
                    key={k}
                    onPress={() => {
                      setModo(k);
                      if (k === 'auto_cargo') setFiltroValor('OPERADORES DE MAQUINARIA');
                      if (k === 'auto_depto') setFiltroValor(deptosUnicos[0]?.nombre ?? '');
                      if (k === 'auto_aparte') {
                        setBusqAparte('');
                        const first = apartesUnicos[0];
                        setFiltroValor(first?.id ?? '');
                        if (first && !nombre.trim()) setNombre(first.label);
                      }
                    }}
                    style={chip(modo === k)}
                  >
                    <Text style={chipTxt(modo === k)}>{lbl}</Text>
                  </TouchableOpacity>
                ))}
              </View>

              {modo === 'auto_cargo' ? (
                <View style={{ gap: 4 }}>
                  <Text style={{ color: colors.muted, fontSize: 11 }}>Busca o elige el cargo (ej. OPERADORES DE MAQUINARIA)</Text>
                  <TextInput value={filtroValor} onChangeText={setFiltroValor} placeholder="Escribe para buscar el cargo…" placeholderTextColor={colors.muted} style={input} />
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
                    {filtrarOpciones(cargosUnicos, filtroValor).map((c) => (
                      <TouchableOpacity key={c.nombre} onPress={() => setFiltroValor(c.nombre)} style={chip(normalizarTextoQrGrupo(filtroValor) === normalizarTextoQrGrupo(c.nombre))}>
                        <Text style={chipTxt(normalizarTextoQrGrupo(filtroValor) === normalizarTextoQrGrupo(c.nombre))}>{c.nombre} ({c.count})</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              ) : null}

              {modo === 'auto_depto' ? (
                <View style={{ gap: 4 }}>
                  <Text style={{ color: colors.muted, fontSize: 11 }}>Busca o elige el departamento de nómina</Text>
                  <TextInput value={filtroValor} onChangeText={setFiltroValor} placeholder="Escribe para buscar el departamento…" placeholderTextColor={colors.muted} style={input} />
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
                    {filtrarOpciones(deptosUnicos, filtroValor).map((d) => (
                      <TouchableOpacity key={d.nombre} onPress={() => setFiltroValor(d.nombre)} style={chip(normalizarTextoQrGrupo(filtroValor) === normalizarTextoQrGrupo(d.nombre))}>
                        <Text style={chipTxt(normalizarTextoQrGrupo(filtroValor) === normalizarTextoQrGrupo(d.nombre))}>{d.nombre} ({d.count})</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                </View>
              ) : null}

              {modo === 'auto_aparte' ? (
                <View style={{ gap: 4 }}>
                  <Text style={{ color: colors.muted, fontSize: 11 }}>Elige la pestaña «Aparte» de Nómina (se sincroniza automáticamente con Empleados)</Text>
                  <TextInput value={busqAparte} onChangeText={setBusqAparte} placeholder="Escribe para buscar pestaña aparte (ej. Carbozulia, Nómina CDT…)" placeholderTextColor={colors.muted} style={input} />
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
                    {apartesUnicos
                      .filter((a) => !busqAparte.trim() || normalizarTextoQrGrupo(a.label).includes(normalizarTextoQrGrupo(busqAparte)))
                      .map((a) => {
                        const on = filtroValor === a.id;
                        return (
                          <TouchableOpacity
                            key={a.id}
                            onPress={() => {
                              setFiltroValor(a.id);
                              if (!nombre.trim()) setNombre(a.label);
                            }}
                            style={chip(on)}
                          >
                            <Text style={chipTxt(on)}>{a.label} ({a.count})</Text>
                          </TouchableOpacity>
                        );
                      })}
                  </View>
                </View>
              ) : null}

              <TouchableOpacity
                disabled={ocupado}
                onPress={crear}
                style={{ backgroundColor: colors.brand, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center', marginTop: 4, opacity: ocupado ? 0.6 : 1 }}
              >
                <Text style={{ color: colors.brandContrast, fontWeight: '800' }}>💾 Crear QR grupal</Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {grupos.length > 4 ? (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginBottom: spacing.xs }}>
              <TextInput
                value={busqGrupo}
                onChangeText={setBusqGrupo}
                placeholder="🔎 Buscar carnet grupal…"
                placeholderTextColor={colors.muted}
                style={[input, { flex: 1 }]}
              />
              {busqGrupo.trim() ? (
                <TouchableOpacity
                  onPress={() => setBusqGrupo('')}
                  style={{ paddingHorizontal: spacing.sm, paddingVertical: 8, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surfaceAlt }}
                >
                  <Text style={{ color: colors.muted, fontWeight: '800', fontSize: 12 }}>✕</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}

          {cargando && grupos.length === 0 ? (
            <Text style={{ color: colors.muted, fontSize: 12 }}>Cargando grupos…</Text>
          ) : grupos.length === 0 ? (
            <Text style={{ color: colors.muted, fontSize: 12 }}>Aún no hay QR grupales creados.</Text>
          ) : (() => {
            const qGrp = normalizarTextoQrGrupo(busqGrupo);
            const gruposVisibles = qGrp
              ? grupos.filter((g) => normalizarTextoQrGrupo(g.nombre).includes(qGrp))
              : grupos;
            if (gruposVisibles.length === 0) {
              return <Text style={{ color: colors.muted, fontSize: 12 }}>Sin carnets grupales que coincidan con «{busqGrupo.trim()}».</Text>;
            }
            return gruposVisibles.map((g) => {
              const integrantes = resolverIntegrantesGrupoQr(g, empleados, miembros, gruposApartados);
              const limiteComidas = obtenerLimiteComidasGrupoQr(g);
              const cupoTotal = cupoEfectivoGrupoQr(g, integrantes.length);
              const cupoDia = resumenCupoDiaGrupoQr(integrantes, entregasDia, { limiteComidas, grupoId: g.id });
              const comidasConRetiro = (['desayuno', 'almuerzo', 'lunch', 'cena'] as const).filter(
                (mt) => cupoDia.porComida[mt].retirados > 0 || cupoDia.porComida[mt].adicionalesCupo > 0,
              );
              const excluidosIds = miembros.filter((m) => m.grupo_id === g.id && m.tipo === 'excluir').map((m) => m.employee_id);
              const abierto = grupoAbiertoId === g.id;
              const opcionesOpen = opcionesGrupoId === g.id || editGrupoId === g.id || confirmEliminarId === g.id;
              const qEmp = normalizarTextoQrGrupo(busqEmp);
              const idsYa = new Set(integrantes.map((x) => x.id));
              const candidatos = abierto && qEmp
                ? empleadosActivos
                    .filter((e) => !idsYa.has(e.id))
                    .filter((e) => normalizarTextoQrGrupo(`${nombreCompletoEmpleadoQr(e)} ${e.cedula ?? ''} ${e.cargo ?? ''}`).includes(qEmp))
                    .slice(0, 15)
                : [];

              return (
                <View key={g.id} style={{ paddingVertical: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, gap: spacing.xs }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xs }}>
                    <View style={{ flex: 1, minWidth: 170 }}>
                      <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14 }}>
                        👥 {g.nombre}{!g.active ? ' (INACTIVO)' : ''}
                      </Text>
                      <Text style={{ color: colors.muted, fontSize: 11 }}>
                        {etiquetaModoGrupoQr(g.modo, g.filtro_valor, gruposApartados)} · {integrantes.length} integrante(s) activo(s)
                        {limiteComidas ? ` · Comidas disponibles: ${limiteComidas}` : ''}
                      </Text>
                      {comidasConRetiro.length > 0 ? (
                        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginTop: 4 }}>
                          {comidasConRetiro.map((mt) => {
                            const c = cupoDia.porComida[mt];
                            const consumido = c.retirados + c.adicionalesCupo;
                            return (
                              <View
                                key={mt}
                                style={{
                                  paddingHorizontal: 7,
                                  paddingVertical: 2,
                                  borderRadius: radius.pill,
                                  borderWidth: 1,
                                  borderColor: c.disponibles === 0 ? colors.success : colors.brand,
                                  backgroundColor: colors.surfaceAlt,
                                }}
                              >
                                <Text style={{ color: colors.text, fontSize: 10, fontWeight: '800' }}>
                                  {LABEL_COMIDA_CORTO[mt]}: {consumido}/{cupoTotal} retirado(s) · {c.disponibles} disp.{c.extras > 0 ? ` · +${c.extras} extra` : ''}
                                </Text>
                              </View>
                            );
                          })}
                        </View>
                      ) : fecha ? (
                        <Text style={{ color: colors.muted, fontSize: 10, marginTop: 2 }}>
                          Sin retiros registrados el {fecha} · {cupoTotal} comida(s) disponibles por turno
                        </Text>
                      ) : null}
                    </View>
                    <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', alignItems: 'center' }}>
                      {g.active ? (
                        <TouchableOpacity
                          onPress={() => descargarQrGrupo(g, integrantes.length)}
                          disabled={qrBusy === g.id}
                          style={{ backgroundColor: colors.brand, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs, opacity: qrBusy === g.id ? 0.6 : 1 }}
                        >
                          <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 12 }}>
                            {qrBusy === g.id ? 'Generando…' : '🖼️ Descargar QR'}
                          </Text>
                        </TouchableOpacity>
                      ) : null}
                      <TouchableOpacity
                        onPress={() => { setGrupoAbiertoId(abierto ? null : g.id); setBusqEmp(''); }}
                        style={chip(abierto)}
                      >
                        <Text style={chipTxt(abierto)}>{abierto ? '▲ Cerrar lista' : `👥 Integrantes (${integrantes.length})`}</Text>
                      </TouchableOpacity>
                      {canEdit ? (
                        <>
                          <TouchableOpacity
                            disabled={ocupado}
                            onPress={() => {
                              if (limiteEditGrupoId === g.id) {
                                setLimiteEditGrupoId(null);
                              } else {
                                setLimiteEditGrupoId(g.id);
                                setLimiteEditVal(limiteComidas ? String(limiteComidas) : '');
                              }
                            }}
                            style={chip(limiteEditGrupoId === g.id || Boolean(limiteComidas))}
                          >
                            <Text style={chipTxt(limiteEditGrupoId === g.id || Boolean(limiteComidas))}>
                              {limiteComidas ? `🍽️ Límite: ${limiteComidas}` : '🍽️ Límite'}
                            </Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            disabled={ocupado}
                            onPress={() => setOpcionesGrupoId(opcionesOpen ? null : g.id)}
                            style={chip(opcionesOpen)}
                          >
                            <Text style={chipTxt(opcionesOpen)}>{opcionesOpen ? '⚙️ Opciones ▲' : '⚙️ Opciones ▾'}</Text>
                          </TouchableOpacity>
                        </>
                      ) : null}
                    </View>
                  </View>

                  {opcionesOpen && canEdit ? (
                    <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', padding: spacing.xs, borderRadius: radius.md, backgroundColor: colors.surfaceAlt, borderWidth: 1, borderColor: colors.border }}>
                      <TouchableOpacity disabled={ocupado} onPress={() => abrirEdicionGrupo(g)} style={chip(editGrupoId === g.id)}>
                        <Text style={chipTxt(editGrupoId === g.id)}>✏️ Editar</Text>
                      </TouchableOpacity>
                      <TouchableOpacity disabled={ocupado} onPress={() => toggleActivo(g)} style={chip(false)}>
                        <Text style={chipTxt(false)}>{g.active ? '🚫 Desactivar' : '↩️ Reactivar'}</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        disabled={ocupado}
                        onPress={() => eliminarGrupo(g)}
                        style={{
                          paddingHorizontal: spacing.md,
                          paddingVertical: spacing.xs,
                          borderRadius: radius.pill,
                          borderWidth: 1,
                          borderColor: colors.danger,
                          backgroundColor: confirmEliminarId === g.id ? colors.danger : colors.surface,
                        }}
                      >
                        <Text style={{ color: confirmEliminarId === g.id ? '#fff' : colors.danger, fontWeight: '800', fontSize: 12 }}>
                          {confirmEliminarId === g.id ? '⚠️ Confirmar eliminar' : '🗑️ Eliminar'}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  ) : null}

                  {limiteEditGrupoId === g.id && canEdit ? (
                    <View style={{ padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.accent, backgroundColor: colors.surfaceAlt, gap: 6 }}>
                      <Text style={{ color: colors.text, fontSize: 12, fontWeight: '800' }}>
                        🍽️ Editar límite de comidas solicitadas (opcional)
                      </Text>
                      <Text style={{ color: colors.muted, fontSize: 11 }}>
                        Integrantes actuales: {integrantes.length}. Si necesitas autorizar más comidas (ej. 50 para 40 integrantes), escribe el límite aquí. Déjalo vacío para usar el total de integrantes.
                      </Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.xs }}>
                        <TextInput
                          value={limiteEditVal}
                          onChangeText={(v) => setLimiteEditVal(v.replace(/[^0-9]/g, ''))}
                          keyboardType="number-pad"
                          placeholder={`Ej. ${integrantes.length + 10}`}
                          placeholderTextColor={colors.muted}
                          style={[input, { width: 120, textAlign: 'center', fontWeight: '800' }]}
                        />
                        <TouchableOpacity
                          disabled={ocupado}
                          onPress={() => {
                            const n = parseInt(limiteEditVal, 10);
                            guardarLimiteComidas(g, Number.isFinite(n) && n > 0 ? n : null);
                          }}
                          style={{ backgroundColor: colors.brand, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: 8 }}
                        >
                          <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 12 }}>💾 Guardar límite</Text>
                        </TouchableOpacity>
                        {limiteComidas ? (
                          <TouchableOpacity
                            disabled={ocupado}
                            onPress={() => guardarLimiteComidas(g, null)}
                            style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.sm, paddingVertical: 8 }}
                          >
                            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 11 }}>↩️ Usar integrantes ({integrantes.length})</Text>
                          </TouchableOpacity>
                        ) : null}
                        <TouchableOpacity
                          onPress={() => setLimiteEditGrupoId(null)}
                          style={{ paddingHorizontal: spacing.sm, paddingVertical: 8 }}
                        >
                          <Text style={{ color: colors.muted, fontWeight: '700', fontSize: 12 }}>Cancelar</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : null}

                  {editGrupoId === g.id && canEdit ? (
                    <View style={{ padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.brand, backgroundColor: colors.surfaceAlt, gap: spacing.xs }}>
                      <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>EDITAR GRUPO</Text>
                      <TextInput value={editNombre} onChangeText={setEditNombre} placeholder="Nombre del grupo" placeholderTextColor={colors.muted} style={input} />
                      <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' }}>
                        {([
                          ['auto_cargo', '🏷️ Por Cargo'],
                          ['auto_depto', '🗂️ Por Departamento'],
                          ['auto_aparte', '📂 Pestaña Aparte'],
                          ['manual', '✋ Lista manual'],
                        ] as const).map(([k, lbl]) => (
                          <TouchableOpacity
                            key={k}
                            onPress={() => {
                              setEditModo(k);
                              if (k === 'auto_cargo' && !editFiltroValor) setEditFiltroValor('OPERADORES DE MAQUINARIA');
                              if (k === 'auto_depto' && !editFiltroValor) setEditFiltroValor(deptosUnicos[0]?.nombre ?? '');
                              if (k === 'auto_aparte') {
                                setEditBusqAparte('');
                                if (!apartesUnicos.some((a) => a.id === editFiltroValor)) {
                                  setEditFiltroValor(apartesUnicos[0]?.id ?? '');
                                }
                              }
                            }}
                            style={chip(editModo === k)}
                          >
                            <Text style={chipTxt(editModo === k)}>{lbl}</Text>
                          </TouchableOpacity>
                        ))}
                      </View>
                      {editModo === 'auto_cargo' ? (
                        <View style={{ gap: 4 }}>
                          <Text style={{ color: colors.muted, fontSize: 11 }}>Busca o elige el cargo (ej. OPERADORES DE MAQUINARIA)</Text>
                          <TextInput value={editFiltroValor} onChangeText={setEditFiltroValor} placeholder="Escribe para buscar el cargo…" placeholderTextColor={colors.muted} style={input} />
                          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
                            {filtrarOpciones(cargosUnicos, editFiltroValor).map((c) => (
                              <TouchableOpacity key={c.nombre} onPress={() => setEditFiltroValor(c.nombre)} style={chip(normalizarTextoQrGrupo(editFiltroValor) === normalizarTextoQrGrupo(c.nombre))}>
                                <Text style={chipTxt(normalizarTextoQrGrupo(editFiltroValor) === normalizarTextoQrGrupo(c.nombre))}>{c.nombre} ({c.count})</Text>
                              </TouchableOpacity>
                            ))}
                          </View>
                        </View>
                      ) : null}
                      {editModo === 'auto_depto' ? (
                        <View style={{ gap: 4 }}>
                          <Text style={{ color: colors.muted, fontSize: 11 }}>Busca o elige el departamento de nómina</Text>
                          <TextInput value={editFiltroValor} onChangeText={setEditFiltroValor} placeholder="Escribe para buscar el departamento…" placeholderTextColor={colors.muted} style={input} />
                          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
                            {filtrarOpciones(deptosUnicos, editFiltroValor).map((d) => (
                              <TouchableOpacity key={d.nombre} onPress={() => setEditFiltroValor(d.nombre)} style={chip(normalizarTextoQrGrupo(editFiltroValor) === normalizarTextoQrGrupo(d.nombre))}>
                                <Text style={chipTxt(normalizarTextoQrGrupo(editFiltroValor) === normalizarTextoQrGrupo(d.nombre))}>{d.nombre} ({d.count})</Text>
                              </TouchableOpacity>
                            ))}
                          </View>
                        </View>
                      ) : null}
                      {editModo === 'auto_aparte' ? (
                        <View style={{ gap: 4 }}>
                          <Text style={{ color: colors.muted, fontSize: 11 }}>Elige la pestaña «Aparte» de Nómina</Text>
                          <TextInput value={editBusqAparte} onChangeText={setEditBusqAparte} placeholder="Escribe para buscar pestaña aparte…" placeholderTextColor={colors.muted} style={input} />
                          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
                            {apartesUnicos
                              .filter((a) => !editBusqAparte.trim() || normalizarTextoQrGrupo(a.label).includes(normalizarTextoQrGrupo(editBusqAparte)))
                              .map((a) => (
                                <TouchableOpacity key={a.id} onPress={() => setEditFiltroValor(a.id)} style={chip(editFiltroValor === a.id)}>
                                  <Text style={chipTxt(editFiltroValor === a.id)}>{a.label} ({a.count})</Text>
                                </TouchableOpacity>
                              ))}
                          </View>
                        </View>
                      ) : null}
                      <View style={{ flexDirection: 'row', gap: spacing.xs, marginTop: 4 }}>
                        <TouchableOpacity disabled={ocupado} onPress={() => guardarEdicionGrupo(g)} style={{ backgroundColor: colors.brand, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
                          <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 12 }}>💾 Guardar cambios</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => setEditGrupoId(null)} style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}>
                          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>Cancelar</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : null}

                  {abierto ? (
                    <View style={{ marginTop: 4, padding: spacing.xs, borderRadius: radius.md, backgroundColor: colors.surfaceAlt, gap: 6 }}>
                      {canEdit ? (
                        <View style={{ gap: 4 }}>
                          <TextInput
                            value={busqEmp}
                            onChangeText={setBusqEmp}
                            placeholder="➕ Buscar empleado por nombre, cédula o cargo para incluir…"
                            placeholderTextColor={colors.muted}
                            style={input}
                          />
                          {busqEmp.trim().length > 0 ? (
                            candidatos.length === 0 ? (
                              <Text style={{ color: colors.muted, fontSize: 11 }}>Sin empleados disponibles.</Text>
                            ) : (
                              candidatos.map((emp) => (
                                <TouchableOpacity
                                  key={emp.id}
                                  disabled={ocupado}
                                  onPress={() => incluirPersona(g, emp)}
                                  style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 6, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, backgroundColor: colors.surface }}
                                >
                                  <View style={{ flex: 1 }}>
                                    <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>{nombreCompletoEmpleadoQr(emp)}</Text>
                                    <Text style={{ color: colors.muted, fontSize: 10 }}>{[emp.cedula ? `C.I. ${emp.cedula}` : '', emp.cargo, emp.department].filter(Boolean).join(' · ')}</Text>
                                  </View>
                                  <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 11 }}>➕ Incluir</Text>
                                </TouchableOpacity>
                              ))
                            )
                          ) : null}
                        </View>
                      ) : null}

                      {integrantes.length === 0 ? (
                        <Text style={{ color: colors.muted, fontSize: 12 }}>Sin integrantes activos en este grupo.</Text>
                      ) : (
                        integrantes.map((emp) => {
                          const retirosEmp = cupoDia.porEmpleado.get(emp.id) ?? [];
                          return (
                            <View key={emp.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 5, borderTopWidth: 1, borderTopColor: colors.border, gap: 6 }}>
                              <View style={{ flex: 1 }}>
                                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>{nombreCompletoEmpleadoQr(emp)}</Text>
                                <Text style={{ color: colors.muted, fontSize: 10 }}>{[emp.cedula ? `C.I. ${emp.cedula}` : '', emp.cargo].filter(Boolean).join(' · ')}</Text>
                                {retirosEmp.length > 0 ? (
                                  <Text style={{ color: colors.success, fontSize: 10, fontWeight: '800', marginTop: 2 }}>
                                    ✅ Ya retiró: {retirosEmp.map((r) => `${LABEL_COMIDA_CORTO[r.mealType] || r.mealType}${r.meals > 1 ? ` (×${r.meals})` : ''}${r.delivered_at ? ` ${HORA_CARACAS(r.delivered_at)}` : ''}`).join(' · ')}
                                  </Text>
                                ) : fecha ? (
                                  <Text style={{ color: colors.muted, fontSize: 10, marginTop: 1 }}>
                                    ⏳ Sin retiro el {fecha}
                                  </Text>
                                ) : null}
                              </View>
                              {canEdit ? (
                                <TouchableOpacity disabled={ocupado} onPress={() => quitarPersona(g, emp)} style={{ borderWidth: 1, borderColor: colors.danger, borderRadius: radius.pill, paddingHorizontal: 8, paddingVertical: 2 }}>
                                  <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 10 }}>✕ Quitar</Text>
                                </TouchableOpacity>
                              ) : null}
                            </View>
                          );
                        })
                      )}

                      {canEdit && excluidosIds.length > 0 ? (
                        <View style={{ paddingTop: 6, borderTopWidth: 1, borderTopColor: colors.border, gap: 4 }}>
                          <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>Excluidos manualmente ({excluidosIds.length}):</Text>
                          {excluidosIds.map((eid) => {
                            const emp = empleados.find((x) => x.id === eid);
                            if (!emp) return null;
                            return (
                              <View key={eid} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                                <Text style={{ color: colors.muted, fontSize: 11 }}>{nombreCompletoEmpleadoQr(emp)}</Text>
                                <TouchableOpacity disabled={ocupado} onPress={() => restaurarExcluido(g, eid)}>
                                  <Text style={{ color: colors.brandText, fontWeight: '700', fontSize: 11 }}>↩️ Volver a incluir</Text>
                                </TouchableOpacity>
                              </View>
                            );
                          })}
                        </View>
                      ) : null}
                    </View>
                  ) : null}
                </View>
              );
            });
          })()}
        </Card>
      ) : null}
    </View>
  );
}
