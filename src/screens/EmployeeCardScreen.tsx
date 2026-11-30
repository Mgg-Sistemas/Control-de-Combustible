import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, Image, Linking } from 'react-native';
import { Screen, Card, Loading, SkeletonList } from '../components/ui';
import { supabase } from '../lib/supabase';
import { machineLabel } from '../lib/machineLabel';
import { Employee, EmployeeCommitmentAct } from '../types/database';
import { qrSvg, employeeQrUrl } from '../lib/qr';
import { carnetHtml, carnetCard, carnetStyles, CARNET_MM, fullName, ageFrom } from '../lib/carnet';
import { fichaEmpleadoHtml } from '../lib/ficha';
import { exportPdf, exportCardImage, urlToDataUri } from '../lib/pdf';
import { logAudit } from '../lib/audit';
import { useRealtimeRefresh } from '../hooks/useRealtime';
import { useTheme } from '../theme/ThemeContext';
import { spacing, radius } from '../theme';
import QrInactive from '../components/QrInactive';
import { leerContactos, tituloContacto } from '../lib/contactosEmergencia';
import { leerHabilidadesEmpleado } from '../lib/empleadosHabilidades';
import { leerMapaHabilidades } from '../lib/empleadosHabilidadesStorage';
import {
  MapaCargaFamiliar,
  etiquetaParentescoFamiliar,
  formatearEdadFamiliar,
  leerCargaFamiliarEmpleado,
} from '../lib/empleadosCargaFamiliar';
import { leerMapaCargaFamiliar } from '../lib/empleadosCargaFamiliarStorage';
import { listarActasCompromisoEmpleado } from '../lib/actasCompromisoDb';
import { actaCompromisoHtml, totalValorReposicionUsd, esActaRecepcion } from '../lib/actaCompromiso';
import { amonestacionHtml } from '../lib/amonestacion';
import { listarAmonestacionesEmpleado, EmployeeAmonestacionRow } from '../lib/amonestacionesDb';
import { ActaCompromisoModal } from '../components/ActaCompromisoModal';
import { leerSalarioSemanalEmpleado, formatearSalarioSemanalReporte } from '../lib/empleadosReporte';
import { MEMBRETE_POR_DEFECTO } from '../lib/constancia';
import { CartaBancoTerceroModal } from '../components/CartaBancoTerceroModal';
import { estadoCartaBancoTercero, MapaCartasBancoTercero } from '../lib/cartaBancoTercero';
import { leerMapaCartasBancoTercero } from '../lib/cartaBancoTerceroStorage';
import { ExpedienteRrhhModal } from '../components/ExpedienteRrhhModal';
import {
  CONDICIONES_INMUEBLE_RRHH,
  ExpedienteRrhhData,
  MapaExpedienteRrhh,
  TIPOS_METODO_PAGO_RRHH,
  TIPOS_VIVIENDA_RRHH,
  componerDireccionCompleta,
  estadoVigenciaCarnet,
  etiquetaGradoInstruccionRrhh,
  leerExpedienteRrhhEmpleado,
  resumenRecaudosExpediente,
  soportesActivosExpediente,
  textoCondicionSalud,
} from '../lib/expedienteRrhh';
import { leerMapaExpedienteRrhh } from '../lib/expedienteRrhhStorage';

const LOGO = require('../../assets/logo.png');
const FICHA_BG = require('../../assets/ficha-bg.jpg');

// Paleta fija de la ficha (estilo documento/carnet): fondo azulito como el logo,
// tarjetas blancas y texto oscuro, sin importar el tema claro/oscuro de la app.
const FICHA = {
  bg: '#EAF1FB',
  card: '#FFFFFF',
  brand: '#1E3A5F',
  text: '#1F2937',
  muted: '#6B7280',
  border: '#D7E3F4',
};

const STATUS: Record<string, { label: string; color: string }> = {
  activo: { label: '● Activo', color: '#16A34A' },
  inactivo: { label: '● Inactivo', color: '#DC2626' },
  suspendido: { label: '● Suspendido', color: '#F59E0B' },
};

/**
 * Ficha del trabajador. Se abre al escanear su QR (deep-link ?empleado=<id>) o
 * desde el módulo Empleados. Muestra TODOS los datos + botón para imprimir el carnet.
 */
