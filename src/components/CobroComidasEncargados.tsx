// Pestaña «👥 Encargados» dentro de Precios y cuentas (07-dic-2026).
// Gestiona la lista de encargados exclusivos de Cocina y permite asignarles:
//   · Empleados de nómina (`comida_encargado_empleados`)
//   · Contactos de cocina (`comida_contactos.encargado_id`)
// Todo lo que pidan bajo supervisión congela el encargado en la entrega para
// reportes PDF, cobro por encargado, precios especiales y descuentos.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Card } from './ui';
import { useTheme } from '../theme/ThemeContext';
import { spacing, radius } from '../theme';
import { selectAllRows } from '../lib/supabase';
import {
  EncargadoCocina,
  EncargadoEmpleadoAsignacion,
  contarAsignadosPorEncargado,
  mapaEncargadoPorEmpleado,
  normalizarTextoEncargado,
  validarNombreEncargado,
} from '../lib/comidaEncargados';
import {
  asignarContactoAEncargado,
  asignarEmpleadoAEncargado,
  cambiarEstadoEncargadoCocina,
  cargarAsignacionesEncargadoEmpleados,
  crearEncargadoCocina,
  editarEncargadoCocina,
  quitarEmpleadoDeEncargado,
} from '../lib/comidaEncargadosDb';
import { ContactoCocina, contactoActivo, formatearCedula, nombreDeContacto } from '../lib/comidaContactos';

type EmpleadoSimple = {
  id: string;
  nombre: string;
  cedula: string;
  cargo: string;
  departamento: string;
  status: string;
};

type Props = {
  canEdit: boolean;
  encargados: EncargadoCocina[];
  contactos: ContactoCocina[];
  usuarioId?: string | null;
  usuarioNombre?: string | null;
  onCambio: () => Promise<void>;
};

