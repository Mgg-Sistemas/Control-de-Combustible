import React, { useMemo, useState } from 'react';
import { Modal, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { radius, spacing } from '../theme';
import {
  CONCEPTOS_ISLR,
  CONCEPTO_ISLR_SERVICIO_DEFAULT,
  ISLR_PCT_SERVICIO_DEFAULT,
  buscarConceptoIslr,
  calcularRetencionIslr,
  esEmpresaGoldenTouch,
  type DesgloseIslr,
} from '../lib/islrRetencion';

const fmt = (n: number) =>
  (Math.round((Number(n) + Number.EPSILON) * 100) / 100).toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

export interface IslrRetencionFieldProps {
  activo: boolean;
  codigo: string;
  pct: string;
  onChange: (next: { activo: boolean; codigo: string; pct: string }) => void;
  /** Nombre de la empresa pagadora (para detectar Golden Touch). */
  empresaNombre?: string | null;
  /** Muestra alerta preventiva cuando es Golden Touch en módulo Servicios y no está marcado. */
  alertaServicios?: boolean;
  /** Montos opcionales para vista previa contable en vivo. */
  totalFacturaUsd?: number | null;
  baseImponibleUsd?: number | null;
  alicuotaIva?: number | null;
  tasaBs?: number | null;
  totalFacturaBs?: number | null;
}

/**
 * Control reutilizable de Retención ISLR (2% por defecto en Servicios / Golden Touch)
 * con selector de concepto (001–013), porcentaje editable y vista previa contable.
 */
export function IslrRetencionField({
  activo,
  codigo,
  pct,
  onChange,
  empresaNombre,
  alertaServicios,
  totalFacturaUsd,
  baseImponibleUsd,
  alicuotaIva,
  tasaBs,
  totalFacturaBs,
}: IslrRetencionFieldProps) {
  const { colors } = useTheme();
  const [modalConcepto, setModalConcepto] = useState(false);

  const esGolden = esEmpresaGoldenTouch(empresaNombre);
  const pctNum = Number(String(pct).replace(',', '.')) || 0;
  const conceptoActual = buscarConceptoIslr(codigo) ?? buscarConceptoIslr(CONCEPTO_ISLR_SERVICIO_DEFAULT)!;

  const desglose = useMemo(() => {
    const tot = Number(totalFacturaUsd) || 0;
    if (!activo || tot <= 0 || pctNum <= 0) return null;
    return calcularRetencionIslr({
      totalFacturaUsd: tot,
      baseImponibleUsd: baseImponibleUsd ?? null,
      alicuotaIva: alicuotaIva ?? null,
      pct: pctNum,
      codigo: conceptoActual.codigo,
      activo: true,
      tasaBs: tasaBs ?? null,
      totalFacturaBs: totalFacturaBs ?? null,
    });
  }, [activo, totalFacturaUsd, baseImponibleUsd, alicuotaIva, pctNum, conceptoActual.codigo, tasaBs, totalFacturaBs]);

  const activarServicio = () => {
    const defPct = pctNum > 0 ? String(pctNum) : String(ISLR_PCT_SERVICIO_DEFAULT);
    onChange({
      activo: true,
      codigo: codigo || CONCEPTO_ISLR_SERVICIO_DEFAULT,
      pct: defPct,
    });
  };

  const desactivar = () => {
    onChange({
      activo: false,
      codigo: codigo || CONCEPTO_ISLR_SERVICIO_DEFAULT,
      pct: pct || String(ISLR_PCT_SERVICIO_DEFAULT),
    });
  };

  return (
    <View
      style={{
        marginTop: spacing.sm,
        borderWidth: 1,
        borderColor: activo ? '#F59E0B' : colors.border,
        backgroundColor: activo ? '#F59E0B14' : colors.surfaceAlt,
        borderRadius: radius.md,
        padding: spacing.sm,
        gap: spacing.xs,
      }}
    >
      <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '800' }}>
        RETENCIÓN ISLR (SOBRE BASE IMPONIBLE)
      </Text>

      {/* Selector explícito ☐ Sin retención / ☑️ Es servicio (Retener ISLR 2%) */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
        <TouchableOpacity
          onPress={desactivar}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            paddingHorizontal: spacing.sm,
            paddingVertical: 7,
            borderRadius: radius.md,
            borderWidth: 1,
            borderColor: !activo ? colors.brand : colors.border,
            backgroundColor: !activo ? colors.brand : colors.surface,
          }}
        >
          <Text style={{ color: !activo ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 12 }}>
            {!activo ? '☑️ Sin retención' : '☐ Sin retención'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={activarServicio}
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 6,
            paddingHorizontal: spacing.sm,
            paddingVertical: 7,
            borderRadius: radius.md,
            borderWidth: 1,
            borderColor: activo ? '#D97706' : colors.border,
            backgroundColor: activo ? '#D97706' : colors.surface,
          }}
        >
          <Text style={{ color: activo ? '#FFFFFF' : colors.text, fontWeight: '800', fontSize: 12 }}>
            {activo ? `☑️ Retener ISLR (${pctNum || 2}%)` : '☐ Retener ISLR (1%, 2%, etc.)'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Alerta preventiva en Servicios cuando la empresa pagadora es Golden Touch */}
      {alertaServicios && esGolden && !activo ? (
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
            padding: 8,
            borderRadius: radius.sm,
            backgroundColor: '#F59E0B22',
            borderWidth: 1,
            borderColor: '#F59E0B',
          }}
        >
          <Text style={{ color: colors.text, fontSize: 11, fontWeight: '700', flex: 1, minWidth: 180 }}>
            ⚠️ Golden Touch es agente de retención. Si este servicio lleva factura fiscal, activa la retención ISLR (2%).
          </Text>
          <TouchableOpacity
            onPress={activarServicio}
            style={{
              backgroundColor: '#D97706',
              paddingHorizontal: 10,
              paddingVertical: 6,
              borderRadius: radius.sm,
            }}
          >
            <Text style={{ color: '#fff', fontSize: 11, fontWeight: '800' }}>Activar ISLR 2%</Text>
          </TouchableOpacity>
        </View>
      ) : null}

      {/* Selector de concepto (001–013) + cajita editable de porcentaje */}
      {activo ? (
        <View style={{ gap: spacing.xs, marginTop: 2 }}>
          <View style={{ flexDirection: 'row', gap: spacing.xs, alignItems: 'center' }}>
            <TouchableOpacity
              onPress={() => setModalConcepto(true)}
              style={{
                flex: 1,
                backgroundColor: colors.surface,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: radius.sm,
                paddingHorizontal: spacing.sm,
                paddingVertical: 8,
              }}
            >
              <Text style={{ color: colors.muted, fontSize: 10, fontWeight: '700' }}>
                CONCEPTO ISLR (TOCA PARA CAMBIAR)
              </Text>
              <Text style={{ color: colors.text, fontSize: 12, fontWeight: '700', marginTop: 2 }} numberOfLines={2}>
                {conceptoActual.codigo} · {conceptoActual.nombre} — {conceptoActual.pct}%
              </Text>
            </TouchableOpacity>

            <View style={{ width: 84 }}>
              <Text style={{ color: colors.muted, fontSize: 10, fontWeight: '700', marginBottom: 2 }}>
                % ISLR
              </Text>
              <TextInput
                value={pct}
                onChangeText={(v) =>
                  onChange({
                    activo: true,
                    codigo: conceptoActual.codigo,
                    pct: v.replace(/[^0-9.,]/g, ''),
                  })
                }
                keyboardType="decimal-pad"
                placeholder="2"
                placeholderTextColor={colors.muted}
                style={{
                  backgroundColor: colors.surface,
                  borderWidth: 1,
                  borderColor: '#D97706',
                  borderRadius: radius.sm,
                  paddingHorizontal: 8,
                  paddingVertical: 8,
                  color: colors.text,
                  fontWeight: '800',
                  fontSize: 14,
                  textAlign: 'center',
                }}
              />
            </View>
          </View>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
            <Text style={{ color: colors.muted, fontSize: 10.5, fontWeight: '700' }}>Tasas rápidas:</Text>
            {[
              { val: '1', label: '1% (Firma personal)' },
              { val: '2', label: '2% (Estándar)' },
              { val: '3', label: '3%' },
              { val: '5', label: '5%' },
            ].map((t) => {
              const sel = pctNum === Number(t.val);
              return (
                <TouchableOpacity
                  key={t.val}
                  onPress={() =>
                    onChange({
                      activo: true,
                      codigo: conceptoActual.codigo,
                      pct: t.val,
                    })
                  }
                  style={{
                    paddingHorizontal: 9,
                    paddingVertical: 4,
                    borderRadius: radius.pill,
                    borderWidth: 1,
                    borderColor: sel ? '#D97706' : colors.border,
                    backgroundColor: sel ? '#D97706' : colors.surface,
                  }}
                >
                  <Text style={{ color: sel ? '#FFFFFF' : colors.text, fontSize: 11, fontWeight: '800' }}>
                    {t.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {desglose ? (
            <IslrDesgloseCard
              desglose={desglose}
              empresaNombre={empresaNombre}
              compact
            />
          ) : (
            <Text style={{ color: colors.muted, fontSize: 11 }}>
              Se retendrá {pctNum || 2}% únicamente sobre la Base Imponible (sin afectar el IVA).
            </Text>
          )}
        </View>
      ) : null}

      {/* Modal selector de los 13 conceptos ISLR */}
      <Modal
        visible={modalConcepto}
        transparent
        animationType="fade"
        onRequestClose={() => setModalConcepto(false)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: 'rgba(0,0,0,0.65)',
            justifyContent: 'center',
            padding: spacing.md,
          }}
        >
          <View
            style={{
              backgroundColor: colors.surface,
              borderRadius: radius.lg,
              borderWidth: 1,
              borderColor: colors.border,
              maxHeight: '82%',
              overflow: 'hidden',
            }}
          >
            <View
              style={{
                backgroundColor: '#1D4ED8',
                paddingHorizontal: spacing.md,
                paddingVertical: spacing.sm,
                flexDirection: 'row',
                justifyContent: 'space-between',
                alignItems: 'center',
              }}
            >
              <Text style={{ color: '#fff', fontWeight: '800', fontSize: 14 }}>
                — Seleccionar concepto ISLR —
              </Text>
              <TouchableOpacity onPress={() => setModalConcepto(false)}>
                <Text style={{ color: '#fff', fontWeight: '900', fontSize: 16 }}>✕</Text>
              </TouchableOpacity>
            </View>
            <ScrollView style={{ padding: spacing.xs }}>
              {CONCEPTOS_ISLR.map((c) => {
                const selected = c.codigo === conceptoActual.codigo;
                return (
                  <TouchableOpacity
                    key={c.codigo}
                    onPress={() => {
                      onChange({
                        activo: true,
                        codigo: c.codigo,
                        pct: String(c.pct),
                      });
                      setModalConcepto(false);
                    }}
                    style={{
                      paddingHorizontal: spacing.sm,
                      paddingVertical: 10,
                      borderRadius: radius.sm,
                      backgroundColor: selected ? '#1D4ED822' : 'transparent',
                      borderBottomWidth: 1,
                      borderBottomColor: colors.border,
                    }}
                  >
                    <Text
                      style={{
                        color: colors.text,
                        fontSize: 13,
                        fontWeight: selected ? '800' : '600',
                      }}
                    >
                      {c.codigo} · {c.nombre} — {c.pct}%
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

/**
 * Tarjeta compacta de desglose contable ISLR para mostrar en tarjetas de Por Pagar,
 * Compras de Contado / Urgentes y Plan de Pago.
 */
export function IslrDesgloseCard({
  desglose,
  empresaNombre,
  compact,
}: {
  desglose: DesgloseIslr;
  empresaNombre?: string | null;
  compact?: boolean;
}) {
  const { colors } = useTheme();
  if (!desglose.activo) return null;
  const quien = esEmpresaGoldenTouch(empresaNombre)
    ? 'Golden Touch'
    : (empresaNombre?.trim() || 'Golden Touch');

  return (
    <View
      style={{
        marginTop: compact ? 2 : 6,
        padding: compact ? 8 : 10,
        borderRadius: radius.sm,
        backgroundColor: '#F59E0B14',
        borderWidth: 1,
        borderColor: '#F59E0B88',
        gap: 3,
      }}
    >
      <Text style={{ color: '#D97706', fontSize: 10, fontWeight: '900' }}>
        🧾 RETENCIÓN ISLR ({desglose.pct}% · CONCEPTO {desglose.codigo})
      </Text>
      <Text style={{ color: colors.muted, fontSize: 11 }}>
        Total Factura: <Text style={{ color: colors.text, fontWeight: '700' }}>${fmt(desglose.totalFacturaUsd)}</Text>
        {desglose.ivaUsd > 0 ? ` (Base $${fmt(desglose.baseImponibleUsd)} + IVA $${fmt(desglose.ivaUsd)})` : ` (Base $${fmt(desglose.baseImponibleUsd)})`}
      </Text>
      <Text style={{ color: '#DC2626', fontSize: 11, fontWeight: '700' }}>
        Menos Retención ISLR ({desglose.pct}%): -${fmt(desglose.retencionUsd)} (retenido por {quien})
      </Text>
      <Text style={{ color: colors.success, fontSize: 12, fontWeight: '900' }}>
        NETO A TRANSFERIR AL PROVEEDOR: ${fmt(desglose.netoTransferirUsd)}
        {desglose.netoTransferirBs != null && desglose.netoTransferirBs > 0
          ? ` (Bs. ${fmt(desglose.netoTransferirBs)})`
          : ''}
      </Text>
    </View>
  );
}