export default function EmployeeCardScreen(props: { employeeId?: string; onExit?: () => void; onCocinaLogin?: () => void; scanned?: boolean; route?: any; navigation?: any }) {
  const { colors } = useTheme();
  const employeeId: string = props.employeeId ?? props.route?.params?.employeeId ?? '';
  const onCocinaLogin = props.onCocinaLogin;

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [emp, setEmp] = useState<(Employee & { companyName?: string }) | null>(null);
  // Horas trabajadas como operador (de operator_assignments, por cédula), agrupadas por máquina.
  const [maquinas, setMaquinas] = useState<{ id: string; code: string; hours: number; jornadas: number }[]>([]);
  const [totalHoras, setTotalHoras] = useState(0);
  // Historial de dotación/entregas (uniform_deliveries + inventory_movements de salida), más reciente primero.
  const [historial, setHistorial] = useState<{ id: string; date: string; tipo: string; detalle: string }[]>([]);
  const [actasCompromiso, setActasCompromiso] = useState<EmployeeCommitmentAct[]>([]);
  const [amonestaciones, setAmonestaciones] = useState<EmployeeAmonestacionRow[]>([]);
  const [actaModalOpen, setActaModalOpen] = useState(false);
  const [actaTipoInicial, setActaTipoInicial] = useState<'entrega' | 'recepcion'>('entrega');
  const [actaOrigenInicial, setActaOrigenInicial] = useState<EmployeeCommitmentAct | null>(null);
  const [cartaBancoOpen, setCartaBancoOpen] = useState(false);
  const [mapaCartasTercero, setMapaCartasTercero] = useState<MapaCartasBancoTercero>({});
  const [expedienteModalOpen, setExpedienteModalOpen] = useState(false);
  const [expedienteRrhh, setExpedienteRrhh] = useState<ExpedienteRrhhData | null>(null);
  const [isAnonSession, setIsAnonSession] = useState(true);

  // isRefresh=true (pull-to-refresh) no vuelve a registrar el escaneo en la
  // bitácora: ese registro es solo para la apertura inicial por QR.
  const load = async (isRefresh = false) => {
    // Si se abrió por QR sin sesión, iniciar una anónima para poder leer la ficha.
    const { data: s } = await supabase.auth.getSession();
    if (!s.session) { try { await supabase.auth.signInAnonymously(); } catch {} }
    const anon = !s.session || !!(s.session as any)?.user?.is_anonymous;
    setIsAnonSession(anon);
    // Sesión anónima (QR público del carnet): solo datos públicos, vía RPC —
    // NUNCA sueldo/banco. Sesión real (módulo Empleados): fila completa.
    const { data } = anon
      ? await supabase.rpc('employee_public_lookup', { p_id: employeeId }).then((r) => ({ data: (r.data as any)?.[0] ?? null }))
      : await supabase.from('employees').select('*, company:company_id(name)').eq('id', employeeId).maybeSingle();
    const companyName = anon ? (data as any)?.company_name : (data as any)?.company?.name;
    let mapaHabs = {};
    let mapaCartas: MapaCartasBancoTercero = {};
    let mapaCarga: MapaCargaFamiliar = {};
    let mapaExp: MapaExpedienteRrhh = {};
    try { mapaHabs = await leerMapaHabilidades(); } catch {}
    if (!anon) {
      try {
        mapaCartas = await leerMapaCartasBancoTercero();
        setMapaCartasTercero(mapaCartas);
      } catch {}
      try {
        mapaCarga = await leerMapaCargaFamiliar();
      } catch {}
      try {
        mapaExp = await leerMapaExpedienteRrhh();
      } catch {}
    }
    const expCargado = !anon && data ? leerExpedienteRrhhEmpleado(data as any, mapaExp) : null;
    setExpedienteRrhh(expCargado);
    const e = data
      ? ({
          ...(data as any),
          companyName: companyName ?? 'Sin empresa',
          habilidades: leerHabilidadesEmpleado(data as any, mapaHabs),
          carga_familiar: !anon ? leerCargaFamiliarEmpleado(data as any, mapaCarga) : [],
          carta_banco_tercero: !anon && (data as any)?.id ? (mapaCartas[(data as any).id] ?? (data as any).carta_banco_tercero ?? null) : null,
          expediente_rrhh: expCargado ?? undefined,
        })
      : null;
    setEmp(e);

    // Bitácora: registrar el ESCANEO del carnet (solo cuando se abrió por QR, no
    // desde el módulo Empleados, ni en un refresh). Así en Auditoría se ve cuándo y a quién se escaneó.
    if (!isRefresh && props.scanned && e) {
      const nombre = fullName(e) || [e.first_name, e.last_name].filter(Boolean).join(' ') || String(e.cedula ?? '');
      logAudit('SCAN', 'employees', e.id, `Carnet · ${nombre}${e.cedula ? ` · C.I ${e.cedula}` : ''}`);
    }

    // Horas trabajadas: buscar jornadas por la cédula del empleado y agrupar por máquina.
    if (e?.cedula) {
      // Se agrupa por machinery_id, NO por `code`: el nombre de la máquina se repite
      // (hay tres llamadas "RETROEXCAVADORA") y agrupar por él sumaba en una sola fila
      // las horas de máquinas distintas — en una ficha que se entrega. Se piden placa,
      // serial e identificador para poder distinguirlas al mostrarlas.
      const { data: asg } = await supabase
        .from('operator_assignments')
        .select('machinery_id, worked_hours, machinery:machinery_id(code, plate, serial, identifier)')
        .eq('cedula', String(e.cedula).trim());
      const acc = new Map<string, { id: string; code: string; hours: number; jornadas: number }>();
      let total = 0;
      (asg ?? []).forEach((r: any) => {
        const id = String(r.machinery_id ?? '') || `sin-id:${r.machinery?.code ?? '—'}`;
        const h = Number(r.worked_hours) || 0;
        total += h;
        const g = acc.get(id) ?? { id, code: machineLabel(r.machinery) || '—', hours: 0, jornadas: 0 };
        g.hours += h; g.jornadas += 1;
        acc.set(id, g);
      });
      setMaquinas([...acc.values()].sort((a, b) => b.hours - a.hours));
      setTotalHoras(Math.round(total * 100) / 100);
    }

    // Historial de dotación y entregas: combina uniform_deliveries (franelas/pantalones/calzado)
    // con inventory_movements de salida (herramientas/equipos/otros artículos) de este empleado.
    if (e?.id) {
      const items: { id: string; date: string; tipo: string; detalle: string }[] = [];

      const { data: dotacion } = await supabase
        .from('uniform_deliveries')
        .select('id, camisas, pantalones, zapatos, delivered_at, work_date, note, created_at')
        .eq('employee_id', e.id);
      (dotacion ?? []).forEach((row: any) => {
        const detalle = [
          row.camisas ? `${row.camisas} franela(s)` : null,
          row.pantalones ? `${row.pantalones} pantalón(es)` : null,
          row.zapatos ? `${row.zapatos} par(es) de calzado` : null,
        ].filter(Boolean).join(' · ') || (row.note ?? '—');
        items.push({
          id: `u-${row.id}`,
          date: row.delivered_at || row.work_date || row.created_at,
          tipo: '🦺 Dotación básica',
          detalle,
        });
      });

      // employee_ids es una columna uuid[] agregada por una migración reciente; si aún no
      // corrió en producción, la consulta falla por columna inexistente y simplemente se ignora.
      try {
        const { data: movs, error: movErr } = await supabase
          .from('inventory_movements')
          .select('id, item_id, qty, created_at')
          .eq('kind', 'salida')
          .contains('employee_ids', [e.id]);
        if (!movErr && movs && movs.length) {
          const itemIds = [...new Set(movs.map((m: any) => m.item_id).filter(Boolean))];
          let itemById = new Map<string, { name: string; unit?: string; category?: string }>();
          if (itemIds.length) {
            const { data: invItems } = await supabase
              .from('inventory_items')
              .select('id, name, unit, category')
              .in('id', itemIds);
            (invItems ?? []).forEach((it: any) => itemById.set(it.id, it));
          }
          movs.forEach((m: any) => {
            const it = itemById.get(m.item_id);
            items.push({
              id: `m-${m.id}`,
              date: m.created_at,
              tipo: '📦 ' + (it?.category || 'Herramienta/Equipo'),
              detalle: `${it?.name ?? 'Artículo'} · ${m.qty} ${it?.unit ?? ''}`.trim(),
            });
          });
        }
      } catch {}

      items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
      setHistorial(items.slice(0, 100));

      if (!anon) {
        try {
          const resActas = await listarActasCompromisoEmpleado(e.id);
          setActasCompromiso(Array.isArray(resActas?.actas) ? resActas.actas : []);
        } catch {}
        try {
          const resAmon = await listarAmonestacionesEmpleado(e.id);
          setAmonestaciones(Array.isArray(resAmon?.amonestaciones) ? resAmon.amonestaciones : []);
        } catch {}
      }
    }
    setLoading(false);
  };
  useEffect(() => { load(); }, [employeeId]);
  // isRefresh=true: no vuelve a registrar el escaneo en la bitácora al recargar por realtime.
  useRealtimeRefresh(['employees', 'payroll_companies', 'operator_assignments', 'uniform_deliveries', 'inventory_movements', 'inventory_items', 'employee_commitment_acts', 'employee_amonestaciones'], () => { load(true); });

  const onRefresh = async () => { setRefreshing(true); await load(true); setRefreshing(false); };

  // PDF = FICHA COMPLETA (todos los datos por secciones), no el carnet.
  const fichaPdf = async () => {
    if (!emp) return;
    const photoData = await urlToDataUri(emp.photo_url);
    const html = fichaEmpleadoHtml(emp, { companyName: emp.companyName, photoDataUri: photoData ?? undefined });
    await exportPdf(html, `Ficha - ${fullName(emp)}`);
  };

  const carnetImagen = async () => {
    if (!emp) return;
    let svg = '';
    try { svg = await qrSvg(employeeQrUrl(emp.id), 220); } catch {}
    // Incrusta la foto como data-URI para que la imagen se genere sin bloqueos.
    const photoData = await urlToDataUri(emp.photo_url);
    const card = carnetCard(emp, { companyName: emp.companyName, qrSvg: svg, photoOverride: photoData ?? undefined });
    await exportCardImage({
      styles: carnetStyles, card, mmW: CARNET_MM.w, mmH: CARNET_MM.h, dpi: 300,
      fileName: `Carnet - ${fullName(emp)}`,
      htmlForFallback: carnetHtml(emp, { companyName: emp.companyName, qrSvg: svg }),
    });
  };

  if (loading) return <Screen><SkeletonList /></Screen>;
  // Empleado eliminado → QR DESACTIVADO: solo el logo de la empresa (sin datos).
  if (!emp) return <QrInactive />;

  const st = STATUS[emp.status] ?? STATUS.activo;
  const age = ageFrom(emp.birth_date);

  const Row = ({ k, v }: { k: string; v?: string | null }) =>
    v ? (
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: spacing.md, paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: FICHA.border }}>
        <Text style={{ color: FICHA.muted, fontSize: 13 }}>{k}</Text>
        <Text style={{ color: FICHA.text, fontSize: 13, fontWeight: '700', flex: 1, textAlign: 'right' }}>{v}</Text>
      </View>
    ) : null;

  const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
    <Card style={{ backgroundColor: FICHA.card, borderColor: FICHA.border }}>
      <Text style={{ color: FICHA.brand, fontWeight: '800', fontSize: 14, marginBottom: spacing.xs }}>{title}</Text>
      {children}
    </Card>
  );

  return (
    <Screen bg={FICHA.bg} bgImage={FICHA_BG} bgImageOpacity={0.08} onRefresh={onRefresh} refreshing={refreshing}>
      {/* Encabezado con logo */}
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.sm }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
          <Image source={LOGO} style={{ width: 34, height: 34 }} resizeMode="contain" />
          <Text style={{ color: FICHA.brand, fontWeight: '800', fontSize: 15 }}>Ficha del trabajador</Text>
        </View>
      </View>

      {/* Foto + nombre + cargo + estado */}
      <Card style={{ backgroundColor: FICHA.card, borderColor: FICHA.border }}>
        <View style={{ alignItems: 'center' }}>
          {emp.photo_url ? (
            <View style={{ width: 130, height: 150, borderRadius: 12, borderWidth: 3, borderColor: FICHA.brand, backgroundColor: '#EEF2F7', overflow: 'hidden' }}>
              <Image source={{ uri: emp.photo_url }} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
            </View>
          ) : (
            <View style={{ width: 130, height: 150, borderRadius: 12, backgroundColor: '#EEF2F7', alignItems: 'center', justifyContent: 'center', borderWidth: 3, borderColor: FICHA.brand }}>
              <Text style={{ fontSize: 56 }}>👤</Text>
            </View>
          )}
          <Text style={{ color: FICHA.text, fontSize: 22, fontWeight: '900', marginTop: spacing.sm, textAlign: 'center' }}>{fullName(emp)}</Text>
          <Text style={{ color: FICHA.muted, fontSize: 14, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5 }}>{emp.cargo || 'Trabajador'}</Text>
          <View style={{ marginTop: spacing.xs, backgroundColor: '#EEF2F7', borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 3 }}>
            <Text style={{ color: st.color, fontWeight: '800', fontSize: 12 }}>{st.label}</Text>
          </View>
        </View>
      </Card>

      {maquinas.length > 0 ? (
        <Section title="⏱️ Horas trabajadas">
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.xs }}>
            <Text style={{ color: FICHA.muted, fontSize: 13, fontWeight: '700' }}>TOTAL</Text>
            <Text style={{ color: FICHA.brand, fontSize: 20, fontWeight: '900' }}>{totalHoras} h</Text>
          </View>
          {maquinas.map((m) => (
            <View key={m.id} style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: FICHA.border }}>
              <Text style={{ color: FICHA.text, fontSize: 13, fontWeight: '700' }}>🚜 {m.code}</Text>
              <Text style={{ color: FICHA.muted, fontSize: 13 }}>{m.jornadas} jornada(s) · <Text style={{ color: FICHA.text, fontWeight: '800' }}>{m.hours} h</Text></Text>
            </View>
          ))}
        </Section>
      ) : null}

      {historial.length > 0 ? (
        <Section title="📦 Historial de dotación y entregas">
          {historial.map((h) => (
            <View key={h.id} style={{ paddingVertical: 5, borderBottomWidth: 1, borderBottomColor: FICHA.border }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <Text style={{ color: FICHA.text, fontSize: 13, fontWeight: '700' }}>{h.tipo}</Text>
                <Text style={{ color: FICHA.muted, fontSize: 12 }}>{h.date ? new Date(h.date).toLocaleDateString('es-VE') : '—'}</Text>
              </View>
              <Text style={{ color: FICHA.muted, fontSize: 13 }}>{h.detalle}</Text>
            </View>
          ))}
        </Section>
      ) : null}

      <Section title="🪪 Identificación">
        <Row k="N° de ficha" v={emp.ficha_number} />
        <Row k="Cédula" v={emp.cedula} />
        <Row k="RIF personal" v={!isAnonSession ? expedienteRrhh?.rif || null : null} />
        <Row k="Grupo sanguíneo" v={emp.blood_type} />
        <Row k="Fecha de nacimiento" v={emp.birth_date} />
        <Row k="Edad" v={age != null ? `${age} años` : null} />
        <Row k="Género" v={emp.gender} />
        <Row k="Nacionalidad" v={emp.nationality} />
        <Row k="País de nacimiento" v={!isAnonSession ? expedienteRrhh?.paisNacimiento || null : null} />
        <Row k="Estado civil" v={emp.marital_status} />
        <Row
          k="Vigencia del carnet"
          v={
            !isAnonSession && expedienteRrhh?.carnetVence
              ? estadoVigenciaCarnet(expedienteRrhh.carnetVence).etiqueta
              : null
          }
        />
      </Section>

      <Section title="📞 Contacto">
        <Row k="Teléfono" v={emp.phone} />
        <Row k="Teléfono habitación" v={!isAnonSession ? expedienteRrhh?.telefonoHabitacion || null : null} />
        <Row k="Correo" v={emp.email} />
        <Row
          k="Dirección"
          v={
            !isAnonSession && expedienteRrhh?.domicilio && componerDireccionCompleta(expedienteRrhh.domicilio)
              ? componerDireccionCompleta(expedienteRrhh.domicilio)
              : emp.address
          }
        />
        <Row k="Ciudad" v={(!isAnonSession && expedienteRrhh?.domicilio?.ciudad) || emp.city} />
        <Row
          k="Municipio / Parroquia"
          v={
            !isAnonSession && expedienteRrhh?.domicilio
              ? [expedienteRrhh.domicilio.municipio, expedienteRrhh.domicilio.parroquia].filter(Boolean).join(' / ') || null
              : null
          }
        />
        <Row k="Estado" v={(!isAnonSession && expedienteRrhh?.domicilio?.estado) || emp.state} />
        <Row k="Zona postal" v={!isAnonSession ? expedienteRrhh?.domicilio?.zonaPostal || null : null} />
        <Row
          k="Vivienda"
          v={
            !isAnonSession && expedienteRrhh?.domicilio
              ? [
                  TIPOS_VIVIENDA_RRHH.find((t) => t.key === expedienteRrhh.domicilio.tipoVivienda)?.label,
                  CONDICIONES_INMUEBLE_RRHH.find((c) => c.key === expedienteRrhh.domicilio.condicionInmueble)?.label,
                  expedienteRrhh.domicilio.tiempoResidencia
                    ? `Reside hace: ${expedienteRrhh.domicilio.tiempoResidencia}`
                    : null,
                ]
                  .filter(Boolean)
                  .join(' · ') || null
              : null
          }
        />
      </Section>

      {!isAnonSession &&
      expedienteRrhh &&
      (expedienteRrhh.gradoInstruccion ||
        expedienteRrhh.tituloObtenido ||
        expedienteRrhh.ultimoTrabajo.empresa ||
        expedienteRrhh.ultimoTrabajo.cargo) ? (
        <Section title="🎓 Instrucción y experiencia previa">
          <Row k="Grado de instrucción" v={etiquetaGradoInstruccionRrhh(expedienteRrhh.gradoInstruccion) || null} />
          <Row k="Título obtenido" v={expedienteRrhh.tituloObtenido || null} />
          <Row k="Última empresa" v={expedienteRrhh.ultimoTrabajo.empresa || null} />
          <Row k="Último cargo" v={expedienteRrhh.ultimoTrabajo.cargo || null} />
          <Row k="Duración" v={expedienteRrhh.ultimoTrabajo.duracion || null} />
          <Row
            k="Último sueldo"
            v={
              expedienteRrhh.ultimoTrabajo.sueldo !== null
                ? `${expedienteRrhh.ultimoTrabajo.moneda === 'Bs' ? 'Bs.' : '$'} ${expedienteRrhh.ultimoTrabajo.sueldo.toFixed(2)}`
                : null
            }
          />
        </Section>
      ) : null}

      {!isAnonSession &&
      expedienteRrhh &&
      (expedienteRrhh.salud.tieneAlergias !== null || expedienteRrhh.salud.tieneEnfermedad !== null) ? (
        <Section title="🩺 Salud">
          <Row
            k="Alergias"
            v={
              expedienteRrhh.salud.tieneAlergias !== null
                ? textoCondicionSalud(expedienteRrhh.salud.tieneAlergias, expedienteRrhh.salud.alergiasDetalle)
                : null
            }
          />
          <Row
            k="Condición / enfermedad médica"
            v={
              expedienteRrhh.salud.tieneEnfermedad !== null
                ? textoCondicionSalud(expedienteRrhh.salud.tieneEnfermedad, expedienteRrhh.salud.enfermedadDetalle)
                : null
            }
          />
        </Section>
      ) : null}

      {!isAnonSession && leerCargaFamiliarEmpleado(emp).length > 0 ? (
        <Section title={`👨‍👩‍👧‍👦 Carga familiar / Hijos (${leerCargaFamiliarEmpleado(emp).length})`}>
          {leerCargaFamiliarEmpleado(emp).map((f, idx) => {
            const edadTxt = formatearEdadFamiliar(f);
            const nacPartes = String(f.fechaNacimiento || '').split('-');
            const nacDmy = nacPartes.length === 3 ? `Nac.: ${nacPartes[2]}/${nacPartes[1]}/${nacPartes[0]}` : '';
            const sexoTxt = f.sexo === 'M' ? 'Masculino' : f.sexo === 'F' ? 'Femenino' : '';
            const ciTxt = f.cedula ? `C.I. ${f.cedula}` : '';
            const flags = [f.estudia ? '📚 Estudia' : '', f.condicionMedica ? '🩺 Condición médica' : '']
              .filter(Boolean)
              .join(' · ');
            const obsTxt = f.observacion ? `(${f.observacion})` : '';
            const detalle = [f.nombre, ciTxt, edadTxt, nacDmy, sexoTxt, flags, obsTxt].filter(Boolean).join(' · ');
            const linksFam = (f.soportes ?? [])
              .filter((s) => !s.anulado)
              .map((s) => ({
                label:
                  s.tipo === 'partida_nacimiento'
                    ? 'Partida nac.'
                    : s.tipo === 'cedula'
                    ? 'Cédula'
                    : s.tipo === 'informe_medico'
                    ? 'Informe médico'
                    : s.nombre || 'Soporte',
                url: s.url,
              }));
            return (
              <View key={`fam-${idx}`}>
                <Row k={etiquetaParentescoFamiliar(f)} v={detalle} />
                {linksFam.length > 0 ? (
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingVertical: 4 }}>
                    {linksFam.map((lf, li) => (
                      <TouchableOpacity
                        key={`lf-${idx}-${li}`}
                        onPress={() => Linking.openURL(lf.url).catch(() => {})}
                        style={{
                          paddingHorizontal: 8,
                          paddingVertical: 3,
                          borderRadius: radius.pill,
                          backgroundColor: '#EEF2F7',
                          borderWidth: 1,
                          borderColor: FICHA.border,
                        }}
                      >
                        <Text style={{ color: FICHA.brand, fontWeight: '800', fontSize: 11 }}>👁️ {lf.label}</Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                ) : null}
              </View>
            );
          })}
        </Section>
      ) : null}

      {/* Varios contactos por persona (08-sep-2026): una tarjeta por contacto. */}
      {leerContactos(emp).map((c, i, todos) => (
        <Section key={i} title={'🚑 ' + tituloContacto(i, todos.length)}>
          <Row k="Nombre" v={c.nombre} />
          <Row k="Teléfono" v={c.telefono} />
          <Row k="Parentesco" v={c.parentesco} />
        </Section>
      ))}

      <Section title="💼 Datos laborales">
        <Row k="Cargo" v={emp.cargo} />
        <Row k="Departamento" v={emp.department} />
        <Row k="Grupo / zona" v={emp.grupo} />
        <Row k="Fecha de ingreso" v={emp.hire_date} />
      </Section>

      {!isAnonSession ? (
        <Section title="🏦 Datos bancarios">
          <Row k="Salario Semanal" v={leerSalarioSemanalEmpleado(emp) !== null ? formatearSalarioSemanalReporte(emp) : null} />
          <Row k="Banco" v={emp.bank_name} />
          <Row k="N° de cuenta" v={emp.bank_account} />
          <Row k="Titular" v={emp.bank_holder} />
          <Row k="Cédula del titular" v={emp.bank_cedula} />
          {(expedienteRrhh?.metodosPago ?? []).map((m, idx) => {
            const meta = TIPOS_METODO_PAGO_RRHH.find((t) => t.tipo === m.tipo);
            const titulo = `${meta?.icono ?? '💳'} ${meta?.label ?? m.tipo} (${meta?.moneda ?? ''})${m.principal ? ' ⭐' : ''}`;
            const val =
              m.tipo === 'pago_movil'
                ? [m.banco, m.telefono, m.cedula ? `C.I. ${m.cedula}` : ''].filter(Boolean).join(' · ')
                : m.tipo === 'transferencia'
                ? [m.banco, m.cuenta ? `Cta. ${m.cuenta}` : '', m.titular].filter(Boolean).join(' · ')
                : m.tipo === 'binance'
                ? m.binanceUsuario || null
                : m.trc20Direccion || null;
            return <Row key={m.id || `mp-${idx}`} k={titulo} v={val} />;
          })}
          {(() => {
            const estBco = estadoCartaBancoTercero(emp, mapaCartasTercero);
            return (
              <>
                {estBco.esTercero ? (
                  <>
                    <Row k="Titularidad de cuenta" v={estBco.etiqueta} />
                    <Row k="Parentesco / Vínculo" v={estBco.parentesco || null} />
                    <Row k="Pago Móvil autorizado" v={estBco.pagoMovilTelefono || null} />
                  </>
                ) : null}
                <TouchableOpacity
                  onPress={() => setCartaBancoOpen(true)}
                  style={{
                    marginTop: 8,
                    backgroundColor: '#7C3AED',
                    paddingVertical: 9,
                    paddingHorizontal: 12,
                    borderRadius: radius.md,
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12.5 }}>
                    🤝 {estBco.esTercero ? 'Ver / Imprimir Carta de Autorización (Banco de Tercero)' : 'Configurar Carta de Autorización de Banco de Tercero'}
                  </Text>
                </TouchableOpacity>
              </>
            );
          })()}
        </Section>
      ) : null}

      {!isAnonSession ? (
        <Section title={`🤝 Actas de compromiso, entrega y recepción de herramientas (${actasCompromiso.length})`}>
          {actasCompromiso.length === 0 ? (
            <Text style={{ color: FICHA.muted, fontSize: 13 }}>Sin actas registradas en el expediente.</Text>
          ) : (
            actasCompromiso.map((a) => {
              const esRec = esActaRecepcion(a);
              const totalUsd = totalValorReposicionUsd(a.items || []);
              return (
                <View key={a.id} style={{ paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: FICHA.border }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <View style={{ flex: 1, minWidth: 180 }}>
                      <Text style={{ color: FICHA.text, fontSize: 13, fontWeight: '800' }}>
                        {esRec ? '📥 RECEPCIÓN' : '📤 ENTREGA'} · {a.codigo || 'ACTA'} · {a.fecha_entrega}{' '}
                        {a.firma_trabajador_url ? '· ✍️ Firmada' : ''}
                      </Text>
                      <Text style={{ color: FICHA.muted, fontSize: 12 }}>
                        {(a.items || [])
                          .map((it) =>
                            esRec
                              ? `${it.cantidad_devuelta ?? it.cantidad}/${it.cantidad}x ${it.nombre} (${it.estado_retorno || 'BUENO'})`
                              : `${it.cantidad}x ${it.nombre}`
                          )
                          .join(' · ')}
                        {!esRec && totalUsd > 0 ? ` · ($${totalUsd.toFixed(2)})` : ''}
                      </Text>
                    </View>
                    <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                      {!esRec ? (
                        <TouchableOpacity
                          onPress={() => {
                            setActaTipoInicial('recepcion');
                            setActaOrigenInicial(a);
                            setActaModalOpen(true);
                          }}
                          style={{
                            backgroundColor: '#0F766E',
                            paddingHorizontal: 10,
                            paddingVertical: 6,
                            borderRadius: radius.sm,
                          }}
                        >
                          <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>📥 Recibir</Text>
                        </TouchableOpacity>
                      ) : null}
                      <TouchableOpacity
                        onPress={async () => {
                          const html = actaCompromisoHtml({
                            codigo: a.codigo,
                            fullName: fullName(emp),
                            cedula: emp.cedula,
                            cargo: a.cargo || emp.cargo,
                            department: a.departamento || emp.department,
                            fichaNumber: emp.ficha_number,
                            hireDate: emp.hire_date,
                            city: emp.city,
                            state: emp.state,
                            fechaEntrega: a.fecha_entrega,
                            items: a.items || [],
                            observaciones: a.observaciones,
                            entregadoPor: a.entregado_por,
                            entregadoCargo: a.entregado_cargo,
                            testigoNombre: a.testigo_nombre,
                            testigoCedula: a.testigo_cedula,
                            firmaTrabajadorDataUri: a.firma_trabajador_url,
                            firmaEntregaDataUri: a.firma_entrega_url,
                            tipoActa: a.tipo_acta || (esRec ? 'recepcion' : 'entrega'),
                            actaOrigenCodigo: a.acta_origen_codigo,
                            fechaEntregaOrigen: a.fecha_entrega_origen,
                            motivoRecepcion: a.motivo_recepcion,
                            resultadoRecepcion: a.resultado_recepcion,
                          });
                          const prefix = esRec ? 'Acta_Recepcion' : 'Acta_Compromiso';
                          await exportPdf(html, `${prefix}_${a.codigo || fullName(emp)}`);
                        }}
                        style={{
                          backgroundColor: FICHA.brand,
                          paddingHorizontal: 10,
                          paddingVertical: 6,
                          borderRadius: radius.sm,
                        }}
                      >
                        <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>🖨️ PDF</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              );
            })
          )}
          <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', marginTop: 8 }}>
            <TouchableOpacity
              onPress={() => {
                setActaTipoInicial('entrega');
                setActaOrigenInicial(null);
                setActaModalOpen(true);
              }}
              style={{
                flex: 1,
                minWidth: 190,
                backgroundColor: '#0369A1',
                paddingVertical: 8,
                paddingHorizontal: 12,
                borderRadius: radius.sm,
                alignItems: 'center',
              }}
            >
              <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>
                🤝 Nueva Acta de Entrega / Compromiso
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                setActaTipoInicial('recepcion');
                setActaOrigenInicial(null);
                setActaModalOpen(true);
              }}
              style={{
                flex: 1,
                minWidth: 190,
                backgroundColor: '#0F766E',
                paddingVertical: 8,
                paddingHorizontal: 12,
                borderRadius: radius.sm,
                alignItems: 'center',
              }}
            >
              <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12 }}>
                📥 Nueva Acta de Recepción / Devolución
              </Text>
            </TouchableOpacity>
          </View>
        </Section>
      ) : null}

      {!isAnonSession ? (
        <Section title={`⚠️ Historial de Amonestaciones (${amonestaciones.length})`}>
          {amonestaciones.length === 0 ? (
            <Text style={{ color: FICHA.muted, fontSize: 12 }}>
              Sin amonestaciones registradas aún para este trabajador.
            </Text>
          ) : (
            amonestaciones.map((am) => {
              const anulada = am.anulado;
              return (
                <View
                  key={am.id}
                  style={{
                    paddingVertical: 10,
                    paddingHorizontal: 10,
                    marginBottom: 8,
                    borderRadius: radius.sm,
                    borderWidth: 1,
                    borderColor: anulada ? '#FCA5A5' : FICHA.border,
                    backgroundColor: anulada ? '#FEF2F2' : '#F8FAFC',
                    opacity: anulada ? 0.85 : 1,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                    <Text style={{ color: FICHA.brand, fontWeight: '800', fontSize: 13 }}>
                      {am.codigo} · {am.grado ? am.grado.toUpperCase() : 'SIN GRADO'}
                    </Text>
                    <Text
                      style={{
                        fontSize: 10,
                        fontWeight: '800',
                        paddingHorizontal: 6,
                        paddingVertical: 2,
                        borderRadius: 4,
                        overflow: 'hidden',
                        backgroundColor: anulada ? '#DC2626' : '#16A34A',
                        color: '#FFFFFF',
                      }}
                    >
                      {anulada ? 'ANULADO' : 'VIGENTE'}
                    </Text>
                  </View>
                  <Text style={{ color: FICHA.muted, fontSize: 11, marginTop: 2 }}>
                    Fecha: {am.fecha_hecho || am.created_at.slice(0, 10)}{am.hora_hecho ? ` · ${am.hora_hecho}` : ''}
                    {am.tipo_falta ? ` · ${am.tipo_falta}` : ''}
                  </Text>
                  {am.descripcion ? (
                    <Text style={{ color: FICHA.text, fontSize: 12, marginTop: 4 }}>
                      {am.descripcion}
                    </Text>
                  ) : null}
                  {am.testigo_nombre ? (
                    <Text style={{ color: FICHA.muted, fontSize: 11, marginTop: 2 }}>
                      Testigo: {am.testigo_nombre}
                    </Text>
                  ) : null}
                  {anulada && am.motivo_anulacion ? (
                    <Text style={{ color: '#B91C1C', fontSize: 11, marginTop: 4 }}>
                      Motivo de anulación: {am.motivo_anulacion}
                    </Text>
                  ) : null}
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                    <TouchableOpacity
                      onPress={async () => {
                        const html = amonestacionHtml({
                          fullName: fullName(emp),
                          cedula: emp.cedula,
                          cargo: emp.cargo ?? null,
                          department: emp.department ?? null,
                          fichaNumber: emp.ficha_number ?? null,
                          hireDate: emp.hire_date ?? null,
                          city: emp.city ?? null,
                          state: emp.state ?? null,
                          tipoFalta: am.tipo_falta,
                          fechaHecho: am.fecha_hecho,
                          horaHecho: am.hora_hecho,
                          descripcion: am.descripcion,
                          grado: am.grado,
                          testigoNombre: am.testigo_nombre,
                          previas: am.previas_count,
                        });
                        await exportPdf(html, `Amonestacion - ${fullName(emp)} - ${am.codigo}`);
                      }}
                      style={{
                        backgroundColor: '#B45309',
                        paddingHorizontal: 10,
                        paddingVertical: 6,
                        borderRadius: radius.sm,
                      }}
                    >
                      <Text style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>
                        🖨️ Reimprimir PDF
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              );
            })
          )}
        </Section>
      ) : null}

      <ActaCompromisoModal
        visible={actaModalOpen}
        emp={emp}
        companies={[]}
        initialTipoActa={actaTipoInicial}
        initialActaOrigen={actaOrigenInicial}
        onClose={() => {
          setActaModalOpen(false);
          setActaOrigenInicial(null);
        }}
        onSaved={() => load(true)}
      />

      {!isAnonSession ? (
        <Section
          title={(() => {
            const rec = resumenRecaudosExpediente(expedienteRrhh);
            return `📋 Expediente RRHH y Soportes Digitales (${rec.cargadosBasicos}/${rec.totalBasicos} básicos)`;
          })()}
        >
          {soportesActivosExpediente(expedienteRrhh).length === 0 ? (
            <Text style={{ color: FICHA.muted, fontSize: 12.5 }}>
              Aún no se han adjuntado soportes digitales (Cédula, RIF, CV, Tipiaje, Informes).
            </Text>
          ) : (
            <View style={{ gap: 6, marginBottom: 4 }}>
              {soportesActivosExpediente(expedienteRrhh).map((s) => (
                <View
                  key={s.id}
                  style={{
                    flexDirection: 'row',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    paddingVertical: 5,
                    borderBottomWidth: 1,
                    borderBottomColor: FICHA.border,
                  }}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: FICHA.text, fontSize: 12.5, fontWeight: '800' }}>{s.etiqueta}</Text>
                    <Text style={{ color: FICHA.muted, fontSize: 11 }}>
                      {s.nombreArchivo}
                      {s.fecha ? ` · ${s.fecha}` : ''}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => Linking.openURL(s.url).catch(() => {})}
                    style={{
                      backgroundColor: FICHA.brand,
                      paddingHorizontal: 10,
                      paddingVertical: 5,
                      borderRadius: radius.sm,
                    }}
                  >
                    <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>👁️ Ver</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}
          <TouchableOpacity
            onPress={() => setExpedienteModalOpen(true)}
            style={{
              marginTop: 8,
              backgroundColor: '#0284C7',
              paddingVertical: 9,
              paddingHorizontal: 12,
              borderRadius: radius.md,
              alignItems: 'center',
            }}
          >
            <Text style={{ color: '#fff', fontWeight: '800', fontSize: 12.5 }}>
              📋 Abrir / Editar Expediente RRHH, Soportes y Hoja de Ingreso
            </Text>
          </TouchableOpacity>
        </Section>
      ) : null}

      {!isAnonSession ? (
        <ExpedienteRrhhModal
          visible={expedienteModalOpen}
          emp={emp}
          expedienteActual={expedienteRrhh}
          cargaFamiliarActual={leerCargaFamiliarEmpleado(emp)}
          companyName={emp.companyName}
          onClose={() => setExpedienteModalOpen(false)}
          onSaved={() => load(true)}
        />
      ) : null}

      {!isAnonSession ? (
        <CartaBancoTerceroModal
          visible={cartaBancoOpen}
          emp={emp}
          cartaActual={emp?.id ? mapaCartasTercero[emp.id] ?? null : null}
          onClose={() => setCartaBancoOpen(false)}
          onSaved={() => load(true)}
        />
      ) : null}

      {emp.habilidades && emp.habilidades.length > 0 ? (
        <Section title="🛠️ Habilidades">
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {emp.habilidades.map((hab, idx) => (
              <View
                key={`${hab}-${idx}`}
                style={{
                  backgroundColor: '#EEF2F7',
                  borderWidth: 1,
                  borderColor: FICHA.border,
                  borderRadius: radius.pill,
                  paddingHorizontal: spacing.sm,
                  paddingVertical: 4,
                }}
              >
                <Text style={{ color: FICHA.brand, fontWeight: '800', fontSize: 12 }}>🛠️ {hab}</Text>
              </View>
            ))}
          </View>
        </Section>
      ) : null}

      {emp.notes ? (
        <Section title="📝 Notas">
          <Text style={{ color: FICHA.text, fontSize: 13 }}>{emp.notes}</Text>
        </Section>
      ) : null}

      {/* Cocina: entrar con su nombre para registrar la comida de esta persona. */}
      {onCocinaLogin ? (
        <TouchableOpacity onPress={onCocinaLogin} style={{ marginTop: spacing.sm, padding: spacing.md, borderRadius: radius.md, alignItems: 'center', backgroundColor: '#1E9E4A' }}>
          <Text style={{ color: '#fff', fontWeight: '800' }}>🍽️ ¿Eres de cocina? Inicia sesión para registrar comida</Text>
        </TouchableOpacity>
      ) : null}

      <Text style={{ color: FICHA.muted, fontSize: 12, marginTop: spacing.sm, textAlign: 'center' }}>PDF = ficha completa (todos los datos) · Imagen = carnet (54 × 86 mm)</Text>
      <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.xs }}>
        <TouchableOpacity onPress={fichaPdf} style={{ flex: 1, padding: spacing.md, borderRadius: radius.md, alignItems: 'center', backgroundColor: FICHA.brand }}>
          <Text style={{ color: '#fff', fontWeight: '800' }}>📄 Ficha completa (PDF)</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={carnetImagen} style={{ flex: 1, padding: spacing.md, borderRadius: radius.md, alignItems: 'center', backgroundColor: '#059669' }}>
          <Text style={{ color: '#fff', fontWeight: '800' }}>🖼️ Carnet (imagen)</Text>
        </TouchableOpacity>
      </View>
      <View style={{ height: spacing.lg }} />
    </Screen>
  );
}
