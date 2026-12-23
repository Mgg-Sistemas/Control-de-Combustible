// COBRO DE COMIDAS · precios (15-sep-2026).
//
// Se abre desde la tarjeta «💵 Cobro de comidas» de Distribución de comida. Un precio por
// comida: general desde una fecha, o blindado a un rango que manda sobre el general en
// esas fechas. Nunca se borran: se anulan. Lo pasado conserva su precio.
//
// La regla (qué precio rige) vive en src/lib/cobroComidas.ts.
//
// 18-sep-2026: tercera pestaña «🧾 Platos» (CobroComidasPlatos.tsx) para crear platos
// además de las cuatro comidas, con precio obligatorio. El precio de un plato se pone
// y se cambia AQUÍ, en «💲 Precios», igual que el de una comida: su categoría es
// `plato_…` (ver src/lib/comidaPlatos.ts).
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Modal, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Screen, SectionTitle, Card } from './ui';
import { DateField } from './DateField';
import { useTheme } from '../theme/ThemeContext';
import { spacing, radius } from '../theme';
import { onlyDecimal, norm } from '../lib/text';
import { MEALS } from '../lib/foodCompanyMeals';
import { AlcancePrecio, DescuentoComida, precioComidaEn, validarEdicionPrecioComida, validarPrecioComida, PrecioComida } from '../lib/cobroComidas';
import { anularPrecioComida, cargarDescuentosComida, cargarPreciosComida, crearPrecioComida, editarPrecioComida } from '../lib/cobroComidasDb';
import { PlatoCatalogo, categoriaDePlato, esCategoriaDePlato, nombreDeCategoria, ordenarPlatos, platoActivo } from '../lib/comidaPlatos';
import { cargarPlatos } from '../lib/comidaPlatosDb';
import { ContactoCocina, nombreDeContacto } from '../lib/comidaContactos';
import { cargarContactos } from '../lib/comidaContactosDb';
import { EncargadoCocina } from '../lib/comidaEncargados';
import { cargarEncargadosCocina } from '../lib/comidaEncargadosDb';
import { supabase } from '../lib/supabase';
import { CobroComidasCuentas } from './CobroComidasCuentas';
import { CobroComidasPlatos } from './CobroComidasPlatos';
import { CobroComidasContactos } from './CobroComidasContactos';
import { CobroComidasDescuentos } from './CobroComidasDescuentos';
import { CobroComidasEncargados } from './CobroComidasEncargados';

type PestanaPreciosComida = 'precios' | 'descuentos' | 'platos' | 'contactos' | 'encargados' | 'cuentas';

type Props = {
  visible: boolean;
  onClose: () => void;
  canEdit: boolean;
  usuarioId: string | null;
  /** Nombre de quien está usando la pantalla: queda en el contacto que cree. */
  usuarioNombre?: string | null;
  hoy: string;
  /** Pestaña inicial al abrir el panel (ej. saltar directo a 'precios' o 'platos' desde una alerta). */
  pestanaInicial?: PestanaPreciosComida;
  /** Se llama después de guardar algo, para que el cobro recalcule. */
  onChanged: () => void;
};

