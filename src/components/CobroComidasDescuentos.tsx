// COBRO DE COMIDAS · pestaña «🏷️ Descuentos» (07-dic-2026).
// Descuentos por separado para Empresas, Encargados (Cocina) y Contactos de cocina.
// Pueden ser en porcentaje (%) o monto fijo por plato ($), para todas las comidas o una específica.
import React, { useMemo, useState } from 'react';
import { Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Card } from './ui';
import { DateField } from './DateField';
import { useTheme } from '../theme/ThemeContext';
import { spacing, radius } from '../theme';
import { onlyDecimal, norm } from '../lib/text';
import { MEALS } from '../lib/foodCompanyMeals';
import {
  AlcancePrecio,
  DescuentoComida,
  TipoDescuentoComida,
  validarDescuentoComida,
} from '../lib/cobroComidas';
import { anularDescuentoComida, crearDescuentoComida } from '../lib/cobroComidasDb';
import { PlatoCatalogo, categoriaDePlato, esCategoriaDePlato, nombreDeCategoria, ordenarPlatos, platoActivo } from '../lib/comidaPlatos';
import { ContactoCocina, nombreDeContacto } from '../lib/comidaContactos';
import { EncargadoCocina } from '../lib/comidaEncargados';

type Props = {
  canEdit: boolean;
  hoy: string;
  usuarioId: string | null;
  descuentos: DescuentoComida[];
  sinTabla: boolean;
  empresas: { id: string; name: string }[];
  encargados: EncargadoCocina[];
  contactos: ContactoCocina[];
  platos: PlatoCatalogo[];
  onCambio: () => Promise<void> | void;
};

const dmy = (iso?: string | null) => {
  const [y, m, d] = String(iso ?? '').slice(0, 10).split('-');
  return y && m && d ? `${d}/${m}/${y}` : '—';
};

