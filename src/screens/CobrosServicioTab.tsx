// 💵 COBROS DE SERVICIO — pestaña dentro de Compras, al lado de Por cobrar.
//
// Pedido del cliente: «extraer de Mantenimiento Preventivo las CxC de servicios,
// reflejarlas por empresa y que al tildarlas queden en cero».
//
// ⭐ POR QUÉ UNA PESTAÑA APARTE Y NO UN MÓDULO NUEVO
//   Tesorería ya trabaja en Compras (ahí ve Por pagar). Esta vista es la MISMA
//   contabilidad de siempre —`cuentas` + `cuenta_abonos`— mirada desde el lado
//   del servicio y agrupada por empresa. No crea tablas, no duplica saldos y no
//   toca el Consolidado: cuando se mude a un módulo «Tesorería», este componente
//   se lleva tal cual.
//
// ⭐ AL COBRAR NO DESAPARECE NADA
//   Se inserta el abono en `cuenta_abonos` (el MISMO insert que usa Por cobrar),
//   los triggers que ya existen sincronizan la venta (`sales`) y la Caja
//   (`caja_movimientos`), y la fila queda con su historial. La cuenta solo pasa a
//   «pagada» cuando el saldo llega a cero.
//
// Reglas puras en `src/lib/cobrosServicio.ts`. Prueba: scripts/test-cobros-servicio.mjs
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Modal, ScrollView, useWindowDimensions } from 'react-native';
import { Screen, Card, EmptyState } from '../components/ui';
import { DateField } from '../components/DateField';
import { useToast } from '../components/ToastProvider';
import { useAuth } from '../context/AuthContext';
import { useTable } from '../hooks/useTable';
import { supabase } from '../lib/supabase';
import { spacing, radius } from '../theme';
import { useTheme } from '../theme/ThemeContext';
import { Cuenta, CuentaAbono, Company, Contacto } from '../types/database';
import { leerNumero } from '../lib/numeros';
import { anexarEventoHistorial } from '../lib/comprasHistorico';
import { inyectarComprobanteEnAbonoNota } from '../lib/cuentasPago';
import { pickAndUploadDocFile } from '../lib/photo';
import { ID_SIN_EMPRESA, NOMBRE_SIN_EMPRESA } from '../lib/cuentasEmpresa';
import {
  AbonoCobroMin,
  EstadoCobroServicio,
  FilaCobroServicio,
  ModoFechaCobros,
  VentaCobroMin,
  agruparCobrosPorEmpresa,
  construirCobrosServicio,
  estadoAlCierre,
  filtrarCobrosServicio,
  resumirCobrosPorEmpresa,
  saldoAlCierre,
  totalesCobrosServicio,
} from '../lib/cobrosServicio';

