// Tarjeta de control de Hielo (bolsas) y Agua (botellones) en Distribución de comida (08-dic-2026).
// Muestra en vivo cuánto se despachó (empresa + contactos) y cuánto llegó, con saldo del día/rango,
// y permite registrar llegadas de bolsas de hielo y botellones de agua (con anulación por motivo).
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Card } from './ui';
import { Plegable } from './Plegable';
import { useTheme } from '../theme/ThemeContext';
import { spacing, radius } from '../theme';
import {
  DespachoEmpresaHieloAgua,
  DespachoPersonaHieloAgua,
  EntradaHieloAgua,
  TipoHieloAgua,
  calcularResumenHieloAgua,
  etiquetaTipoHieloAgua,
  validarEntradaHieloAgua,
} from '../lib/comidaHieloAgua';
import {
  anularEntradaHieloAgua,
  cargarEntradasHieloAgua,
  registrarEntradaHieloAgua,
} from '../lib/comidaHieloAguaDb';
import { useRealtimeRefresh } from '../hooks/useRealtime';

type Props = {
  desde: string;
  hasta: string;
  entregasEmpresa: readonly DespachoEmpresaHieloAgua[];
  entregasPersona: readonly DespachoPersonaHieloAgua[];
  canWrite: boolean;
  usuarioId?: string | null;
  usuarioNombre?: string | null;
  /** Si true, se presenta plegable con resumen en una línea para no saturar la pantalla diaria. */
  colapsable?: boolean;
  abiertaPorDefecto?: boolean;
};