const dmy = (iso?: string | null) => {
  const [y, m, d] = String(iso ?? '').slice(0, 10).split('-');
  return y && m && d ? `${d}/${m}/${y}` : '—';
};
const usd = (n: unknown) => `$${Number(n || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const etiquetaCon = (platos: PlatoCatalogo[]) => (k: string) => {
  const m = MEALS.find((x) => x.key === k);
  if (m) return `${m.icon} ${m.label}`;
  if (esCategoriaDePlato(k)) return `🧾 ${nombreDeCategoria(platos, k) ?? 'Plato sin nombre'}`;
  return k;
};

export function CobroComidasPrecios({ visible, onClose, canEdit, usuarioId, usuarioNombre, hoy, pestanaInicial, onChanged }: Props) {
  const { colors } = useTheme();
  const [pestana, setPestana] = useState<PestanaPreciosComida>(pestanaInicial ?? 'precios');
  const [precios, setPrecios] = useState<PrecioComida[]>([]);
  const [descuentos, setDescuentos] = useState<DescuentoComida[]>([]);
  const [sinTablaDescuentos, setSinTablaDescuentos] = useState(false);
  const [encargados, setEncargados] = useState<EncargadoCocina[]>([]);
  const [platos, setPlatos] = useState<PlatoCatalogo[]>([]);
  // La agenda de cocina (21-sep-2026) y las empresas a las que se les puede asignar
  // un contacto. `sinTablaContactos` = falta correr el SQL: la pestaña lo dice y el
  // resto del módulo sigue funcionando igual.
  const [contactos, setContactos] = useState<ContactoCocina[]>([]);
  const [empresas, setEmpresas] = useState<{ id: string; name: string }[]>([]);
  const [sinTablaContactos, setSinTablaContactos] = useState(false);
  const etiqueta = useMemo(() => etiquetaCon(platos), [platos]);
  // Los platos de la lista, para las pastillas de «Nuevo precio» y «Precio vigente».
  const platosEnLista = useMemo(() => ordenarPlatos(platos).filter(platoActivo), [platos]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const [categoria, setCategoria] = useState<string>(MEALS[0].key);
  const [alcanceTipo, setAlcanceTipo] = useState<AlcancePrecio>('general');
  const [alcanceId, setAlcanceId] = useState('');
  const [busqAlcance, setBusqAlcance] = useState('');
  const [precio, setPrecio] = useState('');
  const [desde, setDesde] = useState(hoy);
  const [conHasta, setConHasta] = useState(false);
  const [hasta, setHasta] = useState(hoy);
  const [nota, setNota] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [anulando, setAnulando] = useState<string | null>(null);
  const [motivoAnular, setMotivoAnular] = useState('');
  const [verAnulados, setVerAnulados] = useState(false);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [editPrecio, setEditPrecio] = useState('');
  const [editDesde, setEditDesde] = useState(hoy);
  const [editConHasta, setEditConHasta] = useState(false);
  const [editHasta, setEditHasta] = useState(hoy);
  const [editMotivo, setEditMotivo] = useState('');
  const [guardandoEdit, setGuardandoEdit] = useState(false);

  const cargar = useCallback(async () => {
    setCargando(true);
    setError(null);
    try {
      // La agenda va en el MISMO Promise.all: si fuera una lectura aparte, la pestaña
      // de contactos se abriría vacía la primera vez y parecería que no hay nadie.
      const [p, pl, ag, comps, encs, descRes] = await Promise.all([
        cargarPreciosComida(),
        cargarPlatos(),
        cargarContactos(),
        // Solo empresas visibles: a una empresa oculta no se le asigna a nadie.
        supabase.from('companies').select('id, name, hidden').order('name', { ascending: true }),
        cargarEncargadosCocina().catch(() => [] as EncargadoCocina[]),
        cargarDescuentosComida(),
      ]);
      setPrecios(p);
      setPlatos(pl);
      setContactos(ag.contactos);
      setSinTablaContactos(ag.sinTabla);
      setEmpresas(((comps.data ?? []) as any[]).filter((c) => !c.hidden).map((c) => ({ id: String(c.id), name: String(c.name ?? '') })));
      setEncargados(encs);
      setDescuentos(descRes.descuentos);
      setSinTablaDescuentos(descRes.sinTabla);
    } catch (e: any) {
      setError(`No se pudieron leer los precios (${e?.message ?? 'revisa la conexión'}).`);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    if (visible) {
      setAviso(null);
      if (pestanaInicial) setPestana(pestanaInicial);
      cargar();
    }
  }, [visible, pestanaInicial, cargar]);

  const ordenados = useMemo(
    () => precios
      .filter((p) => verAnulados || !p.anulada_at)
      .slice()
      .sort((a, b) => String(b.created_at ?? '').localeCompare(String(a.created_at ?? ''))),
    [precios, verAnulados],
  );

  const destinosAlcance = useMemo(() => {
    const q = norm(busqAlcance.trim());
    let base: { id: string; name: string }[] = [];
    if (alcanceTipo === 'empresa') base = empresas;
    else if (alcanceTipo === 'encargado') base = encargados.filter((e) => e.active !== false).map((e) => ({ id: e.id, name: e.name }));
    else if (alcanceTipo === 'contacto') base = contactos.filter((c) => c.activo !== false).map((c) => ({ id: c.id, name: nombreDeContacto(c) }));
    return base.filter((x) => !q || norm(x.name).includes(q)).sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }, [alcanceTipo, busqAlcance, empresas, encargados, contactos]);

  const etiquetaAlcance = useMemo(() => {
    const empMap = new Map(empresas.map((e) => [e.id, e.name]));
    const encMap = new Map(encargados.map((e) => [e.id, e.name]));
    const conMap = new Map(contactos.map((c) => [c.id, nombreDeContacto(c)]));
    return (tipo?: AlcancePrecio | null, id?: string | null) => {
      if (!tipo || tipo === 'general') return '🌐 General';
      if (tipo === 'empresa') return `🏢 ${empMap.get(String(id ?? '')) ?? 'Empresa'}`;
      if (tipo === 'encargado') return `👤 ${encMap.get(String(id ?? '')) ?? 'Encargado'}`;
      if (tipo === 'contacto') return `📇 ${conMap.get(String(id ?? '')) ?? 'Contacto'}`;
      return '🌐 General';
    };
  }, [empresas, encargados, contactos]);

  const guardar = async () => {
    setAviso(null);
    if (alcanceTipo !== 'general' && !alcanceId) {
      setAviso(`❌ Selecciona la ${alcanceTipo} a la que aplica este precio especial.`);
      return;
    }
    // Válidas: las cuatro comidas y TODOS los platos (también un quitado de la lista,
    // que puede necesitar precio para sus entregas viejas).
    const validas = [...MEALS.map((m) => m.key as string), ...platos.map((p) => categoriaDePlato(p.id)).filter(Boolean)];
    const motivo = validarPrecioComida({ categoria, precio, desde, hasta: conHasta ? hasta : null }, validas);
    if (motivo) { setAviso(`❌ ${motivo}`); return; }
    setGuardando(true);
    const { error: err } = await crearPrecioComida({
      categoria,
      precio: Number(precio.replace(',', '.')),
      desde,
      hasta: conHasta ? hasta : null,
      nota,
      alcanceTipo,
      alcanceId: alcanceTipo === 'general' ? null : alcanceId,
    });
    setGuardando(false);
    if (err) { setAviso(`❌ ${err}`); return; }
    const alcTxt = alcanceTipo === 'general' ? '' : ` (${etiquetaAlcance(alcanceTipo, alcanceId)})`;
    setAviso(conHasta
      ? `✅ ${etiqueta(categoria)}${alcTxt} a ${usd(precio.replace(',', '.'))} blindado del ${dmy(desde)} al ${dmy(hasta)}. Fuera de ese rango no cambia nada.`
      : `✅ ${etiqueta(categoria)}${alcTxt} a ${usd(precio.replace(',', '.'))} desde el ${dmy(desde)} en adelante. Los días anteriores conservan su precio.`);
    setPrecio(''); setNota('');
    await cargar();
    onChanged();
  };

  const confirmarAnular = async (p: PrecioComida) => {
    const { error: err } = await anularPrecioComida(p.id, motivoAnular, usuarioId);
    if (err) { setAviso(`❌ ${err}`); return; }
    setAnulando(null); setMotivoAnular('');
    setAviso('✅ Precio anulado. Los días que cubría vuelven a tomar el precio que corresponda.');
    await cargar();
    onChanged();
  };

  const abrirEditar = (p: PrecioComida) => {
    setAnulando(null);
    setEditandoId(p.id);
    setEditPrecio(String(p.precio ?? ''));
    setEditDesde(String(p.desde ?? hoy).slice(0, 10));
    setEditConHasta(!!p.hasta);
    setEditHasta(String(p.hasta ?? p.desde ?? hoy).slice(0, 10));
    setEditMotivo('');
    setAviso(null);
  };

  const confirmarEditar = async (p: PrecioComida) => {
    setAviso(null);
    const validas = [...MEALS.map((m) => m.key as string), ...platos.map((pl) => categoriaDePlato(pl.id)).filter(Boolean)];
    const errVal = validarEdicionPrecioComida(
      { categoria: p.categoria, precio: editPrecio, desde: editDesde, hasta: editConHasta ? editHasta : null, motivo: editMotivo },
      validas,
    );
    if (errVal) { setAviso(`❌ ${errVal}`); return; }
    setGuardandoEdit(true);
    const { error: err } = await editarPrecioComida({
      idAnterior: p.id,
      categoria: p.categoria,
      precio: Number(editPrecio.replace(',', '.')),
      desde: editDesde,
      hasta: editConHasta ? editHasta : null,
      motivo: editMotivo,
      usuarioId,
      alcanceTipo: (p.alcance_tipo as AlcancePrecio) || 'general',
      alcanceId: p.alcance_id ?? null,
    });
    setGuardandoEdit(false);
    if (err) { setAviso(`❌ ${err}`); return; }
    setEditandoId(null);
    setEditMotivo('');
    setAviso(`✅ ${etiqueta(p.categoria)} actualizado a ${usd(editPrecio.replace(',', '.'))} (motivo registrado).`);
    await cargar();
    onChanged();
  };

  const input = { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text } as const;
  const chip = (activo: boolean) => ({ paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill, borderWidth: 1, borderColor: activo ? colors.brand : colors.border, backgroundColor: activo ? colors.brand : colors.surface });
  const chipTxt = (activo: boolean) => ({ color: activo ? colors.brandContrast : colors.text, fontWeight: '700' as const, fontSize: 12 });

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <Screen>
        <TouchableOpacity onPress={onClose} style={{ paddingVertical: spacing.xs, marginBottom: spacing.xs }}>
          <Text style={{ color: colors.brandText, fontWeight: '800' }}>← Volver</Text>
        </TouchableOpacity>
        <SectionTitle>💲 Precios y cuentas</SectionTitle>
        <Text style={{ color: colors.muted, fontSize: 12, marginBottom: spacing.sm }}>
          El precio de cada comida y de cada plato, los platos que se entregan además de las cuatro comidas y, por
          cuenta, si se cobra y quién es su encargado. Todo cambio rige desde la fecha que elijas y no toca lo anterior.
        </Text>
        <View style={{ flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.sm, flexWrap: 'wrap' }}>
          <TouchableOpacity onPress={() => setPestana('precios')} style={chip(pestana === 'precios')}>
            <Text style={chipTxt(pestana === 'precios')}>💲 Precios</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setPestana('descuentos')} style={chip(pestana === 'descuentos')}>
            <Text style={chipTxt(pestana === 'descuentos')}>🏷️ Descuentos</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setPestana('platos')} style={chip(pestana === 'platos')}>
            <Text style={chipTxt(pestana === 'platos')}>🧾 Platos</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setPestana('contactos')} style={chip(pestana === 'contactos')}>
            <Text style={chipTxt(pestana === 'contactos')}>📇 Contactos</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setPestana('encargados')} style={chip(pestana === 'encargados')}>
            <Text style={chipTxt(pestana === 'encargados')}>👥 Encargados</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => setPestana('cuentas')} style={chip(pestana === 'cuentas')}>
            <Text style={chipTxt(pestana === 'cuentas')}>👤 Cuentas</Text>
          </TouchableOpacity>
        </View>

        {error ? (
          <View style={{ borderWidth: 1, borderColor: colors.danger, backgroundColor: colors.dangerSoftBg, borderRadius: radius.md, padding: spacing.sm, marginBottom: spacing.sm }}>
            <Text style={{ color: colors.danger, fontWeight: '700' }}>⚠️ {error}</Text>
          </View>
        ) : null}
        {aviso ? (
          <TouchableOpacity onPress={() => setAviso(null)} style={{ backgroundColor: colors.surfaceAlt, borderLeftWidth: 4, borderLeftColor: aviso.startsWith('❌') ? colors.danger : colors.success, borderRadius: radius.md, padding: spacing.sm, marginBottom: spacing.sm }}>
            <Text style={{ color: colors.text, fontSize: 13 }}>{aviso}</Text>
          </TouchableOpacity>
        ) : null}

        {pestana === 'cuentas' ? (
          <CobroComidasCuentas canEdit={canEdit} hoy={hoy} onChanged={onChanged} />
        ) : pestana === 'descuentos' ? (
          <ScrollView style={{ flex: 1 }}>
            <CobroComidasDescuentos
              canEdit={canEdit}
              hoy={hoy}
              usuarioId={usuarioId}
              descuentos={descuentos}
              sinTabla={sinTablaDescuentos}
              empresas={empresas}
              encargados={encargados}
              contactos={contactos}
              platos={platos}
              onCambio={async () => { await cargar(); onChanged(); }}
            />
            <View style={{ height: spacing.lg }} />
          </ScrollView>
        ) : pestana === 'encargados' ? (
          <ScrollView style={{ flex: 1 }}>
            <CobroComidasEncargados
              canEdit={canEdit}
              encargados={encargados}
              contactos={contactos}
              usuarioId={usuarioId}
              usuarioNombre={usuarioNombre}
              onCambio={async () => { await cargar(); onChanged(); }}
            />
            <View style={{ height: spacing.lg }} />
          </ScrollView>
        ) : pestana === 'contactos' ? (
          <ScrollView style={{ flex: 1 }}>
            <CobroComidasContactos
              canEdit={canEdit}
              contactos={contactos}
              empresas={empresas}
              cargando={cargando}
              sinTabla={sinTablaContactos}
              quien={{ id: usuarioId, nombre: usuarioNombre }}
              onCambio={async () => { await cargar(); onChanged(); }}
            />
            <View style={{ height: spacing.lg }} />
          </ScrollView>
        ) : pestana === 'platos' ? (
          <ScrollView style={{ flex: 1 }}>
            <CobroComidasPlatos
              canEdit={canEdit}
              hoy={hoy}
              precios={precios}
              platos={platos}
              cargando={cargando}
              onCambio={async () => { await cargar(); onChanged(); }}
              onPonerPrecio={(cat) => { setAviso(null); setCategoria(cat); setPestana('precios'); }}
            />
            <View style={{ height: spacing.lg }} />
          </ScrollView>
        ) : (
        <ScrollView style={{ flex: 1 }}>
          <Card>
            <Text style={{ color: colors.text, fontWeight: '800', marginBottom: spacing.xs }}>Precio vigente hoy ({dmy(hoy)})</Text>
            {MEALS.map((m) => {
              const p = precioComidaEn(precios, m.key, hoy);
              return (
                <Text key={m.key} style={{ color: colors.text, fontSize: 13 }}>
                  {m.icon} {m.label}: <Text style={{ fontWeight: '800', color: p ? colors.text : colors.warning }}>{p ? usd(p.precio) : 'sin precio'}</Text>
                  {p ? <Text style={{ color: colors.muted }}>{p.hasta ? `  · blindado ${dmy(p.desde)} → ${dmy(p.hasta)}` : `  · desde ${dmy(p.desde)}`}</Text> : null}
                </Text>
              );
            })}
            {/* Los platos también: «todos deben tener precio», y el que falta se ve en amarillo. */}
            {platosEnLista.map((pl) => {
              const cat = categoriaDePlato(pl.id);
              const p = precioComidaEn(precios, cat, hoy);
              return (
                <Text key={pl.id} style={{ color: colors.text, fontSize: 13 }}>
                  🧾 {pl.name}: <Text style={{ fontWeight: '800', color: p ? colors.text : colors.warning }}>{p ? usd(p.precio) : 'sin precio'}</Text>
                  {p ? <Text style={{ color: colors.muted }}>{p.hasta ? `  · blindado ${dmy(p.desde)} → ${dmy(p.hasta)}` : `  · desde ${dmy(p.desde)}`}</Text> : null}
                </Text>
              );
            })}
            <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.xs }}>
              🧾 Los platos se crean, se renombran y se quitan en la pestaña «🧾 Platos». Uno sin precio se cobra con el
              costo por plato que escribe la cocina hasta que se lo pongas.
            </Text>
          </Card>

          {canEdit ? (
            <Card>
              <Text style={{ color: colors.text, fontWeight: '800', marginBottom: spacing.xs }}>➕ Nuevo precio</Text>
              <View style={{ flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.sm, flexWrap: 'wrap' }}>
                {MEALS.map((m) => (
                  <TouchableOpacity key={m.key} onPress={() => setCategoria(m.key)} style={chip(categoria === m.key)}>
                    <Text style={chipTxt(categoria === m.key)}>{m.icon} {m.label}</Text>
                  </TouchableOpacity>
                ))}
                {platosEnLista.map((pl) => {
                  const cat = categoriaDePlato(pl.id);
                  return (
                    <TouchableOpacity key={pl.id} onPress={() => setCategoria(cat)} style={chip(categoria === cat)}>
                      <Text style={chipTxt(categoria === cat)}>🧾 {pl.name}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              {/* Un plato quitado de la lista no tiene pastilla: se dice cuál quedó elegido. */}
              <Text style={{ color: colors.text, fontSize: 12, marginBottom: spacing.xs }}>
                Precio para: <Text style={{ fontWeight: '800' }}>{etiqueta(categoria)}</Text>
              </Text>
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Aplica a</Text>
              <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginBottom: spacing.xs }}>
                {([['general', '🌐 General'], ['empresa', '🏢 Empresa'], ['encargado', '👤 Encargado'], ['contacto', '📇 Contacto']] as const).map(([k, lbl]) => (
                  <TouchableOpacity
                    key={k}
                    onPress={() => { setAlcanceTipo(k); setAlcanceId(''); setBusqAlcance(''); }}
                    style={chip(alcanceTipo === k)}
                  >
                    <Text style={chipTxt(alcanceTipo === k)}>{lbl}</Text>
                  </TouchableOpacity>
                ))}
              </View>
              {alcanceTipo !== 'general' ? (
                <View style={{ marginBottom: spacing.sm }}>
                  <TextInput
                    value={busqAlcance}
                    onChangeText={setBusqAlcance}
                    placeholder={`🔎 Buscar ${alcanceTipo}…`}
                    placeholderTextColor={colors.muted}
                    style={{ ...input, marginBottom: spacing.xs }}
                  />
                  <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
                    {destinosAlcance.slice(0, 24).map((d) => (
                      <TouchableOpacity key={d.id} onPress={() => setAlcanceId(d.id)} style={chip(alcanceId === d.id)}>
                        <Text style={chipTxt(alcanceId === d.id)}>{d.name}</Text>
                      </TouchableOpacity>
                    ))}
                    {destinosAlcance.length === 0 ? (
                      <Text style={{ color: colors.muted, fontSize: 12 }}>Sin resultados.</Text>
                    ) : null}
                  </View>
                </View>
              ) : null}
              <Text style={{ color: colors.muted, fontSize: 12 }}>Precio por comida ($)</Text>
              <TextInput value={precio} onChangeText={(v) => setPrecio(onlyDecimal(v))} keyboardType="numeric" inputMode="decimal" placeholder="0,00" placeholderTextColor={colors.muted} style={{ ...input, marginBottom: spacing.sm }} />
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Desde</Text>
              <DateField value={desde} onChange={setDesde} />
              <TouchableOpacity onPress={() => setConHasta((v) => !v)} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.sm }}>
                <Text style={{ fontSize: 16 }}>{conHasta ? '☑️' : '⬜'}</Text>
                <Text style={{ color: colors.text, fontSize: 13, fontWeight: '700' }}>🔒 Blindar a un rango de fechas</Text>
              </TouchableOpacity>
              <Text style={{ color: colors.muted, fontSize: 11, marginTop: 2 }}>
                {conHasta
                  ? 'Rige solo del «desde» al «hasta» y manda sobre el precio general en esas fechas.'
                  : 'Rige desde esa fecha en adelante, hasta que pongas otro.'}
              </Text>
              {conHasta ? (
                <View style={{ marginTop: spacing.xs }}>
                  <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Hasta</Text>
                  <DateField value={hasta} onChange={setHasta} />
                </View>
              ) : null}
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm }}>Nota (opcional)</Text>
              <TextInput value={nota} onChangeText={setNota} placeholder="Motivo del cambio…" placeholderTextColor={colors.muted} style={input} />
              <TouchableOpacity disabled={guardando} onPress={guardar} style={{ marginTop: spacing.sm, padding: spacing.md, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.brand, opacity: guardando ? 0.6 : 1 }}>
                <Text style={{ color: colors.brandContrast, fontWeight: '800' }}>{guardando ? 'Guardando…' : '💾 Guardar precio'}</Text>
              </TouchableOpacity>
            </Card>
          ) : null}

          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.sm }}>
            <Text style={{ color: colors.text, fontWeight: '800' }}>Historial de precios</Text>
            <TouchableOpacity onPress={() => setVerAnulados((v) => !v)}>
              <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '700' }}>{verAnulados ? 'Ocultar anulados' : 'Ver anulados'}</Text>
            </TouchableOpacity>
          </View>
          {cargando && !precios.length ? <Text style={{ color: colors.muted, marginTop: spacing.sm }}>Cargando…</Text> : null}
          {ordenados.map((p) => (
            <Card key={p.id} style={p.anulada_at ? { opacity: 0.55 } : undefined}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 4 }}>
                <Text style={{ color: colors.text, fontWeight: '800' }}>
                  {etiqueta(p.categoria)} · {usd(p.precio)} · {etiquetaAlcance(p.alcance_tipo, p.alcance_id)}
                </Text>
                <Text style={{ color: p.hasta ? colors.warning : colors.muted, fontSize: 12, fontWeight: '700' }}>
                  {p.hasta ? `🔒 ${dmy(p.desde)} → ${dmy(p.hasta)}` : `desde ${dmy(p.desde)}`}
                </Text>
              </View>
              <Text style={{ color: colors.muted, fontSize: 11 }}>
                {p.created_by_nombre ? `${p.created_by_nombre} · ` : ''}{p.created_at ? new Date(p.created_at).toLocaleString('es-VE', { timeZone: 'America/Caracas' }) : ''}
                {p.nota ? ` · ${p.nota}` : ''}
              </Text>
              {p.anulada_at ? (
                <Text style={{ color: colors.danger, fontSize: 11 }}>Anulado{p.anulada_motivo ? `: ${p.anulada_motivo}` : ''}</Text>
              ) : canEdit ? (
                editandoId === p.id ? (
                  <View style={{ marginTop: spacing.xs, padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: colors.brand, backgroundColor: colors.surfaceAlt, gap: spacing.xs }}>
                    <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>✏️ Editar precio ({etiqueta(p.categoria)})</Text>
                    <Text style={{ color: colors.muted, fontSize: 12 }}>Nuevo precio ($)</Text>
                    <TextInput value={editPrecio} onChangeText={(v) => setEditPrecio(onlyDecimal(v))} keyboardType="numeric" inputMode="decimal" placeholder="0,00" placeholderTextColor={colors.muted} style={input} />
                    <Text style={{ color: colors.muted, fontSize: 12 }}>Desde</Text>
                    <DateField value={editDesde} onChange={setEditDesde} />
                    <TouchableOpacity onPress={() => setEditConHasta((v) => !v)} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
                      <Text style={{ fontSize: 15 }}>{editConHasta ? '☑️' : '⬜'}</Text>
                      <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700' }}>🔒 Blindar a un rango de fechas</Text>
                    </TouchableOpacity>
                    {editConHasta ? (
                      <View>
                        <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 2 }}>Hasta</Text>
                        <DateField value={editHasta} onChange={setEditHasta} />
                      </View>
                    ) : null}
                    <Text style={{ color: colors.muted, fontSize: 12 }}>Motivo del cambio (obligatorio)</Text>
                    <TextInput value={editMotivo} onChangeText={setEditMotivo} placeholder="Explica por qué se modifica este precio…" placeholderTextColor={colors.muted} style={input} />
                    <View style={{ flexDirection: 'row', gap: spacing.xs, marginTop: 2 }}>
                      <TouchableOpacity disabled={guardandoEdit} onPress={() => { setEditandoId(null); setEditMotivo(''); }} style={{ flex: 1, padding: spacing.sm, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.surface }}>
                        <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
                      </TouchableOpacity>
                      <TouchableOpacity disabled={guardandoEdit} onPress={() => confirmarEditar(p)} style={{ flex: 1, padding: spacing.sm, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.brand, opacity: guardandoEdit ? 0.6 : 1 }}>
                        <Text style={{ color: colors.brandContrast, fontWeight: '800' }}>{guardandoEdit ? 'Guardando…' : '💾 Guardar cambio'}</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : anulando === p.id ? (
                  <View style={{ marginTop: spacing.xs }}>
                    <TextInput value={motivoAnular} onChangeText={setMotivoAnular} placeholder="Motivo de la anulación" placeholderTextColor={colors.muted} style={input} />
                    <View style={{ flexDirection: 'row', gap: spacing.xs, marginTop: spacing.xs }}>
                      <TouchableOpacity onPress={() => { setAnulando(null); setMotivoAnular(''); }} style={{ flex: 1, padding: spacing.sm, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.surfaceAlt }}>
                        <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
                      </TouchableOpacity>
                      <TouchableOpacity onPress={() => confirmarAnular(p)} style={{ flex: 1, padding: spacing.sm, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.danger }}>
                        <Text style={{ color: '#fff', fontWeight: '800' }}>Sí, anular</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ) : (
                  <View style={{ flexDirection: 'row', gap: spacing.md, marginTop: 4 }}>
                    <TouchableOpacity onPress={() => abrirEditar(p)}>
                      <Text style={{ color: colors.brandText, fontWeight: '700', fontSize: 12 }}>✏️ Editar</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => { setEditandoId(null); setAnulando(p.id); setMotivoAnular(''); }}>
                      <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 12 }}>🚫 Anular</Text>
                    </TouchableOpacity>
                  </View>
                )
              ) : null}
            </Card>
          ))}
          <View style={{ height: spacing.lg }} />
        </ScrollView>
        )}
      </Screen>
    </Modal>
  );
}
