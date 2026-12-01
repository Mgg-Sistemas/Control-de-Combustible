// Selector reutilizable de los 5 estados de una Venta (Contado, Crédito, Por cobrar,
// Abonada y Cobrada) + modal rápido para cambiar el estado desde cualquier tarjeta
// de 💰 Ventas o 🧰 Ventas de servicio.
//
// ⚠️ Componente de NIVEL DE MÓDULO (nunca anidado dentro de otro componente) para
//    que los TextInput de monto abonado y referencia jamás pierdan el foco al teclear.
import React, { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, Modal, ScrollView } from 'react-native';
import { Card } from './ui';
import {
  ESTADOS_VENTA_SELECCIONABLES,
  METODOS_PAGO,
  EstadoSeleccionableVenta,
  MetodoPago,
  VentaRow,
  bsDeUsd,
  estadoSeleccionableDeVenta,
  etiquetaCobranzaVenta,
  money,
  validarEstadoSeleccionableVenta,
} from '../lib/ventas';
import { fmtUsd, fmtBs } from '../lib/bcv';
import { leerNumero } from '../lib/numeros';
import { spacing, radius } from '../theme';
import { useTheme } from '../theme/ThemeContext';

export interface SelectorEstadoVentaInlineProps {
  estado: EstadoSeleccionableVenta;
  onChangeEstado: (nuevo: EstadoSeleccionableVenta) => void;
  metodo: MetodoPago;
  onChangeMetodo: (m: MetodoPago) => void;
  abonoTexto: string;
  onChangeAbonoTexto: (t: string) => void;
  referencia: string;
  onChangeReferencia: (t: string) => void;
  totalUsd: number;
  tasaBs: number;
  clienteNombre?: string | null;
}