export function CobroComidasEncargados({
  canEdit,
  encargados,
  contactos,
  usuarioId,
  usuarioNombre,
  onCambio,
}: Props) {
  const { colors } = useTheme();
  const [empleados, setEmpleados] = useState<EmpleadoSimple[]>([]);
  const [asignaciones, setAsignaciones] = useState<EncargadoEmpleadoAsignacion[]>([]);
  const [sinTablaAsig, setSinTablaAsig] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [busqEnc, setBusqEnc] = useState('');
  const [verInactivos, setVerInactivos] = useState(false);
  const [abiertoId, setAbiertoId] = useState<string | null>(null);

  // Crear / renombrar encargado
  const [nuevoOpen, setNuevoOpen] = useState(false);
  const [nuevoNombre, setNuevoNombre] = useState('');
  const [editId, setEditId] = useState<string | null>(null);
  const [editNombre, setEditNombre] = useState('');
  const [ocupado, setOcupado] = useState(false);

  // Buscadores dentro del encargado abierto
  const [busqEmp, setBusqEmp] = useState('');
  const [busqCon, setBusqCon] = useState('');

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    try {
      const [empRows, asigRes] = await Promise.all([
        selectAllRows('employees', 'id, first_name, last_name, cedula, cargo, department, status').catch(() => []),
        cargarAsignacionesEncargadoEmpleados(),
      ]);
      const listaEmp: EmpleadoSimple[] = (empRows as any[])
        .map((e) => ({
          id: String(e.id),
          nombre: `${String(e.first_name ?? '').trim()} ${String(e.last_name ?? '').trim()}`.trim() || 'Sin nombre',
          cedula: String(e.cedula ?? '').trim(),
          cargo: String(e.cargo ?? '').trim(),
          departamento: String(e.department ?? '').trim(),
          status: String(e.status ?? 'activo').toLowerCase(),
        }))
        .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
      setEmpleados(listaEmp);
      setAsignaciones(asigRes.asignaciones);
      setSinTablaAsig(asigRes.sinTabla);
    } catch (e: any) {
      setAviso(`❌ No se pudieron cargar las asignaciones: ${e?.message ?? 'revisa la conexión'}`);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => { cargarDatos(); }, [cargarDatos]);

  const encPorId = useMemo(() => new Map(encargados.map((e) => [e.id, e])), [encargados]);
  const encPorEmpleado = useMemo(() => mapaEncargadoPorEmpleado(asignaciones), [asignaciones]);
  const conteos = useMemo(() => contarAsignadosPorEncargado(asignaciones, contactos), [asignaciones, contactos]);
  const contactosActivos = useMemo(() => contactos.filter(contactoActivo), [contactos]);

  const listaEncargados = useMemo(() => {
    const q = normalizarTextoEncargado(busqEnc);
    return [...encargados]
      .filter((e) => (verInactivos ? true : e.active !== false))
      .filter((e) => !q || normalizarTextoEncargado(e.name).includes(q))
      .sort((a, b) => Number(b.active !== false) - Number(a.active !== false) || a.name.localeCompare(b.name, 'es'));
  }, [encargados, busqEnc, verInactivos]);

  const crear = async () => {
    setAviso(null);
    const errVal = validarNombreEncargado(nuevoNombre, encargados);
    if (errVal) { setAviso(`❌ ${errVal}`); return; }
    setOcupado(true);
    const res = await crearEncargadoCocina(nuevoNombre);
    setOcupado(false);
    if (res.error) { setAviso(`❌ ${res.error}`); return; }
    setNuevoNombre('');
    setNuevoOpen(false);
    if (res.encargado) setAbiertoId(res.encargado.id);
    setAviso(`✅ Encargado «${res.encargado?.name}» creado.`);
    await onCambio();
  };

  const guardarNombre = async (id: string) => {
    setAviso(null);
    const errVal = validarNombreEncargado(editNombre, encargados, id);
    if (errVal) { setAviso(`❌ ${errVal}`); return; }
    setOcupado(true);
    const res = await editarEncargadoCocina(id, editNombre);
    setOcupado(false);
    if (res.error) { setAviso(`❌ ${res.error}`); return; }
    setEditId(null);
    setEditNombre('');
    setAviso(`✅ Nombre actualizado a «${res.encargado?.name}».`);
    await onCambio();
  };

  const alternarActivo = async (enc: EncargadoCocina) => {
    setAviso(null);
    setOcupado(true);
    const res = await cambiarEstadoEncargadoCocina(enc.id, enc.active === false);
    setOcupado(false);
    if (res.error) { setAviso(`❌ ${res.error}`); return; }
    setAviso(enc.active === false ? `✅ Encargado «${enc.name}» reactivado.` : `✅ Encargado «${enc.name}» desactivado.`);
    await onCambio();
  };

  const asignarEmp = async (enc: EncargadoCocina, emp: EmpleadoSimple) => {
    setAviso(null);
    setOcupado(true);
    const previoId = encPorEmpleado.get(emp.id);
    const res = await asignarEmpleadoAEncargado({
      employeeId: emp.id,
      encargadoId: enc.id,
      assignedBy: usuarioId,
      assignedByNombre: usuarioNombre,
    });
    setOcupado(false);
    if (res.error) { setAviso(`❌ ${res.error}`); return; }
    const previoNom = previoId && previoId !== enc.id ? encPorId.get(previoId)?.name : null;
    setAviso(
      previoNom
        ? `✅ ${emp.nombre} fue reasignado de «${previoNom}» a «${enc.name}».`
        : `✅ ${emp.nombre} asignado bajo supervisión de «${enc.name}».`,
    );
    setBusqEmp('');
    await cargarDatos();
    await onCambio();
  };

  const quitarEmp = async (enc: EncargadoCocina, emp: EmpleadoSimple) => {
    setAviso(null);
    setOcupado(true);
    const res = await quitarEmpleadoDeEncargado(emp.id);
    setOcupado(false);
    if (res.error) { setAviso(`❌ ${res.error}`); return; }
    setAviso(`✅ ${emp.nombre} quitado de «${enc.name}».`);
    await cargarDatos();
    await onCambio();
  };

  const asignarCon = async (enc: EncargadoCocina, c: ContactoCocina) => {
    setAviso(null);
    setOcupado(true);
    const previoNom = c.encargado_id && c.encargado_id !== enc.id ? encPorId.get(c.encargado_id)?.name : null;
    const res = await asignarContactoAEncargado(c.id, enc.id);
    setOcupado(false);
    if (res.error) { setAviso(`❌ ${res.error}`); return; }
    setAviso(
      previoNom
        ? `✅ ${nombreDeContacto(c)} fue reasignado de «${previoNom}» a «${enc.name}».`
        : `✅ ${nombreDeContacto(c)} asignado bajo supervisión de «${enc.name}».`,
    );
    setBusqCon('');
    await onCambio();
  };

  const quitarCon = async (enc: EncargadoCocina, c: ContactoCocina) => {
    setAviso(null);
    setOcupado(true);
    const res = await asignarContactoAEncargado(c.id, null);
    setOcupado(false);
    if (res.error) { setAviso(`❌ ${res.error}`); return; }
    setAviso(`✅ ${nombreDeContacto(c)} quitado de «${enc.name}».`);
    await onCambio();
  };

  const input = {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.sm,
    color: colors.text,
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

  const empleadosActivos = useMemo(
    () => empleados.filter((e) => e.status !== 'inactivo' && e.status !== 'desincorporado'),
    [empleados],
  );

  return (
    <View style={{ gap: spacing.sm }}>
      {aviso ? (
        <TouchableOpacity
          onPress={() => setAviso(null)}
          style={{
            backgroundColor: colors.surfaceAlt,
            borderLeftWidth: 4,
            borderLeftColor: aviso.startsWith('❌') ? colors.danger : colors.success,
            borderRadius: radius.md,
            padding: spacing.sm,
          }}
        >
          <Text style={{ color: colors.text, fontSize: 13 }}>{aviso}</Text>
        </TouchableOpacity>
      ) : null}

      {sinTablaAsig ? (
        <View
          style={{
            borderWidth: 1,
            borderColor: colors.warning,
            backgroundColor: colors.warning + '18',
            borderRadius: radius.md,
            padding: spacing.sm,
          }}
        >
          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>
            ⚠️ Falta correr el SQL de asignación de empleados (`comida_encargado_empleados`) en Supabase. Mientras tanto puedes gestionar encargados y sus contactos de cocina normalmente.
          </Text>
        </View>
      ) : null}

      <Card>
        <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14, marginBottom: 4 }}>
          👥 Encargados de cocina ({encargados.filter((e) => e.active !== false).length} activos)
        </Text>
        <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.sm }}>
          Asigna empleados de nómina y contactos de cocina bajo la supervisión de cada encargado. Cuando pidan comida en Cocina, el encargado queda registrado en la entrega para reportes PDF, cobro por encargado, precios especiales y descuentos.
        </Text>
        <TextInput
          value={busqEnc}
          onChangeText={setBusqEnc}
          placeholder="🔎 Buscar encargado por nombre…"
          placeholderTextColor={colors.muted}
          style={{ ...input, marginBottom: spacing.sm }}
        />
        <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', alignItems: 'center' }}>
          {canEdit ? (
            <TouchableOpacity onPress={() => setNuevoOpen((v) => !v)} style={chip(nuevoOpen)}>
              <Text style={chipTxt(nuevoOpen)}>{nuevoOpen ? '✕ Cerrar' : '➕ Nuevo encargado'}</Text>
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity onPress={() => setVerInactivos((v) => !v)} style={chip(verInactivos)}>
            <Text style={chipTxt(verInactivos)}>{verInactivos ? 'Ocultar inactivos' : 'Ver inactivos'}</Text>
          </TouchableOpacity>
        </View>

        {nuevoOpen && canEdit ? (
          <View style={{ marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, gap: spacing.xs }}>
            <Text style={{ color: colors.muted, fontSize: 12 }}>Nombre del nuevo encargado</Text>
            <TextInput
              value={nuevoNombre}
              onChangeText={setNuevoNombre}
              placeholder="Ej. Antoni Vargas"
              placeholderTextColor={colors.muted}
              style={input}
            />
            <TouchableOpacity
              disabled={ocupado}
              onPress={crear}
              style={{
                backgroundColor: colors.brand,
                borderRadius: radius.md,
                paddingVertical: spacing.sm,
                alignItems: 'center',
                opacity: ocupado ? 0.6 : 1,
              }}
            >
              <Text style={{ color: colors.brandContrast, fontWeight: '800' }}>💾 Guardar encargado</Text>
            </TouchableOpacity>
          </View>
        ) : null}
      </Card>

      {cargando && listaEncargados.length === 0 ? (
        <Card><Text style={{ color: colors.muted }}>Cargando encargados…</Text></Card>
      ) : null}

      {listaEncargados.map((enc) => {
        const cnt = conteos.get(enc.id) ?? { empleados: 0, contactos: 0 };
        const abierto = abiertoId === enc.id;
        const editando = editId === enc.id;

        const empsDelEnc = empleados.filter((e) => encPorEmpleado.get(e.id) === enc.id);
        const consDelEnc = contactosActivos.filter((c) => c.encargado_id === enc.id);

        const qEmp = normalizarTextoEncargado(busqEmp);
        const candidatosEmp = abierto && qEmp
          ? empleadosActivos
              .filter((e) => encPorEmpleado.get(e.id) !== enc.id)
              .filter((e) => normalizarTextoEncargado(e.nombre).includes(qEmp) || normalizarTextoEncargado(e.cedula).includes(qEmp))
              .slice(0, 15)
          : [];

        const qCon = normalizarTextoEncargado(busqCon);
        const candidatosCon = abierto && qCon
          ? contactosActivos
              .filter((c) => c.encargado_id !== enc.id)
              .filter((c) => {
                const txt = `${nombreDeContacto(c)} ${c.cedula ?? ''}`;
                return normalizarTextoEncargado(txt).includes(qCon);
              })
              .slice(0, 15)
          : [];

        return (
          <Card key={enc.id}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: spacing.xs }}>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14 }}>
                  👤 {enc.name}{enc.active === false ? ' (INACTIVO)' : ''}
                </Text>
                <Text style={{ color: colors.muted, fontSize: 12 }}>
                  👷 {cnt.empleados} empleado(s) · 📇 {cnt.contactos} contacto(s)
                </Text>
              </View>
              <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' }}>
                <TouchableOpacity
                  onPress={() => {
                    setAbiertoId(abierto ? null : enc.id);
                    setBusqEmp('');
                    setBusqCon('');
                  }}
                  style={chip(abierto)}
                >
                  <Text style={chipTxt(abierto)}>{abierto ? '▲ Cerrar personal' : '👥 Ver / asignar'}</Text>
                </TouchableOpacity>
                {canEdit ? (
                  <>
                    <TouchableOpacity
                      onPress={() => {
                        if (editando) { setEditId(null); setEditNombre(''); }
                        else { setEditId(enc.id); setEditNombre(enc.name); }
                      }}
                      style={chip(editando)}
                    >
                      <Text style={chipTxt(editando)}>✏️ Renombrar</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      disabled={ocupado}
                      onPress={() => alternarActivo(enc)}
                      style={chip(false)}
                    >
                      <Text style={chipTxt(false)}>{enc.active === false ? '↩️ Reactivar' : '🚫 Desactivar'}</Text>
                    </TouchableOpacity>
                  </>
                ) : null}
              </View>
            </View>

            {editando && canEdit ? (
              <View style={{ marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, gap: spacing.xs }}>
                <TextInput
                  value={editNombre}
                  onChangeText={setEditNombre}
                  placeholder="Nuevo nombre"
                  placeholderTextColor={colors.muted}
                  style={input}
                />
                <View style={{ flexDirection: 'row', gap: spacing.xs }}>
                  <TouchableOpacity
                    disabled={ocupado}
                    onPress={() => guardarNombre(enc.id)}
                    style={{ backgroundColor: colors.brand, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}
                  >
                    <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 12 }}>💾 Guardar</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => { setEditId(null); setEditNombre(''); }}
                    style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: spacing.xs }}
                  >
                    <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>Cancelar</Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : null}

            {abierto ? (
              <View style={{ marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, gap: spacing.md }}>
                {/* Empleados de nómina */}
                <View style={{ gap: spacing.xs }}>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>
                    👷 Empleados de nómina ({empsDelEnc.length})
                  </Text>
                  {empsDelEnc.length === 0 ? (
                    <Text style={{ color: colors.muted, fontSize: 12 }}>Sin empleados asignados todavía.</Text>
                  ) : (
                    empsDelEnc.map((emp) => (
                      <View
                        key={emp.id}
                        style={{
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          paddingVertical: 6,
                          paddingHorizontal: spacing.sm,
                          borderRadius: radius.sm,
                          backgroundColor: colors.surfaceAlt,
                          gap: spacing.xs,
                        }}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>{emp.nombre}</Text>
                          <Text style={{ color: colors.muted, fontSize: 11 }}>
                            {[emp.cedula ? `C.I. ${emp.cedula}` : '', emp.cargo, emp.departamento].filter(Boolean).join(' · ')}
                          </Text>
                        </View>
                        {canEdit ? (
                          <TouchableOpacity
                            disabled={ocupado}
                            onPress={() => quitarEmp(enc, emp)}
                            style={{ borderWidth: 1, borderColor: colors.danger, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 4 }}
                          >
                            <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 11 }}>✕ Quitar</Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    ))
                  )}

                  {canEdit && !sinTablaAsig ? (
                    <View style={{ marginTop: 4, gap: spacing.xs }}>
                      <TextInput
                        value={busqEmp}
                        onChangeText={setBusqEmp}
                        placeholder="➕ Buscar empleado por nombre o cédula para asignar…"
                        placeholderTextColor={colors.muted}
                        style={input}
                      />
                      {busqEmp.trim().length > 0 ? (
                        candidatosEmp.length === 0 ? (
                          <Text style={{ color: colors.muted, fontSize: 12 }}>No se encontraron empleados disponibles.</Text>
                        ) : (
                          <View style={{ gap: 4 }}>
                            {candidatosEmp.map((emp) => {
                              const otroEncId = encPorEmpleado.get(emp.id);
                              const otroNom = otroEncId ? encPorId.get(otroEncId)?.name : null;
                              return (
                                <TouchableOpacity
                                  key={emp.id}
                                  disabled={ocupado}
                                  onPress={() => asignarEmp(enc, emp)}
                                  style={{
                                    flexDirection: 'row',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    padding: spacing.xs,
                                    borderWidth: 1,
                                    borderColor: colors.border,
                                    borderRadius: radius.sm,
                                    backgroundColor: colors.surface,
                                  }}
                                >
                                  <View style={{ flex: 1 }}>
                                    <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>{emp.nombre}</Text>
                                    <Text style={{ color: colors.muted, fontSize: 11 }}>
                                      {[emp.cedula ? `C.I. ${emp.cedula}` : '', emp.cargo, otroNom ? `actual: ${otroNom}` : ''].filter(Boolean).join(' · ')}
                                    </Text>
                                  </View>
                                  <Text style={{ color: colors.brand, fontWeight: '800', fontSize: 12 }}>
                                    {otroNom ? '⇄ Mover aquí' : '➕ Asignar'}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        )
                      ) : null}
                    </View>
                  ) : null}
                </View>

                {/* Contactos de cocina */}
                <View style={{ gap: spacing.xs, paddingTop: spacing.xs, borderTopWidth: 1, borderTopColor: colors.border }}>
                  <Text style={{ color: colors.text, fontWeight: '800', fontSize: 13 }}>
                    📇 Contactos de cocina ({consDelEnc.length})
                  </Text>
                  {consDelEnc.length === 0 ? (
                    <Text style={{ color: colors.muted, fontSize: 12 }}>Sin contactos asignados todavía.</Text>
                  ) : (
                    consDelEnc.map((c) => (
                      <View
                        key={c.id}
                        style={{
                          flexDirection: 'row',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          paddingVertical: 6,
                          paddingHorizontal: spacing.sm,
                          borderRadius: radius.sm,
                          backgroundColor: colors.surfaceAlt,
                          gap: spacing.xs,
                        }}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>{nombreDeContacto(c)}</Text>
                          <Text style={{ color: colors.muted, fontSize: 11 }}>
                            {[c.cedula ? formatearCedula(c.cedula) : '', c.telefono1 ?? ''].filter(Boolean).join(' · ')}
                          </Text>
                        </View>
                        {canEdit ? (
                          <TouchableOpacity
                            disabled={ocupado}
                            onPress={() => quitarCon(enc, c)}
                            style={{ borderWidth: 1, borderColor: colors.danger, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 4 }}
                          >
                            <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 11 }}>✕ Quitar</Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    ))
                  )}

                  {canEdit ? (
                    <View style={{ marginTop: 4, gap: spacing.xs }}>
                      <TextInput
                        value={busqCon}
                        onChangeText={setBusqCon}
                        placeholder="➕ Buscar contacto de cocina por nombre o cédula para asignar…"
                        placeholderTextColor={colors.muted}
                        style={input}
                      />
                      {busqCon.trim().length > 0 ? (
                        candidatosCon.length === 0 ? (
                          <Text style={{ color: colors.muted, fontSize: 12 }}>No se encontraron contactos disponibles.</Text>
                        ) : (
                          <View style={{ gap: 4 }}>
                            {candidatosCon.map((c) => {
                              const otroNom = c.encargado_id ? encPorId.get(c.encargado_id)?.name : null;
                              return (
                                <TouchableOpacity
                                  key={c.id}
                                  disabled={ocupado}
                                  onPress={() => asignarCon(enc, c)}
                                  style={{
                                    flexDirection: 'row',
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    padding: spacing.xs,
                                    borderWidth: 1,
                                    borderColor: colors.border,
                                    borderRadius: radius.sm,
                                    backgroundColor: colors.surface,
                                  }}
                                >
                                  <View style={{ flex: 1 }}>
                                    <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>{nombreDeContacto(c)}</Text>
                                    <Text style={{ color: colors.muted, fontSize: 11 }}>
                                      {[c.cedula ? formatearCedula(c.cedula) : '', otroNom ? `actual: ${otroNom}` : ''].filter(Boolean).join(' · ')}
                                    </Text>
                                  </View>
                                  <Text style={{ color: colors.brand, fontWeight: '800', fontSize: 12 }}>
                                    {otroNom ? '⇄ Mover aquí' : '➕ Asignar'}
                                  </Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        )
                      ) : null}
                    </View>
                  ) : null}
                </View>
              </View>
            ) : null}
          </Card>
        );
      })}

      {!cargando && listaEncargados.length === 0 ? (
        <Card><Text style={{ color: colors.muted }}>No hay encargados que coincidan con la búsqueda.</Text></Card>
      ) : null}
    </View>
  );
}