// ── Utilidades de pantalla ──────────────────────────────────────────────────
const usd = (v: unknown) =>
  `$${(Math.round((Number(v) || 0) * 100) / 100).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const hoyISO = (): string => {
  const d = new Date();
  const p = (x: number) => `${x}`.padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

const dmy = (iso?: string | null): string => {
  const [y, m, d] = String(iso ?? '').split('-');
  return y && m && d ? `${d}/${m}/${y}` : '—';
};

const METODOS = ['EFECTIVO', 'TRANSFERENCIA', 'PAGO MÓVIL', 'CHEQUE', 'ZELLE', 'OTRO'];

const ESTADOS_UI: {
  key: 'abiertas' | EstadoCobroServicio | 'todas';
  label: string;
  icon: string;
  estados: EstadoCobroServicio[] | null;
}[] = [
  { key: 'abiertas', label: 'Abiertas', icon: '🟠', estados: ['pendiente', 'abonada'] },
  { key: 'pendiente', label: 'Pendientes', icon: '🟠', estados: ['pendiente'] },
  { key: 'abonada', label: 'Abonadas', icon: '🟡', estados: ['abonada'] },
  { key: 'cobrada', label: 'Cobradas', icon: '🟢', estados: ['cobrada'] },
  { key: 'anulada', label: 'Anuladas', icon: '⚪', estados: ['anulada'] },
  { key: 'todas', label: 'Todas', icon: '📋', estados: null },
];

const estiloEstado = (estado: EstadoCobroServicio, colors: ReturnType<typeof useTheme>['colors']) => {
  if (estado === 'cobrada') return { bg: colors.successSoftBg, fg: colors.successSoftText, bd: colors.successSoftBorder, icon: '🟢', label: 'COBRADA' };
  if (estado === 'abonada') return { bg: colors.accentSoftBg, fg: colors.accentSoftText, bd: colors.accent, icon: '🟡', label: 'ABONADA' };
  if (estado === 'anulada') return { bg: colors.surfaceAlt, fg: colors.muted, bd: colors.border, icon: '⚪', label: 'ANULADA' };
  return { bg: colors.warningSoftBg, fg: colors.warningSoftText, bd: colors.warningSoftBorder, icon: '🟠', label: 'PENDIENTE' };
};

/** Nombre del usuario a partir de la nota del abono («… · Registrado por X»). */
const autorDeNota = (nota?: string | null): string | null => {
  const m = String(nota ?? '').match(/Registrado por\s+([^·\]\n]+)/i);
  return m?.[1]?.trim() || null;
};

// ── Fila de una cuenta ──────────────────────────────────────────────────────
function FilaCobro({
  fila,
  corte,
  canWrite,
  onCobrar,
}: {
  fila: FilaCobroServicio;
  corte?: string | null;
  canWrite: boolean;
  onCobrar: (f: FilaCobroServicio) => void;
}) {
  const { colors } = useTheme();
  // En «pendientes al cierre» se muestra cómo estaba la cuenta a esa fecha; el
  // botón Cobrar sigue usando el saldo de HOY (no se puede cobrar dos veces).
  const estadoMostrar: EstadoCobroServicio = corte ? estadoAlCierre(fila, corte) : fila.estado;
  const saldoMostrar = corte ? saldoAlCierre(fila, corte) : fila.saldo;
  const abonadoMostrar = corte ? Math.max(0, Math.round((fila.monto - saldoMostrar) * 100) / 100) : fila.abonado;
  const est = estiloEstado(estadoMostrar, colors);
  const abierta = (fila.estado === 'pendiente' || fila.estado === 'abonada') && fila.saldo > 0.005;
  const autorUltimo = autorDeNota(fila.ultimoCobro?.nota);

  return (
    <Card style={{ marginBottom: spacing.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm, flexWrap: 'wrap' }}>
        <View style={{ flex: 1, minWidth: 200 }}>
          <Text style={{ color: colors.text, fontWeight: '800', fontSize: 14 }}>
            {fila.ventaCodigo ?? 'Cuenta manual'}
            {fila.documento ? ` · ${fila.documento}` : ''}
          </Text>
          <Text style={{ color: colors.text, fontSize: 13, marginTop: 1 }}>{fila.cliente}</Text>
          {fila.servicios ? (
            <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>🔧 {fila.servicios}</Text>
          ) : fila.concepto ? (
            <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>{fila.concepto}</Text>
          ) : null}
          <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>
            Emitida {dmy(fila.fecha)}
            {fila.vencimiento ? ` · Vence ${dmy(fila.vencimiento)}` : ''}
            {fila.esServicio ? '' : ' · Otro (no servicio)'}
          </Text>
        </View>

        <View style={{ alignItems: 'flex-end', minWidth: 132 }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              gap: 4,
              backgroundColor: est.bg,
              borderWidth: 1,
              borderColor: est.bd,
              borderRadius: radius.pill,
              paddingHorizontal: spacing.sm,
              paddingVertical: 2,
            }}
          >
            <Text style={{ fontSize: 11 }}>{est.icon}</Text>
            <Text style={{ color: est.fg, fontWeight: '800', fontSize: 11 }}>{est.label}</Text>
          </View>
          <Text style={{ color: colors.muted, fontSize: 12, marginTop: 6 }}>Total {usd(fila.monto)}</Text>
          {abonadoMostrar > 0 ? (
            <Text style={{ color: colors.successSoftText, fontSize: 12 }}>Cobrado {usd(abonadoMostrar)}</Text>
          ) : null}
          <Text style={{ color: saldoMostrar > 0.005 ? colors.danger : colors.success, fontWeight: '900', fontSize: 17 }}>
            {usd(saldoMostrar)}
          </Text>
          {corte ? (
            <Text style={{ color: colors.muted, fontSize: 11 }}>Saldo al {dmy(corte)}</Text>
          ) : null}
          {canWrite && abierta ? (
            <TouchableOpacity
              onPress={() => onCobrar(fila)}
              activeOpacity={0.8}
              style={{
                marginTop: 6,
                backgroundColor: colors.brand,
                borderRadius: radius.pill,
                paddingHorizontal: spacing.md,
                paddingVertical: 7,
                flexDirection: 'row',
                alignItems: 'center',
                gap: 5,
              }}
            >
              <Text style={{ color: colors.brandContrast, fontSize: 13 }}>💵</Text>
              <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 12.5 }}>Cobrar</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {fila.cobros.length > 0 ? (
        <View style={{ borderTopWidth: 1, borderTopColor: colors.border, marginTop: spacing.sm, paddingTop: spacing.xs }}>
          <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800', marginBottom: 2 }}>
            COBROS REGISTRADOS ({fila.cobros.length})
          </Text>
          {fila.cobros.map((c, i) => (
            <Text key={`${c.fecha}-${i}`} style={{ color: colors.muted, fontSize: 12 }}>
              ✅ {dmy(c.fecha)} · {usd(c.monto)}
              {c.metodo ? ` · ${c.metodo}` : ''}
              {c.referencia ? ` · Ref: ${c.referencia}` : ''}
              {autorDeNota(c.nota) ? ` · ${autorDeNota(c.nota)}` : ''}
            </Text>
          ))}
        </View>
      ) : null}

      {!canWrite ? null : fila.estado === 'cobrada' ? (
        <Text style={{ color: colors.successSoftText, fontSize: 12, marginTop: 4 }}>
          Cobrada el {dmy(fila.ultimoCobro?.fecha)}{autorUltimo ? ` por ${autorUltimo}` : ''}
        </Text>
      ) : null}
    </Card>
  );
}

// ── Modal de cobro ──────────────────────────────────────────────────────────
function CobroModal({
  fila,
  notaActual,
  autor,
  autorId,
  onClose,
  onSaved,
}: {
  fila: FilaCobroServicio;
  notaActual: string | null;
  autor: string;
  autorId: string | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const { colors } = useTheme();
  const toast = useToast();
  const [monto, setMonto] = useState(String(fila.saldo));
  const [fecha, setFecha] = useState(hoyISO());
  const [metodo, setMetodo] = useState('');
  const [referencia, setReferencia] = useState('');
  const [nota, setNota] = useState('');
  const [comp, setComp] = useState<{ url: string; tipo: 'image' | 'pdf'; nombre: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const importe = leerNumero(monto);
  const restante = Math.max(0, Math.round((fila.saldo - importe) * 100) / 100);

  const subirComprobante = async () => {
    try {
      const r = await pickAndUploadDocFile('abonos_comprobantes', fila.cuentaId);
      if (!r.ok || !r.url) {
        if (r.error) toast.error(r.error);
        return;
      }
      setComp({ url: r.url, tipo: r.kind ?? 'image', nombre: r.name ?? 'Comprobante' });
      toast.success('Comprobante adjuntado.');
    } catch (e: unknown) {
      toast.error(e instanceof Error ? e.message : 'No se pudo subir el comprobante.');
    }
  };

  const guardar = async () => {
    if (!(importe > 0)) return toast.error('Escribe un monto mayor que cero.');
    if (importe > fila.saldo + 0.005) {
      return toast.error(`El cobro no puede pasar del saldo pendiente (${usd(fila.saldo)}).`);
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return toast.error('La fecha debe ser AAAA-MM-DD.');

    setBusy(true);
    const notaBase = nota.trim()
      ? `${nota.trim()} · Registrado por ${autor}`
      : `Registrado por ${autor}`;
    const notaAbono = inyectarComprobanteEnAbonoNota(notaBase, comp);

    const { error } = await supabase.from('cuenta_abonos').insert({
      cuenta_id: fila.cuentaId,
      monto: importe,
      fecha,
      metodo: metodo.trim() || null,
      referencia: referencia.trim() || null,
      nota: notaAbono,
      created_by: autorId,
    });

    if (error) {
      setBusy(false);
      return toast.error(`No se pudo registrar el cobro: ${error.message}`);
    }

    // Historial visible en la cuenta + estado «pagada» cuando queda en cero.
    // El abono ya disparó los triggers de la venta y de Caja; acá no se toca nada más.
    try {
      const detalle = [
        `Método: ${metodo.trim() || 'Sin método'}`,
        `Ref: ${referencia.trim() || 'S/Ref'}`,
        `Saldo restante: ${usd(restante)}`,
      ].join(' · ');
      const notaConEvento = anexarEventoHistorial(notaActual, {
        tipo: restante <= 0.005 ? 'pagado_completo' : 'abono_registrado',
        fecha: new Date().toISOString(),
        usuarioNombre: autor,
        usuarioId: autorId,
        origen: 'por_cobrar',
        titulo: restante <= 0.005
          ? `Cobro que salda la cuenta (${usd(importe)})`
          : `Cobro parcial registrado (${usd(importe)})`,
        detalle,
        montoAntesUsd: fila.saldo,
        montoDespuesUsd: restante,
        cuentaId: fila.cuentaId,
        empresaNombre: fila.empresaId === ID_SIN_EMPRESA ? NOMBRE_SIN_EMPRESA : fila.empresaNombre,
      });
      const patch: Record<string, unknown> = { nota: notaConEvento, updated_at: new Date().toISOString() };
      if (restante <= 0.005) {
        patch.estado = 'pagada';
        patch.settled_at = new Date().toISOString();
        patch.settled_by = autorId;
      }
      const { error: errCta } = await supabase.from('cuentas').update(patch).eq('id', fila.cuentaId);
      if (errCta) toast.error(`El cobro se guardó, pero no se pudo marcar la cuenta: ${errCta.message}`);
    } catch (e: unknown) {
      console.warn('cobros servicio · historial', e);
    }

    setBusy(false);
    toast.success(
      restante <= 0.005
        ? `✅ Cobro registrado. La cuenta quedó en cero (${usd(fila.monto)}).`
        : `✅ Cobro parcial registrado. Quedan ${usd(restante)} por cobrar.`,
    );
    onSaved();
    onClose();
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: spacing.md }}>
        <View style={{ backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, maxWidth: 620, width: '100%', alignSelf: 'center', maxHeight: '92%' }}>
          <ScrollView keyboardShouldPersistTaps="handled" style={{ maxHeight: '100%' }}>
            <Text style={{ color: colors.text, fontWeight: '900', fontSize: 17 }}>💵 Registrar cobro</Text>
            <Text style={{ color: colors.muted, fontSize: 13, marginTop: 2 }}>
              {fila.ventaCodigo ?? 'Cuenta'} · {fila.cliente}
            </Text>
            <Text style={{ color: colors.muted, fontSize: 13 }}>
              {fila.empresaNombre} · Saldo pendiente {usd(fila.saldo)}
            </Text>
            {fila.servicios ? (
              <Text style={{ color: colors.muted, fontSize: 12, marginTop: 2 }}>🔧 {fila.servicios}</Text>
            ) : null}

            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12, marginTop: spacing.md }}>Monto a cobrar (USD)</Text>
            <View style={{ flexDirection: 'row', gap: spacing.xs, alignItems: 'center', marginTop: 4 }}>
              <TextInput
                value={monto}
                onChangeText={setMonto}
                keyboardType="decimal-pad"
                inputMode="decimal"
                placeholder="0.00"
                placeholderTextColor={colors.muted}
                style={{ flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 9, color: colors.text, fontSize: 16, fontWeight: '800' }}
              />
              <TouchableOpacity
                onPress={() => setMonto(String(fila.saldo))}
                style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.pill, paddingHorizontal: spacing.md, paddingVertical: 8 }}
              >
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>Saldo completo</Text>
              </TouchableOpacity>
            </View>
            <Text style={{ color: colors.muted, fontSize: 12, marginTop: 4 }}>
              Si cobras menos, queda como abono y el resto sigue pendiente.
            </Text>

            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12, marginTop: spacing.sm }}>Fecha del cobro</Text>
            <View style={{ marginTop: 4 }}>
              <DateField value={fecha} onChange={setFecha} />
            </View>

            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12, marginTop: spacing.sm }}>Método</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 }}>
              {METODOS.map((m) => {
                const on = metodo.trim().toUpperCase() === m;
                return (
                  <TouchableOpacity
                    key={m}
                    onPress={() => setMetodo(on ? '' : m)}
                    style={{
                      borderWidth: 1,
                      borderColor: on ? colors.brand : colors.border,
                      backgroundColor: on ? colors.brand : colors.surfaceAlt,
                      borderRadius: radius.pill,
                      paddingHorizontal: spacing.sm,
                      paddingVertical: 5,
                    }}
                  >
                    <Text style={{ color: on ? colors.brandContrast : colors.text, fontSize: 12, fontWeight: '700' }}>{m}</Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <TextInput
              value={metodo}
              onChangeText={setMetodo}
              placeholder="Método (puedes escribirlo)"
              placeholderTextColor={colors.muted}
              style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 9, color: colors.text, marginTop: 6 }}
            />

            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12, marginTop: spacing.sm }}>Referencia</Text>
            <TextInput
              value={referencia}
              onChangeText={setReferencia}
              placeholder="Nº de transferencia, cheque, recibo…"
              placeholderTextColor={colors.muted}
              style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 9, color: colors.text, marginTop: 4 }}
            />

            <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12, marginTop: spacing.sm }}>Nota (opcional)</Text>
            <TextInput
              value={nota}
              onChangeText={setNota}
              placeholder="Ej.: abonó el encargado, queda debiendo el resto"
              placeholderTextColor={colors.muted}
              multiline
              style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 9, color: colors.text, marginTop: 4, minHeight: 62, textAlignVertical: 'top' }}
            />

            <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginTop: spacing.sm, flexWrap: 'wrap' }}>
              <TouchableOpacity
                onPress={subirComprobante}
                style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, paddingHorizontal: spacing.md, paddingVertical: 8 }}
              >
                <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>📎 Adjuntar comprobante</Text>
              </TouchableOpacity>
              {comp ? (
                <TouchableOpacity onPress={() => setComp(null)}>
                  <Text style={{ color: colors.muted, fontSize: 12 }}>✅ {comp.nombre} (quitar)</Text>
                </TouchableOpacity>
              ) : (
                <Text style={{ color: colors.muted, fontSize: 12 }}>Opcional: foto o PDF</Text>
              )}
            </View>

            <Text style={{ color: colors.muted, fontSize: 13, marginTop: spacing.md }}>
              Quedará pendiente después del cobro: <Text style={{ color: restante > 0.005 ? colors.danger : colors.success, fontWeight: '900' }}>{usd(restante)}</Text>
            </Text>

            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.sm, marginTop: spacing.md }}>
              <TouchableOpacity
                onPress={onClose}
                disabled={busy}
                style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingHorizontal: spacing.md, paddingVertical: 10 }}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={guardar}
                disabled={busy}
                style={{ backgroundColor: busy ? colors.muted : colors.brand, borderRadius: radius.md, paddingHorizontal: spacing.lg, paddingVertical: 10 }}
              >
                <Text style={{ color: colors.brandContrast, fontWeight: '800' }}>{busy ? 'Guardando…' : 'Registrar cobro'}</Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// ── La pestaña ──────────────────────────────────────────────────────────────
export function CobrosServicioTab({ canWrite }: { canWrite: boolean }) {
  const { colors } = useTheme();
  const toast = useToast();
  const { session, fullName } = useAuth();
  const { width: viewportW } = useWindowDimensions();
  const isPhone = viewportW < 760;

  const { data: cuentas, loading, refetch } = useTable<Cuenta>('cuentas', {
    orderBy: 'fecha_emision', ascending: false,
  });
  const { data: abonos, refetch: refetchAbonos } = useTable<CuentaAbono>('cuenta_abonos', {
    orderBy: 'fecha', ascending: false, realtimeFrom: 'cuenta_abonos',
  });
  const { data: ventas } = useTable<VentaCobroMin>('sales', {
    select: 'id, code, doc_number, client_id, client_name, sale_date, items, total, cuenta_id',
    orderBy: 'sale_date', ascending: false,
  });
  const { data: companies } = useTable<Company>('companies', { orderBy: 'name' });
  const { data: contactos } = useTable<Contacto>('contactos', { orderBy: 'name' });
  const { data: perfiles } = useTable<{ id: string; full_name: string }>('profiles', {
    select: 'id, full_name',
  });

  const [incluirOtros, setIncluirOtros] = useState(false);
  const [modo, setModo] = useState<ModoFechaCobros>('pendientes_al_cierre');
  const [desde, setDesde] = useState('');
  const [hasta, setHasta] = useState(hoyISO());
  const [texto, setTexto] = useState('');
  const [estadoKey, setEstadoKey] = useState<(typeof ESTADOS_UI)[number]['key']>('abiertas');
  const [empresaSel, setEmpresaSel] = useState<Set<string>>(new Set());
  const [cobroDe, setCobroDe] = useState<FilaCobroServicio | null>(null);

  const nombrePorId = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of perfiles ?? []) if (p?.id) m.set(p.id, p.full_name || '');
    return m;
  }, [perfiles]);

  const abonosConNombre: AbonoCobroMin[] = useMemo(
    () => (abonos ?? []).map((a) => ({
      id: a.id,
      cuenta_id: a.cuenta_id,
      monto: a.monto,
      fecha: a.fecha,
      created_at: a.created_at,
      metodo: a.metodo,
      referencia: a.referencia,
      nota: a.nota,
      usuarioNombre: a.created_by ? nombrePorId.get(a.created_by) ?? null : null,
    })),
    [abonos, nombrePorId],
  );

  const estadoFiltro = ESTADOS_UI.find((e) => e.key === estadoKey)?.estados ?? null;
  const estadosSet = useMemo(
    () => (estadoFiltro ? new Set<EstadoCobroServicio>(estadoFiltro) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [estadoKey],
  );

  const universo = useMemo(
    () => construirCobrosServicio({
      cuentas: cuentas ?? [],
      abonos: abonosConNombre,
      ventas: ventas ?? [],
      companies: companies ?? [],
      contactos: contactos ?? [],
      incluirOtros,
    }),
    [cuentas, abonosConNombre, ventas, companies, contactos, incluirOtros],
  );

  const baseSinEmpresa = useMemo(
    () => filtrarCobrosServicio(universo, { estados: estadosSet, modo, desde, hasta, texto }),
    [universo, estadosSet, modo, desde, hasta, texto],
  );

  const visibles = useMemo(
    () => filtrarCobrosServicio(universo, { estados: estadosSet, modo, desde, hasta, texto, empresas: empresaSel }),
    [universo, estadosSet, modo, desde, hasta, texto, empresaSel],
  );

  const corte = modo === 'pendientes_al_cierre' ? hasta : null;
  const tot = useMemo(() => totalesCobrosServicio(visibles, corte), [visibles, corte]);
  const totBase = useMemo(() => totalesCobrosServicio(baseSinEmpresa, corte), [baseSinEmpresa, corte]);
  const chipsEmpresas = useMemo(() => resumirCobrosPorEmpresa(baseSinEmpresa, corte), [baseSinEmpresa, corte]);
  const grupos = useMemo(() => agruparCobrosPorEmpresa(visibles, corte), [visibles, corte]);

  const manuales = useMemo(() => {
    if (incluirOtros) return null;
    const otros = construirCobrosServicio({
      cuentas: cuentas ?? [],
      abonos: abonosConNombre,
      ventas: ventas ?? [],
      companies: companies ?? [],
      contactos: contactos ?? [],
      incluirOtros: true,
    }).filter((f) => !f.esServicio);
    return { cuentas: otros.length, saldo: otros.reduce((s, f) => s + f.saldo, 0) };
  }, [incluirOtros, cuentas, abonosConNombre, ventas, companies, contactos]);

  const cuentaDeCobro = useMemo(
    () => (cobroDe ? (cuentas ?? []).find((c) => c.id === cobroDe.cuentaId) ?? null : null),
    [cobroDe, cuentas],
  );

  const autor = fullName || session?.user?.email || 'Tesorería';
  const autorId = session?.user?.id ?? null;

  const alternarEmpresa = (id: string) => {
    setEmpresaSel((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const limpiar = () => {
    setEmpresaSel(new Set());
    setEstadoKey('abiertas');
    setTexto('');
    setDesde('');
    setHasta(hoyISO());
    setModo('pendientes_al_cierre');
  };

  const recargar = () => {
    refetch();
    refetchAbonos();
  };

  useEffect(() => {
    if (cobroDe) {
      const sigue = universo.find((f) => f.cuentaId === cobroDe.cuentaId);
      if (!sigue) setCobroDe(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [universo]);

  const chip = (
    label: string,
    active: boolean,
    onPress: () => void,
    extra?: string,
  ) => (
    <TouchableOpacity
      key={label}
      onPress={onPress}
      activeOpacity={0.75}
      style={{
        borderWidth: 1,
        borderColor: active ? colors.brand : colors.border,
        backgroundColor: active ? colors.brand : colors.surfaceAlt,
        borderRadius: radius.pill,
        paddingHorizontal: spacing.sm + 2,
        paddingVertical: 5,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
      }}
    >
      <Text style={{ color: active ? colors.brandContrast : colors.text, fontSize: 12, fontWeight: '700' }}>{label}</Text>
      {extra ? (
        <Text style={{ color: active ? colors.brandContrast : colors.muted, fontSize: 11 }}>{extra}</Text>
      ) : null}
    </TouchableOpacity>
  );

  const kpi = (label: string, value: string, color?: string) => (
    <View
      style={{
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: colors.border,
        borderRadius: radius.md,
        paddingVertical: spacing.sm,
        paddingHorizontal: spacing.md,
        minWidth: isPhone ? '47%' : 150,
        flexGrow: 1,
        flexBasis: isPhone ? '47%' : 0,
      }}
    >
      <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>{label.toUpperCase()}</Text>
      <Text style={{ color: color ?? colors.text, fontSize: 19, fontWeight: '900' }}>{value}</Text>
    </View>
  );

  return (
    <Screen>
      <View style={{ gap: spacing.sm, paddingBottom: spacing.xl }}>
        <View>
          <Text style={{ color: colors.text, fontWeight: '900', fontSize: 19 }}>💵 Cobros de servicio</Text>
          <Text style={{ color: colors.muted, fontSize: 13 }}>
            Lo que deben las empresas por servicios, con sus cobros. Al cobrar, la cuenta queda
            con su registro (no se borra) y baja a cero cuando se cobra completa.
          </Text>
        </View>

        {/* KPIs */}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
          {kpi('Servicios del período', usd(tot.monto))}
          {kpi('Cobrado', usd(tot.abonado), colors.success)}
          {kpi('Por cobrar', usd(tot.saldo), tot.saldo > 0 ? colors.danger : colors.success)}
          {kpi('Cuentas', String(tot.cuentas))}
          {kpi('Sin empresa', String(tot.sinEmpresa), tot.sinEmpresa > 0 ? colors.warning : colors.text)}
        </View>

        {tot.sinEmpresa > 0 ? (
          <TouchableOpacity
            onPress={() => setEmpresaSel(new Set([ID_SIN_EMPRESA]))}
            activeOpacity={0.8}
            style={{
              backgroundColor: colors.warningSoftBg,
              borderWidth: 1,
              borderColor: colors.warningSoftBorder,
              borderRadius: radius.md,
              padding: spacing.sm,
            }}
          >
            <Text style={{ color: colors.warningSoftText, fontSize: 12.5 }}>
              ⚠️ {tot.sinEmpresa} cuenta(s) de servicio sin empresa por {usd(tot.sinEmpresaSaldo)}.{' '}
              <Text style={{ fontWeight: '800' }}>Toca aquí para verlas.</Text> Se corrigen en
              Compras → 💰 Por cobrar → Editar → Empresa.
            </Text>
          </TouchableOpacity>
        ) : null}

        {/* Filtros */}
        <Card style={{ gap: spacing.sm }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'center' }}>
            {chip('📅 Emitidas en el rango', modo === 'emitidas', () => setModo('emitidas'))}
            {chip('🗓️ Pendientes al cierre', modo === 'pendientes_al_cierre', () => setModo('pendientes_al_cierre'))}
          </View>
          <Text style={{ color: colors.muted, fontSize: 11.5 }}>
            {modo === 'emitidas'
              ? 'Cuenta las cuentas EMITIDAS entre las dos fechas.'
              : 'Cuenta lo que se debía AL CIERRE de la segunda fecha (los cobros posteriores no borran esa deuda).'}
          </Text>

          <View style={{ flexDirection: isPhone ? 'column' : 'row', gap: spacing.sm }}>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>DESDE (OPCIONAL)</Text>
              <View style={{ marginTop: 3 }}>
                <DateField value={desde} onChange={setDesde} placeholder="Sin límite" />
              </View>
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>HASTA</Text>
              <View style={{ marginTop: 3 }}>
                <DateField value={hasta} onChange={setHasta} />
              </View>
            </View>
            <View style={{ flex: 1.4 }}>
              <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>BUSCAR</Text>
              <TextInput
                value={texto}
                onChangeText={setTexto}
                placeholder="Venta, cliente, máquina, factura…"
                placeholderTextColor={colors.muted}
                style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.sm, paddingHorizontal: spacing.sm, paddingVertical: 8, color: colors.text, marginTop: 3 }}
              />
            </View>
          </View>

          <View>
            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700', marginBottom: 4 }}>ESTADO</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {ESTADOS_UI.map((e) => chip(`${e.icon} ${e.label}`, estadoKey === e.key, () => setEstadoKey(e.key)))}
            </View>
          </View>

          <View>
            <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700', marginBottom: 4 }}>EMPRESA</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {chip('Todas', empresaSel.size === 0, () => setEmpresaSel(new Set()), `${chipsEmpresas.length}`)}
              {chipsEmpresas.map((e) =>
                chip(
                  e.empresaId === ID_SIN_EMPRESA ? `⚠️ ${e.empresaNombre}` : e.empresaNombre,
                  empresaSel.has(e.empresaId),
                  () => alternarEmpresa(e.empresaId),
                  usd(e.saldo),
                ),
              )}
            </View>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'center', justifyContent: 'space-between' }}>
            <TouchableOpacity
              onPress={() => setIncluirOtros((v) => !v)}
              activeOpacity={0.8}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                borderWidth: 1,
                borderColor: incluirOtros ? colors.accent : colors.border,
                backgroundColor: incluirOtros ? colors.accentSoftBg : colors.surfaceAlt,
                borderRadius: radius.pill,
                paddingHorizontal: spacing.md,
                paddingVertical: 6,
              }}
            >
              <Text style={{ fontSize: 13 }}>{incluirOtros ? '☑' : '☐'}</Text>
              <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700' }}>
                Incluir otros (mangueras, comida, cuentas manuales)
              </Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={limpiar}>
              <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700' }}>↺ Limpiar filtros</Text>
            </TouchableOpacity>
          </View>

          {manuales && manuales.cuentas > 0 ? (
            <Text style={{ color: colors.muted, fontSize: 11.5 }}>
              Hay {manuales.cuentas} cuenta(s) que NO son de servicio por {usd(manuales.saldo)} (quedan
              fuera de estos totales). Márcalas arriba si las quieres ver.
            </Text>
          ) : null}
        </Card>

        <Text style={{ color: colors.muted, fontSize: 12 }}>
          {tot.cuentas} cuenta(s) · {grupos.length} empresa(s) · Por cobrar {usd(tot.saldo)}
        </Text>

        {loading ? (
          <Text style={{ color: colors.muted, paddingVertical: spacing.lg, textAlign: 'center' }}>Cargando…</Text>
        ) : visibles.length === 0 ? (
          <EmptyState
            title="No hay cuentas por cobrar de servicio con estos filtros"
            subtitle="Prueba con «Todas», cambia las fechas o marca «Incluir otros»."
          />
        ) : (
          grupos.map((g) => (
            <View key={g.empresa.empresaId} style={{ marginBottom: spacing.md }}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  backgroundColor: colors.surfaceAlt,
                  borderRadius: radius.md,
                  paddingHorizontal: spacing.md,
                  paddingVertical: spacing.sm,
                  marginBottom: spacing.sm,
                  gap: spacing.sm,
                  flexWrap: 'wrap',
                }}
              >
                <Text style={{ color: colors.text, fontWeight: '900', fontSize: 14.5, flex: 1, minWidth: 160 }} numberOfLines={1}>
                  🏢 {g.empresa.empresaNombre}
                </Text>
                <Text style={{ color: colors.muted, fontSize: 12 }}>
                  {g.empresa.cuentas} cuenta(s) · Cobrado {usd(g.empresa.abonado)} ·{' '}
                  <Text style={{ color: g.empresa.saldo > 0.005 ? colors.danger : colors.success, fontWeight: '900' }}>
                    Por cobrar {usd(g.empresa.saldo)}
                  </Text>
                </Text>
              </View>
              {g.filas.map((f) => (
                <FilaCobro key={f.cuentaId} fila={f} corte={corte} canWrite={canWrite} onCobrar={setCobroDe} />
              ))}
            </View>
          ))
        )}

        {tot.sinEmpresa === 0 && totBase.sinEmpresa > 0 ? (
          <Text style={{ color: colors.muted, fontSize: 12 }}>
            Hay {totBase.sinEmpresa} cuenta(s) sin empresa fuera de la empresa que estás filtrando.
          </Text>
        ) : null}

        {!canWrite ? (
          <Text style={{ color: colors.muted, fontSize: 12 }}>
            Tienes permiso de lectura: puedes ver los cobros, pero no registrarlos.
          </Text>
        ) : null}

        <Text style={{ color: colors.muted, fontSize: 11 }}>
          Solo USD. Los cobros se registran en el mismo historial de 💰 Por cobrar y entran a Caja
          cuando se abre la caja del día.
        </Text>
      </View>

      {cobroDe ? (
        <CobroModal
          key={cobroDe.cuentaId}
          fila={cobroDe}
          notaActual={cuentaDeCobro?.nota ?? null}
          autor={autor}
          autorId={autorId}
          onClose={() => setCobroDe(null)}
          onSaved={recargar}
        />
      ) : null}
    </Screen>
  );
}

export default CobrosServicioTab;