const dmy = (iso?: string | null) => {
  const [y, m, d] = String(iso ?? '').slice(0, 10).split('-');
  return y && m && d ? `${d}/${m}/${y}` : '—';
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

export function ComidaHieloAguaCard({
  desde,
  hasta,
  entregasEmpresa,
  entregasPersona,
  canWrite,
  usuarioId,
  usuarioNombre,
  colapsable = false,
  abiertaPorDefecto = false,
}: Props) {
  const { colors } = useTheme();
  const esUnDia = desde === hasta;

  const [entradas, setEntradas] = useState<EntradaHieloAgua[]>([]);
  const [sinTabla, setSinTabla] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [listaOpen, setListaOpen] = useState(false);
  const [verAnuladas, setVerAnuladas] = useState(false);

  const [tipo, setTipo] = useState<TipoHieloAgua>('hielo');
  const [cantidad, setCantidad] = useState('');
  const [proveedor, setProveedor] = useState('');
  const [nota, setNota] = useState('');
  const [guardando, setGuardando] = useState(false);

  const [anulandoId, setAnulandoId] = useState<string | null>(null);
  const [motivoAnular, setMotivoAnular] = useState('');

  const cargar = useCallback(async () => {
    const d1 = desde <= hasta ? desde : hasta;
    const d2 = desde <= hasta ? hasta : desde;
    try {
      const res = await cargarEntradasHieloAgua(d1, d2);
      setEntradas(res.entradas);
      setSinTabla(res.sinTabla);
    } catch {
      /* si falla lectura de entradas, igual se sigue viendo lo despachado */
    }
  }, [desde, hasta]);

  useEffect(() => { cargar(); }, [cargar]);
  useRealtimeRefresh(['comida_hielo_agua_entradas'], () => { cargar(); });

  const resumen = useMemo(
    () => calcularResumenHieloAgua({
      entradas,
      entregasEmpresa,
      entregasPersona,
      fecha: esUnDia ? desde : null,
    }),
    [entradas, entregasEmpresa, entregasPersona, esUnDia, desde],
  );

  const entradasActivas = useMemo(() => entradas.filter((e) => !e.anulada_at), [entradas]);
  const entradasVisibles = useMemo(
    () => (verAnuladas ? entradas : entradasActivas),
    [entradas, entradasActivas, verAnuladas],
  );

  const guardarLlegada = async () => {
    setAviso(null);
    const errVal = validarEntradaHieloAgua({ tipo, cantidad, fecha: desde });
    if (errVal) { setAviso(`❌ ${errVal}`); return; }
    const cantNum = Number(String(cantidad).replace(',', '.'));
    setGuardando(true);
    const res = await registrarEntradaHieloAgua({
      tipo,
      cantidad: cantNum,
      fecha: desde,
      proveedor,
      nota,
      usuarioId,
      usuarioNombre,
    });
    setGuardando(false);
    if (res.error) { setAviso(`❌ ${res.error}`); return; }
    setCantidad('');
    setProveedor('');
    setNota('');
    setFormOpen(false);
    setAviso(`✅ Llegada registrada: ${cantNum} ${tipo === 'hielo' ? 'bolsa(s) de hielo' : 'botellón(es) de agua'} el ${dmy(desde)}.`);
    await cargar();
  };

  const confirmarAnular = async (id: string) => {
    const mot = motivoAnular.trim();
    if (mot.length < 3) { setAviso('❌ Escribe el motivo de la anulación (mínimo 3 caracteres).'); return; }
    setGuardando(true);
    setAviso(null);
    const res = await anularEntradaHieloAgua({ id, motivo: mot, usuarioId, usuarioNombre });
    setGuardando(false);
    if (res.error) { setAviso(`❌ ${res.error}`); return; }
    setAnulandoId(null);
    setMotivoAnular('');
    setAviso('✅ Llegada anulada correctamente.');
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

  const bloqueItem = (
    titulo: string,
    colorPrincipal: string,
    datos: { llegaron: number; despachado: number; despachadoEmpresa: number; despachadoPersona: number; saldo: number },
  ) => {
    const colorSaldo = datos.llegaron === 0 && datos.despachado === 0
      ? colors.muted
      : datos.saldo >= 0 ? colors.success : colors.warning;
    return (
      <View
        style={{
          flex: 1,
          minWidth: 155,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radius.md,
          padding: spacing.sm,
          backgroundColor: colors.surfaceAlt,
        }}
      >
        <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginBottom: 4 }}>{titulo}</Text>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
          <View>
            <Text style={{ color: colorPrincipal, fontSize: 22, fontWeight: '900' }}>{datos.despachado}</Text>
            <Text style={{ color: colors.muted, fontSize: 10, fontWeight: '700' }}>DESPACHADO</Text>
          </View>
          <View style={{ alignItems: 'flex-end' }}>
            <Text style={{ color: colors.text, fontSize: 13, fontWeight: '800' }}>📥 {datos.llegaron} llegaron</Text>
            <Text style={{ color: colorSaldo, fontSize: 12, fontWeight: '800' }}>
              Saldo: {datos.saldo > 0 ? `+${datos.saldo}` : datos.saldo}
            </Text>
          </View>
        </View>
        <Text style={{ color: colors.muted, fontSize: 10, marginTop: 4 }}>
          🏢 {datos.despachadoEmpresa} empresa · 📇 {datos.despachadoPersona} persona
        </Text>
      </View>
    );
  };

  const resumenLinea = `🧊 Hielo: ${resumen.hielo.despachado} desp. (saldo ${resumen.hielo.saldo > 0 ? `+${resumen.hielo.saldo}` : resumen.hielo.saldo}) · 💧 Agua: ${resumen.agua.despachado} desp. (saldo ${resumen.agua.saldo > 0 ? `+${resumen.agua.saldo}` : resumen.agua.saldo})`;
  const contenido = (
    <>
      {!colapsable ? (
        <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', marginBottom: spacing.xs }}>
          🧊 Hielo y 💧 Agua {esUnDia ? 'del día' : 'del rango'} (llegadas vs. despachado)
        </Text>
      ) : null}

      <View style={{ flexDirection: 'row', gap: spacing.sm, flexWrap: 'wrap' }}>
        {bloqueItem('🧊 BOLSAS DE HIELO', '#38BDF8', resumen.hielo)}
        {bloqueItem('💧 BOTELLONES DE AGUA', '#60A5FA', resumen.agua)}
      </View>

      {aviso ? (
        <TouchableOpacity
          onPress={() => setAviso(null)}
          style={{
            marginTop: spacing.sm,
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

      <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap', marginTop: spacing.sm }}>
        {canWrite && esUnDia ? (
          <TouchableOpacity onPress={() => setFormOpen((v) => !v)} style={chip(formOpen)}>
            <Text style={chipTxt(formOpen)}>
              {formOpen ? '✕ Cerrar registro' : '➕ Registrar llegada (Hielo / Agua)'}
            </Text>
          </TouchableOpacity>
        ) : null}
        <TouchableOpacity onPress={() => setListaOpen((v) => !v)} style={chip(listaOpen)}>
          <Text style={chipTxt(listaOpen)}>
            📋 Llegadas ({entradasActivas.length}) {listaOpen ? '▲' : '▾'}
          </Text>
        </TouchableOpacity>
      </View>

      {sinTabla && (formOpen || listaOpen) ? (
        <Text style={{ color: colors.warning, fontSize: 11, fontWeight: '700', marginTop: spacing.xs }}>
          ⚠️ Falta correr el SQL de `comida_hielo_agua_entradas` en Supabase para guardar llegadas. El conteo de lo despachado ya funciona en vivo.
        </Text>
      ) : null}

      {formOpen && canWrite && esUnDia ? (
        <View style={{ marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, gap: spacing.xs }}>
          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>
            📥 Registrar llegada el {dmy(desde)}
          </Text>
          <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' }}>
            <TouchableOpacity onPress={() => setTipo('hielo')} style={chip(tipo === 'hielo')}>
              <Text style={chipTxt(tipo === 'hielo')}>🧊 Bolsas de hielo</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => setTipo('agua')} style={chip(tipo === 'agua')}>
              <Text style={chipTxt(tipo === 'agua')}>💧 Botellones de agua</Text>
            </TouchableOpacity>
          </View>
          <View style={{ flexDirection: 'row', gap: spacing.xs, flexWrap: 'wrap' }}>
            <View style={{ flex: 1, minWidth: 120 }}>
              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>
                {tipo === 'hielo' ? 'Cantidad de bolsas' : 'Cantidad de botellones'}
              </Text>
              <TextInput
                value={cantidad}
                onChangeText={(v) => setCantidad(v.replace(/[^0-9]/g, ''))}
                keyboardType="numeric"
                inputMode="numeric"
                placeholder="Ej. 40"
                placeholderTextColor={colors.muted}
                style={input}
              />
            </View>
            <View style={{ flex: 2, minWidth: 160 }}>
              <Text style={{ color: colors.muted, fontSize: 11, marginBottom: 2 }}>Proveedor / quién trajo (opcional)</Text>
              <TextInput
                value={proveedor}
                onChangeText={setProveedor}
                placeholder="Ej. Hielo La Guaira"
                placeholderTextColor={colors.muted}
                style={input}
              />
            </View>
          </View>
          <TextInput
            value={nota}
            onChangeText={setNota}
            placeholder="Nota u observación (opcional)…"
            placeholderTextColor={colors.muted}
            style={input}
          />
          <TouchableOpacity
            disabled={guardando}
            onPress={guardarLlegada}
            style={{
              backgroundColor: colors.brand,
              borderRadius: radius.md,
              paddingVertical: spacing.sm,
              alignItems: 'center',
              opacity: guardando ? 0.6 : 1,
            }}
          >
            <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 13 }}>
              {guardando ? 'Guardando…' : '💾 Guardar llegada'}
            </Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {listaOpen ? (
        <View style={{ marginTop: spacing.sm, paddingTop: spacing.sm, borderTopWidth: 1, borderTopColor: colors.border, gap: spacing.xs }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>
              Historial de llegadas ({entradasVisibles.length})
            </Text>
            {entradas.some((e) => e.anulada_at) ? (
              <TouchableOpacity onPress={() => setVerAnuladas((v) => !v)}>
                <Text style={{ color: colors.brandText, fontSize: 11, fontWeight: '700' }}>
                  {verAnuladas ? 'Ocultar anuladas' : 'Ver anuladas'}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>

          {entradasVisibles.length === 0 ? (
            <Text style={{ color: colors.muted, fontSize: 12 }}>
              Sin llegadas registradas {esUnDia ? 'este día' : 'en este rango'}.
            </Text>
          ) : (
            entradasVisibles.map((e) => {
              const anulada = Boolean(e.anulada_at);
              const abriendoAnular = anulandoId === e.id;
              return (
                <View
                  key={e.id}
                  style={{
                    borderWidth: 1,
                    borderColor: colors.border,
                    borderRadius: radius.sm,
                    padding: spacing.xs,
                    backgroundColor: colors.surfaceAlt,
                    opacity: anulada ? 0.6 : 1,
                  }}
                >
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.xs }}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>
                        {etiquetaTipoHieloAgua(e.tipo)}: {e.cantidad} {!esUnDia ? `· ${dmy(e.fecha)}` : ''}
                        {anulada ? ' (ANULADA)' : ''}
                      </Text>
                      <Text style={{ color: colors.muted, fontSize: 11 }}>
                        {[
                          e.proveedor ? `Prov: ${e.proveedor}` : '',
                          e.nota ? e.nota : '',
                          e.created_by_nombre ? `por ${e.created_by_nombre}` : '',
                          horaCaracas(e.created_at),
                        ].filter(Boolean).join(' · ')}
                      </Text>
                      {anulada && e.anulada_motivo ? (
                        <Text style={{ color: colors.danger, fontSize: 11 }}>
                          Motivo anulación: {e.anulada_motivo}
                        </Text>
                      ) : null}
                    </View>
                    {canWrite && !anulada ? (
                      <TouchableOpacity
                        onPress={() => {
                          setAnulandoId(abriendoAnular ? null : e.id);
                          setMotivoAnular('');
                        }}
                        style={{ borderWidth: 1, borderColor: colors.danger, borderRadius: radius.pill, paddingHorizontal: spacing.sm, paddingVertical: 3 }}
                      >
                        <Text style={{ color: colors.danger, fontWeight: '700', fontSize: 11 }}>🚫 Anular</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>

                  {abriendoAnular ? (
                    <View style={{ marginTop: 6, gap: 6 }}>
                      <TextInput
                        value={motivoAnular}
                        onChangeText={setMotivoAnular}
                        placeholder="Motivo de anulación (obligatorio)…"
                        placeholderTextColor={colors.muted}
                        style={input}
                      />
                      <View style={{ flexDirection: 'row', gap: spacing.xs }}>
                        <TouchableOpacity
                          disabled={guardando}
                          onPress={() => confirmarAnular(e.id)}
                          style={{ backgroundColor: colors.danger, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 5 }}
                        >
                          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 11 }}>Confirmar anulación</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          onPress={() => { setAnulandoId(null); setMotivoAnular(''); }}
                          style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 5 }}
                        >
                          <Text style={{ color: colors.text, fontWeight: '700', fontSize: 11 }}>Cancelar</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ) : null}
                </View>
              );
            })
          )}
        </View>
      ) : null}
    </>
  );

  if (colapsable) {
    return (
      <Plegable
        titulo={`🧊 Hielo y 💧 Agua ${esUnDia ? 'del día' : 'del rango'}`}
        resumen={resumenLinea}
        alerta={resumen.hielo.saldo < 0 || resumen.agua.saldo < 0}
        abiertaPorDefecto={abiertaPorDefecto}
      >
        {contenido}
      </Plegable>
    );
  }
  return <Card>{contenido}</Card>;
}