export function CobroComidasDescuentos({
  canEdit,
  hoy,
  usuarioId,
  descuentos,
  sinTabla,
  empresas,
  encargados,
  contactos,
  platos,
  onCambio,
}: Props) {
  const { colors } = useTheme();
  const [alcanceTipo, setAlcanceTipo] = useState<Exclude<AlcancePrecio, 'general'>>('empresa');
  const [alcanceId, setAlcanceId] = useState('');
  const [busqDestino, setBusqDestino] = useState('');
  const [categoria, setCategoria] = useState<string>('todas');
  const [tipoDesc, setTipoDesc] = useState<TipoDescuentoComida>('pct');
  const [valor, setValor] = useState('');
  const [desde, setDesde] = useState(hoy);
  const [conHasta, setConHasta] = useState(false);
  const [hasta, setHasta] = useState(hoy);
  const [nota, setNota] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [anulando, setAnulando] = useState<string | null>(null);
  const [motivoAnular, setMotivoAnular] = useState('');
  const [verAnulados, setVerAnulados] = useState(false);

  const platosEnLista = useMemo(() => ordenarPlatos(platos).filter(platoActivo), [platos]);

  const destinos = useMemo(() => {
    const q = norm(busqDestino.trim());
    let base: { id: string; name: string }[] = [];
    if (alcanceTipo === 'empresa') base = empresas;
    else if (alcanceTipo === 'encargado') base = encargados.filter((e) => e.active !== false).map((e) => ({ id: e.id, name: e.name }));
    else base = contactos.filter((c) => c.activo !== false).map((c) => ({ id: c.id, name: nombreDeContacto(c) }));
    return base
      .filter((x) => !q || norm(x.name).includes(q))
      .sort((a, b) => a.name.localeCompare(b.name, 'es'));
  }, [alcanceTipo, busqDestino, empresas, encargados, contactos]);

  const nombreDestino = useMemo(() => {
    const empMap = new Map(empresas.map((e) => [e.id, e.name]));
    const encMap = new Map(encargados.map((e) => [e.id, e.name]));
    const conMap = new Map(contactos.map((c) => [c.id, nombreDeContacto(c)]));
    return (tipo: string, id: string) => {
      if (tipo === 'empresa') return `🏢 ${empMap.get(id) ?? 'Empresa'}`;
      if (tipo === 'encargado') return `👤 ${encMap.get(id) ?? 'Encargado'}`;
      if (tipo === 'contacto') return `📇 ${conMap.get(id) ?? 'Contacto'}`;
      return id;
    };
  }, [empresas, encargados, contactos]);

  const etiquetaCat = (k?: string | null) => {
    if (!k || k === 'todas') return '🍽️ Todas las comidas';
    const m = MEALS.find((x) => x.key === k);
    if (m) return `${m.icon} ${m.label}`;
    if (esCategoriaDePlato(k)) return `🧾 ${nombreDeCategoria(platos, k) ?? 'Plato'}`;
    return k;
  };

  const ordenados = useMemo(
    () => descuentos
      .filter((d) => verAnulados || !d.anulada_at)
      .slice()
      .sort((a, b) => String(b.created_at ?? '').localeCompare(String(a.created_at ?? ''))),
    [descuentos, verAnulados],
  );

  const guardar = async () => {
    setAviso(null);
    const errVal = validarDescuentoComida({
      alcanceTipo,
      alcanceId,
      tipoDescuento: tipoDesc,
      valor,
      desde,
      hasta: conHasta ? hasta : null,
    });
    if (errVal) { setAviso(`❌ ${errVal}`); return; }
    setGuardando(true);
    const { error } = await crearDescuentoComida({
      alcanceTipo,
      alcanceId,
      categoria,
      tipoDescuento: tipoDesc,
      valor: Number(valor.replace(',', '.')),
      desde,
      hasta: conHasta ? hasta : null,
      nota,
    });
    setGuardando(false);
    if (error) { setAviso(`❌ ${error}`); return; }
    setValor('');
    setNota('');
    setAviso('✅ Descuento guardado. Si tiene también un precio especial, se aplican ambos.');
    await onCambio();
  };

  const confirmarAnular = async (d: DescuentoComida) => {
    const { error } = await anularDescuentoComida(d.id, motivoAnular, usuarioId);
    if (error) { setAviso(`❌ ${error}`); return; }
    setAnulando(null);
    setMotivoAnular('');
    setAviso('✅ Descuento anulado.');
    await onCambio();
  };

  const input = { backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, color: colors.text } as const;
  const chip = (activo: boolean) => ({ paddingHorizontal: spacing.md, paddingVertical: spacing.xs, borderRadius: radius.pill, borderWidth: 1, borderColor: activo ? colors.brand : colors.border, backgroundColor: activo ? colors.brand : colors.surface });
  const chipTxt = (activo: boolean) => ({ color: activo ? colors.brandContrast : colors.text, fontWeight: '700' as const, fontSize: 12 });

  if (sinTabla) {
    return (
      <Card>
        <Text style={{ color: colors.warning, fontWeight: '800', marginBottom: spacing.xs }}>
          ⚠️ Falta activar la tabla de descuentos en Supabase
        </Text>
        <Text style={{ color: colors.text, fontSize: 13 }}>
          Ejecuta el SQL aditivo de descuentos (`comida_descuentos`) en Supabase para comenzar a registrar descuentos por empresa, encargado o contacto.
        </Text>
      </Card>
    );
  }

  return (
    <>
      {aviso ? (
        <TouchableOpacity onPress={() => setAviso(null)} style={{ backgroundColor: colors.surfaceAlt, borderLeftWidth: 4, borderLeftColor: aviso.startsWith('❌') ? colors.danger : colors.success, borderRadius: radius.md, padding: spacing.sm, marginBottom: spacing.sm }}>
          <Text style={{ color: colors.text, fontSize: 13 }}>{aviso}</Text>
        </TouchableOpacity>
      ) : null}

      {canEdit ? (
        <Card>
          <Text style={{ color: colors.text, fontWeight: '800', marginBottom: spacing.xs }}>🏷️ Nuevo descuento</Text>
          <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Aplica a</Text>
          <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginBottom: spacing.xs }}>
            {([['empresa', '🏢 Empresa'], ['encargado', '👤 Encargado'], ['contacto', '📇 Contacto']] as const).map(([k, lbl]) => (
              <TouchableOpacity
                key={k}
                onPress={() => { setAlcanceTipo(k); setAlcanceId(''); setBusqDestino(''); }}
                style={chip(alcanceTipo === k)}
              >
                <Text style={chipTxt(alcanceTipo === k)}>{lbl}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <TextInput
            value={busqDestino}
            onChangeText={setBusqDestino}
            placeholder={`🔎 Buscar ${alcanceTipo}…`}
            placeholderTextColor={colors.muted}
            style={{ ...input, marginBottom: spacing.xs }}
          />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.sm }}>
            {destinos.slice(0, 24).map((d) => (
              <TouchableOpacity key={d.id} onPress={() => setAlcanceId(d.id)} style={chip(alcanceId === d.id)}>
                <Text style={chipTxt(alcanceId === d.id)}>{d.name}</Text>
              </TouchableOpacity>
            ))}
            {destinos.length === 0 ? (
              <Text style={{ color: colors.muted, fontSize: 12 }}>Sin resultados.</Text>
            ) : null}
          </View>

          <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Comida / Plato</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.sm }}>
            <TouchableOpacity onPress={() => setCategoria('todas')} style={chip(categoria === 'todas')}>
              <Text style={chipTxt(categoria === 'todas')}>🍽️ Todas</Text>
            </TouchableOpacity>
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

          <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Tipo de descuento</Text>
          <View style={{ flexDirection: 'row', gap: spacing.xs, marginBottom: spacing.xs }}>
            <TouchableOpacity onPress={() => setTipoDesc('pct')} style={chip(tipoDesc === 'pct')}>
              <Text style={chipTxt(tipoDesc === 'pct')}>% Porcentaje</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setTipoDesc('usd')} style={chip(tipoDesc === 'usd')}>
              <Text style={chipTxt(tipoDesc === 'usd')}>$ Por plato</Text>
            </TouchableOpacity>
          </View>
          <Text style={{ color: colors.muted, fontSize: 12 }}>{tipoDesc === 'pct' ? 'Porcentaje de descuento (%)' : 'Descuento por comida ($)'}</Text>
          <TextInput
            value={valor}
            onChangeText={(v) => setValor(onlyDecimal(v))}
            keyboardType="numeric"
            inputMode="decimal"
            placeholder={tipoDesc === 'pct' ? 'Ej: 10' : 'Ej: 1,00'}
            placeholderTextColor={colors.muted}
            style={{ ...input, marginBottom: spacing.sm }}
          />

          <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Desde</Text>
          <DateField value={desde} onChange={setDesde} />
          <TouchableOpacity onPress={() => setConHasta((v) => !v)} style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs, marginTop: spacing.sm }}>
            <Text style={{ fontSize: 16 }}>{conHasta ? '☑️' : '⬜'}</Text>
            <Text style={{ color: colors.text, fontSize: 13, fontWeight: '700' }}>🔒 Blindar a un rango de fechas</Text>
          </TouchableOpacity>
          {conHasta ? (
            <View style={{ marginTop: spacing.xs }}>
              <Text style={{ color: colors.muted, fontSize: 12, marginBottom: 4 }}>Hasta</Text>
              <DateField value={hasta} onChange={setHasta} />
            </View>
          ) : null}

          <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm }}>Motivo / Nota</Text>
          <TextInput value={nota} onChangeText={setNota} placeholder="Ej: Convenio especial…" placeholderTextColor={colors.muted} style={input} />

          <TouchableOpacity disabled={guardando} onPress={guardar} style={{ marginTop: spacing.sm, padding: spacing.md, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.brand, opacity: guardando ? 0.6 : 1 }}>
            <Text style={{ color: colors.brandContrast, fontWeight: '800' }}>{guardando ? 'Guardando…' : '💾 Guardar descuento'}</Text>
          </TouchableOpacity>
        </Card>
      ) : null}

      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.sm }}>
        <Text style={{ color: colors.text, fontWeight: '800' }}>Historial de descuentos</Text>
        <TouchableOpacity onPress={() => setVerAnulados((v) => !v)}>
          <Text style={{ color: colors.brandText, fontSize: 12, fontWeight: '700' }}>{verAnulados ? 'Ocultar anulados' : 'Ver anulados'}</Text>
        </TouchableOpacity>
      </View>

      {ordenados.length === 0 ? (
        <Card><Text style={{ color: colors.muted, fontSize: 13 }}>No hay descuentos registrados todavía.</Text></Card>
      ) : (
        ordenados.map((d) => (
          <Card key={d.id} style={d.anulada_at ? { opacity: 0.55 } : undefined}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 4 }}>
              <Text style={{ color: colors.text, fontWeight: '800' }}>
                {nombreDestino(d.alcance_tipo, d.alcance_id)} · {d.tipo_descuento === 'pct' ? `-${Number(d.valor)}%` : `-$${Number(d.valor).toFixed(2)}/plato`}
              </Text>
              <Text style={{ color: d.hasta ? colors.warning : colors.muted, fontSize: 12, fontWeight: '700' }}>
                {d.hasta ? `🔒 ${dmy(d.desde)} → ${dmy(d.hasta)}` : `desde ${dmy(d.desde)}`}
              </Text>
            </View>
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              {etiquetaCat(d.categoria)}{d.nota ? ` · ${d.nota}` : ''}
            </Text>
            {d.anulada_at ? (
              <Text style={{ color: colors.danger, fontSize: 11 }}>Anulado{d.anulada_motivo ? `: ${d.anulada_motivo}` : ''}</Text>
            ) : canEdit ? (
              anulando === d.id ? (
                <View style={{ marginTop: spacing.xs }}>
                  <TextInput value={motivoAnular} onChangeText={setMotivoAnular} placeholder="Motivo de la anulación" placeholderTextColor={colors.muted} style={input} />
                  <View style={{ flexDirection: 'row', gap: spacing.xs, marginTop: spacing.xs }}>
                    <TouchableOpacity onPress={() => { setAnulando(null); setMotivoAnular(''); }} style={{ flex: 1, padding: spacing.sm, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.surfaceAlt }}>
                      <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
                    </TouchableOpacity>
                    <TouchableOpacity onPress={() => confirmarAnular(d)} style={{ flex: 1, padding: spacing.sm, borderRadius: radius.md, alignItems: 'center', backgroundColor: colors.danger }}>
                      <Text style={{ color: '#fff', fontWeight: '800' }}>Sí, anular</Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ) : (
                <TouchableOpacity onPress={() => { setAnulando(d.id); setMotivoAnular(''); }} style={{ alignSelf: 'flex-start', marginTop: 4 }}>
                  <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 12 }}>🚫 Anular</Text>
                </TouchableOpacity>
              )
            ) : null}
          </Card>
        ))
      )}
    </>
  );
}