export function SelectorEstadoVentaInline({
  estado,
  onChangeEstado,
  metodo,
  onChangeMetodo,
  abonoTexto,
  onChangeAbonoTexto,
  referencia,
  onChangeReferencia,
  totalUsd,
  tasaBs,
  clienteNombre,
}: SelectorEstadoVentaInlineProps) {
  const { colors } = useTheme();
  const input = {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: spacing.sm,
    color: colors.text,
  } as const;

  const infoActual = ESTADOS_VENTA_SELECCIONABLES.find((e) => e.key === estado) ?? ESTADOS_VENTA_SELECCIONABLES[0];
  const abonoNum = money(leerNumero(abonoTexto));
  const restaUsd = Math.max(0, money(totalUsd - abonoNum));
  const pideMetodo = estado === 'contado' || estado === 'abonada' || estado === 'cobrada';
  const montoMetodoUsd = estado === 'abonada' ? abonoNum : money(totalUsd);
  const montoMetodoBs = bsDeUsd(montoMetodoUsd, tasaBs);

  return (
    <Card>
      <Text style={{ color: colors.muted, fontSize: 12, fontWeight: '700', marginBottom: 6 }}>
        Estado de la venta
      </Text>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
        {ESTADOS_VENTA_SELECCIONABLES.map((opt) => {
          const on = estado === opt.key;
          return (
            <TouchableOpacity
              key={opt.key}
              onPress={() => onChangeEstado(opt.key)}
              style={{
                flexGrow: 1,
                minWidth: 102,
                borderRadius: radius.md,
                borderWidth: 1.5,
                borderColor: on ? colors.brand : colors.border,
                backgroundColor: on ? colors.brand : colors.surfaceAlt,
                paddingVertical: spacing.sm,
                paddingHorizontal: spacing.sm,
                alignItems: 'center',
              }}
            >
              <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12.5 }}>
                {opt.icon} {opt.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <Text style={{ color: estado === 'credito' || estado === 'por_cobrar' ? colors.warning : colors.muted, fontSize: 11.5, marginTop: spacing.xs, fontWeight: '600' }}>
        {infoActual.ayuda}
        {estado === 'por_cobrar' && clienteNombre ? ` (${clienteNombre} · ${fmtUsd(totalUsd)})` : ''}
      </Text>

      {estado === 'abonada' ? (
        <View style={{ marginTop: spacing.sm, gap: spacing.xs }}>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, alignItems: 'flex-end' }}>
            <View style={{ flex: 1, minWidth: 150 }}>
              <Text style={{ color: colors.muted, fontSize: 11.5, fontWeight: '700', marginBottom: 4 }}>
                Monto abonado ($) *
              </Text>
              <TextInput
                value={abonoTexto}
                onChangeText={onChangeAbonoTexto}
                keyboardType="decimal-pad"
                inputMode="decimal"
                placeholder="Ej. 50 o 50,25"
                placeholderTextColor={colors.muted}
                style={input}
              />
            </View>
            <View style={{ flex: 1, minWidth: 150, paddingVertical: spacing.xs }}>
              <Text style={{ color: colors.muted, fontSize: 11 }}>Saldo pendiente en Por cobrar:</Text>
              <Text style={{ color: colors.warning, fontWeight: '900', fontSize: 15 }}>
                {fmtUsd(restaUsd)}
              </Text>
            </View>
          </View>
        </View>
      ) : null}

      {pideMetodo ? (
        <>
          <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.sm, marginBottom: 4 }}>
            {estado === 'abonada'
              ? 'Método con el que abonó'
              : estado === 'cobrada'
                ? 'Método con el que pagó'
                : 'Método de pago'}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
            {METODOS_PAGO.map((m) => {
              const on = metodo === m.key;
              return (
                <TouchableOpacity
                  key={m.key}
                  onPress={() => onChangeMetodo(m.key)}
                  style={{
                    borderRadius: radius.pill,
                    borderWidth: 1,
                    borderColor: on ? colors.brand : colors.border,
                    backgroundColor: on ? colors.brand : colors.surfaceAlt,
                    paddingHorizontal: spacing.md,
                    paddingVertical: spacing.xs,
                  }}
                >
                  <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>
                    {m.icon} {m.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {(metodo === 'bs' || metodo === 'pago_movil' || metodo === 'transferencia') && tasaBs > 0 && montoMetodoUsd > 0 ? (
            <Text style={{ color: colors.muted, fontSize: 12, marginTop: spacing.xs }}>
              Equivalente a cobrar en bolívares:{' '}
              <Text style={{ fontWeight: '900', color: colors.text }}>{fmtBs(montoMetodoBs)}</Text>
            </Text>
          ) : null}

          {estado === 'abonada' || estado === 'cobrada' ? (
            <View style={{ marginTop: spacing.xs }}>
              <Text style={{ color: colors.muted, fontSize: 11.5, marginBottom: 4 }}>
                Referencia de pago (opcional)
              </Text>
              <TextInput
                value={referencia}
                onChangeText={onChangeReferencia}
                placeholder="Ej. N° transferencia, Pago móvil o recibo…"
                placeholderTextColor={colors.muted}
                style={input}
              />
            </View>
          ) : null}
        </>
      ) : null}
    </Card>
  );
}

export interface VentaEstadoModalProps {
  venta: (VentaRow & { id: string }) | null;
  tasaBs: number;
  busy?: boolean;
  onClose: () => void;
  onConfirmar: (datos: {
    saleId: string;
    estado: EstadoSeleccionableVenta;
    montoAbono: number | null;
    metodo: MetodoPago;
    referencia: string;
  }) => void | Promise<void>;
}

export function VentaEstadoModal({
  venta,
  tasaBs,
  busy = false,
  onClose,
  onConfirmar,
}: VentaEstadoModalProps) {
  const { colors } = useTheme();
  const [estado, setEstado] = useState<EstadoSeleccionableVenta>('contado');
  const [metodo, setMetodo] = useState<MetodoPago>('efectivo_usd');
  const [abonoTexto, setAbonoTexto] = useState('');
  const [referencia, setReferencia] = useState('');
  const [errLocal, setErrLocal] = useState<string | null>(null);

  useEffect(() => {
    if (!venta) return;
    const estInicial = estadoSeleccionableDeVenta(venta);
    setEstado(estInicial);
    setMetodo(venta.payment_method ?? 'efectivo_usd');
    const abonadoPrev = Number(venta.cxc_abonado || 0);
    setAbonoTexto(abonadoPrev > 0 ? String(abonadoPrev) : '');
    setReferencia('');
    setErrLocal(null);
  }, [venta]);

  if (!venta) return null;

  const totalUsd = money(venta.total || 0);
  const tasa = Number(venta.rate_bs) > 0 ? Number(venta.rate_bs) : tasaBs;

  const guardar = () => {
    const abonoNum = estado === 'abonada' ? money(leerNumero(abonoTexto)) : estado === 'por_cobrar' ? 0 : null;
    const msg = validarEstadoSeleccionableVenta({
      estado,
      tieneCliente: Boolean(venta.client_id || venta.client_name),
      totalUsd,
      montoAbono: abonoNum,
    });
    if (msg) {
      setErrLocal(msg);
      return;
    }
    setErrLocal(null);
    onConfirmar({
      saleId: venta.id,
      estado,
      montoAbono: abonoNum,
      metodo,
      referencia: referencia.trim(),
    });
  };

  return (
    <Modal visible={Boolean(venta)} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'center', padding: spacing.md }}>
        <View
          style={{
            backgroundColor: colors.background,
            borderRadius: radius.lg,
            borderWidth: 1,
            borderColor: colors.border,
            maxHeight: '90%',
            padding: spacing.md,
          }}
        >
          <ScrollView keyboardShouldPersistTaps="handled">
            <Text style={{ color: colors.text, fontWeight: '900', fontSize: 16 }}>
              🔄 Cambiar estado · {venta.doc_number || venta.code}
            </Text>
            <Text style={{ color: colors.muted, fontSize: 12.5, marginTop: 2, marginBottom: spacing.sm }}>
              {venta.client_name} · Total {fmtUsd(totalUsd)} · Actual: {etiquetaCobranzaVenta(venta)}
            </Text>

            <SelectorEstadoVentaInline
              estado={estado}
              onChangeEstado={(nuevo) => {
                setErrLocal(null);
                setEstado(nuevo);
              }}
              metodo={metodo}
              onChangeMetodo={setMetodo}
              abonoTexto={abonoTexto}
              onChangeAbonoTexto={(t) => {
                setErrLocal(null);
                setAbonoTexto(t);
              }}
              referencia={referencia}
              onChangeReferencia={setReferencia}
              totalUsd={totalUsd}
              tasaBs={tasa}
              clienteNombre={venta.client_name}
            />

            {errLocal ? (
              <Text style={{ color: colors.danger, fontWeight: '800', fontSize: 12.5, marginTop: spacing.xs }}>
                ⚠️ {errLocal}
              </Text>
            ) : null}

            <View style={{ flexDirection: 'row', gap: spacing.sm, marginTop: spacing.md }}>
              <TouchableOpacity
                onPress={onClose}
                disabled={busy}
                style={{
                  flex: 1,
                  backgroundColor: colors.surfaceAlt,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                  paddingVertical: spacing.sm,
                  alignItems: 'center',
                }}
              >
                <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={guardar}
                disabled={busy}
                style={{
                  flex: 1.5,
                  backgroundColor: colors.accent,
                  borderRadius: radius.md,
                  paddingVertical: spacing.sm,
                  alignItems: 'center',
                  opacity: busy ? 0.6 : 1,
                }}
              >
                <Text style={{ color: colors.accentContrast, fontWeight: '900' }}>
                  {busy ? 'Sincronizando…' : '💾 Aplicar estado'}
                </Text>
              </TouchableOpacity>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
