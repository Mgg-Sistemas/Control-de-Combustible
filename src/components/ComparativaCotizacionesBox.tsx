// ── Cuadro Comparativo de Cotizaciones (Requerimiento y Por Pagar) ───────────
// Muestra en el detalle de la compra la cotización elegida frente a las ofertas
// competidoras, el indicador no bloqueante "⚠️ 1 sola cotización" vs "⚖️ N cotizaciones",
// acceso directo a los PDFs/fotos de cada oferta y botón de 1 toque para elegir ganadora.
// Diseñado con flexWrap para usabilidad cómoda tanto en PC (mouse) como en teléfono.

import React, { useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, Platform, Linking } from 'react-native';
import {
  CotizacionAlternativa,
  ResumenComparativaCotizaciones,
  calcularTotalConIvaCotizacion,
  formatearMoneda,
  resumirComparativaCotizaciones,
} from '../lib/cotizaciones';
import { useTheme } from '../theme/ThemeContext';
import { radius, spacing } from '../theme';
import { useConfirm } from './ConfirmProvider';

function fmtUsd(n: number): string {
  return (Number(n) || 0).toLocaleString('es-VE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export interface PillEstadoCotizacionesProps {
  cotizaciones: CotizacionAlternativa[];
  rateBcv?: number;
  onPress?: () => void;
  compact?: boolean;
}

export function PillEstadoCotizaciones({
  cotizaciones,
  rateBcv = 0,
  onPress,
  compact = false,
}: PillEstadoCotizacionesProps) {
  const { scheme } = useTheme();
  const isDark = scheme === 'dark';
  const resumen = useMemo(
    () => resumirComparativaCotizaciones(cotizaciones, rateBcv),
    [cotizaciones, rateBcv]
  );

  const ok = resumen.cumpleMinimoDos;
  const bg = ok
    ? isDark
      ? '#143026'
      : '#DCFCE7'
    : isDark
    ? '#3B260B'
    : '#FEF3C7';
  const border = ok ? '#16A34A' : '#D97706';
  const fg = ok
    ? isDark
      ? '#86EFAC'
      : '#166534'
    : isDark
    ? '#FCD34D'
    : '#92400E';

  const content = (
    <View
      style={{
        backgroundColor: bg,
        borderWidth: 1,
        borderColor: border,
        borderRadius: radius.pill,
        paddingHorizontal: compact ? 7 : 9,
        paddingVertical: compact ? 2 : 3,
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'flex-start',
      }}
    >
      <Text
        style={{
          fontSize: compact ? 9.5 : 10.5,
          fontWeight: '900',
          color: fg,
        }}
      >
        {resumen.etiquetaBadge}
      </Text>
    </View>
  );

  if (!onPress) return content;
  return (
    <TouchableOpacity
      onPress={(e: any) => {
        e?.stopPropagation?.();
        onPress();
      }}
      activeOpacity={0.75}
    >
      {content}
    </TouchableOpacity>
  );
}

export interface ComparativaCotizacionesBoxProps {
  cotizaciones: CotizacionAlternativa[];
  rateBcv?: number;
  /** Alícuota de IVA del requerimiento/compra/cuenta (ej. 16). Si es > 0, aclara «Sin IVA» en la base y muestra el total con IVA. */
  ivaAlicuota?: number | null;
  canManage?: boolean;
  canSelectWinner?: boolean;
  onOpenModal?: () => void;
  onSelectWinner?: (ganadora: CotizacionAlternativa, todasActualizadas: CotizacionAlternativa[]) => Promise<void>;
  onOpenFile?: (url: string, label?: string) => void;
}

export function ComparativaCotizacionesBox({
  cotizaciones,
  rateBcv = 0,
  ivaAlicuota = 0,
  canManage = false,
  canSelectWinner = false,
  onOpenModal,
  onSelectWinner,
  onOpenFile,
}: ComparativaCotizacionesBoxProps) {
  const { colors, scheme } = useTheme();
  const isDark = scheme === 'dark';
  const confirm = useConfirm();
  const [selectingId, setSelectingId] = useState<string | null>(null);

  const resumen: ResumenComparativaCotizaciones = useMemo(
    () => resumirComparativaCotizaciones(cotizaciones, rateBcv),
    [cotizaciones, rateBcv]
  );

  const abrirAdjunto = (url: string, label?: string) => {
    if (!url) return;
    if (onOpenFile) {
      onOpenFile(url, label);
      return;
    }
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      window.open(url, '_blank');
    } else {
      Linking.openURL(url);
    }
  };

  const handleElegir = async (item: CotizacionAlternativa, usdEquiv: number) => {
    if (!onSelectWinner || selectingId) return;
    const ok = await confirm({
      title: 'Elegir cotización para esta compra',
      message: `¿Deseas elegir la cotización de "${item.supplier_name}" por ${formatearMoneda(item.price, item.currency)} (≈ $${fmtUsd(usdEquiv)} USD) como la oferta ganadora?\n\nEl proveedor y el monto se sincronizarán entre Requerimiento y Por Pagar, manteniendo visibles las demás cotizaciones.`,
      confirmText: 'Sí, elegir esta',
      cancelText: 'Cancelar',
    });
    if (!ok) return;

    const actualizadas = cotizaciones.map((c) => ({
      ...c,
      is_selected: c.id === item.id,
    }));
    const ganadoraMarcada: CotizacionAlternativa = {
      ...item,
      is_selected: true,
    };

    setSelectingId(item.id);
    try {
      await onSelectWinner(ganadoraMarcada, actualizadas);
    } finally {
      setSelectingId(null);
    }
  };

  const cumpleDos = resumen.cumpleMinimoDos;

  return (
    <View
      style={{
        backgroundColor: colors.surface,
        borderWidth: 1,
        borderColor: cumpleDos ? '#16A34A66' : '#D9770666',
        borderRadius: radius.md,
        padding: spacing.sm + 2,
        marginVertical: 6,
        gap: 8,
      }}
    >
      {/* Encabezado del cuadro comparativo */}
      <View
        style={{
          flexDirection: 'row',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 6,
        }}
      >
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6, flex: 1, minWidth: 200 }}>
          <Text style={{ fontSize: 12, fontWeight: '900', color: colors.text }}>
            ⚖️ COTIZACIONES EVALUADAS
          </Text>
          <PillEstadoCotizaciones cotizaciones={cotizaciones} rateBcv={rateBcv} compact />
          {cumpleDos && resumen.ahorroVsMasCaraUsd > 0.005 ? (
            <View
              style={{
                backgroundColor: isDark ? '#082F49' : '#E0F2FE',
                borderWidth: 1,
                borderColor: '#0284C7',
                borderRadius: radius.pill,
                paddingHorizontal: 7,
                paddingVertical: 2,
              }}
            >
              <Text style={{ fontSize: 9.5, fontWeight: '800', color: isDark ? '#7DD3FC' : '#0369A1' }}>
                💰 Ahorro vs. más alta: ${fmtUsd(resumen.ahorroVsMasCaraUsd)}
              </Text>
            </View>
          ) : null}
        </View>

        {onOpenModal ? (
          <TouchableOpacity
            onPress={onOpenModal}
            style={{
              backgroundColor: canManage && !cumpleDos ? '#D97706' : colors.brand,
              borderRadius: radius.sm,
              paddingHorizontal: 10,
              paddingVertical: 5,
            }}
          >
            <Text
              style={{
                fontSize: 11,
                fontWeight: '900',
                color: canManage && !cumpleDos ? '#FFFFFF' : colors.brandContrast,
              }}
            >
              {canManage
                ? resumen.totalCotizaciones === 0
                  ? '＋ Cargar cotizaciones'
                  : resumen.totalCotizaciones === 1
                  ? '＋ Agregar 2da cotización'
                  : `📋 Gestionar (${resumen.totalCotizaciones})`
                : `👁️ Ver cotizaciones (${resumen.totalCotizaciones})`}
            </Text>
          </TouchableOpacity>
        ) : null}
      </View>

      {/* Mensaje guía no bloqueante cuando falta la 2da cotización */}
      {resumen.totalCotizaciones === 0 ? (
        <View
          style={{
            backgroundColor: isDark ? '#2A1D08' : '#FFFBEB',
            borderWidth: 1,
            borderColor: '#D9770655',
            borderRadius: radius.sm,
            paddingHorizontal: 8,
            paddingVertical: 6,
          }}
        >
          <Text style={{ fontSize: 11, color: isDark ? '#FDE68A' : '#92400E', fontWeight: '700' }}>
            ⚠️ Aún no se han cargado cotizaciones comparativas para esta compra (no bloquea el flujo).
          </Text>
        </View>
      ) : resumen.totalCotizaciones === 1 ? (
        <View
          style={{
            backgroundColor: isDark ? '#2A1D08' : '#FFFBEB',
            borderWidth: 1,
            borderColor: '#D9770655',
            borderRadius: radius.sm,
            paddingHorizontal: 8,
            paddingVertical: 5,
          }}
        >
          <Text style={{ fontSize: 10.5, color: isDark ? '#FDE68A' : '#92400E', fontWeight: '700' }}>
            ⚠️ Solo hay 1 cotización registrada. Agrega una 2da oferta para dejar respaldo comparativo en esta compra.
          </Text>
        </View>
      ) : null}

      {/* Lista comparativa de ofertas (elegida primero, luego competidoras de menor a mayor USD) */}
      {resumen.ofertas.length > 0 ? (
        <View style={{ gap: 6 }}>
          {resumen.ofertas.map((oferta, idx) => {
            const c = oferta.cotizacion;
            const sel = oferta.esSeleccionada;
            const fav = oferta.esMasFavorable && resumen.totalCotizaciones >= 2;
            const difFav = oferta.diferenciaVsFavorableUsd;
            const difPct = oferta.diferenciaVsFavorablePct;

            return (
              <View
                key={c.id || idx}
                style={{
                  backgroundColor: sel
                    ? isDark
                      ? '#122B21'
                      : '#F0FDF4'
                    : colors.surfaceAlt,
                  borderWidth: sel ? 1.5 : 1,
                  borderColor: sel ? '#16A34A' : fav ? '#0284C7' : colors.border,
                  borderRadius: radius.sm,
                  paddingHorizontal: 10,
                  paddingVertical: 8,
                  gap: 5,
                }}
              >
                {/* Fila principal: Proveedor + Badges + Monto */}
                <View
                  style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 6,
                  }}
                >
                  <View style={{ flex: 1, minWidth: 180, gap: 2 }}>
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 5 }}>
                      <Text style={{ fontSize: 12.5, fontWeight: '900', color: colors.text }}>
                        🏭 {c.supplier_name}
                      </Text>
                      {sel ? (
                        <View
                          style={{
                            backgroundColor: '#16A34A',
                            borderRadius: radius.pill,
                            paddingHorizontal: 7,
                            paddingVertical: 2,
                          }}
                        >
                          <Text style={{ color: '#FFFFFF', fontSize: 9.5, fontWeight: '900' }}>
                            ⭐ ELEGIDA
                          </Text>
                        </View>
                      ) : (
                        <View
                          style={{
                            backgroundColor: isDark ? '#1E293B' : '#E2E8F0',
                            borderRadius: radius.pill,
                            paddingHorizontal: 7,
                            paddingVertical: 2,
                          }}
                        >
                          <Text style={{ color: colors.muted, fontSize: 9.5, fontWeight: '800' }}>
                            🏁 COMPITIÓ
                          </Text>
                        </View>
                      )}
                      {fav ? (
                        <View
                          style={{
                            backgroundColor: '#0284C7',
                            borderRadius: radius.pill,
                            paddingHorizontal: 7,
                            paddingVertical: 2,
                          }}
                        >
                          <Text style={{ color: '#FFFFFF', fontSize: 9.5, fontWeight: '900' }}>
                            🏷️ MÁS FAVORABLE
                          </Text>
                        </View>
                      ) : difFav > 0.005 && resumen.totalCotizaciones >= 2 ? (
                        <Text style={{ fontSize: 10, fontWeight: '800', color: colors.muted }}>
                          +${fmtUsd(difFav)} ({difPct > 0 ? `+${difPct.toFixed(1)}%` : ''})
                        </Text>
                      ) : null}
                    </View>

                    {/* Condiciones / entrega / notas */}
                    {(c.delivery_days || c.payment_terms || c.notes) ? (
                      <Text style={{ fontSize: 10.5, color: colors.muted }}>
                        {[
                          c.delivery_days ? `🚚 Entrega: ${c.delivery_days}` : null,
                          c.payment_terms ? `💳 Pago: ${c.payment_terms}` : null,
                          c.notes ? `💬 ${c.notes}` : null,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </Text>
                    ) : null}
                  </View>

                  {/* Columna derecha: Precio base (sin IVA) + total con IVA cuando aplica */}
                  {(() => {
                    const desgIva = calcularTotalConIvaCotizacion(oferta.usdEquiv, ivaAlicuota, rateBcv);
                    return (
                      <View style={{ alignItems: 'flex-end' }}>
                        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 4 }}>
                          <Text
                            style={{
                              fontSize: 14,
                              fontWeight: '900',
                              color: sel ? '#16A34A' : colors.text,
                            }}
                          >
                            {formatearMoneda(c.price, c.currency)}
                          </Text>
                          {desgIva.tieneIva ? (
                            <Text style={{ fontSize: 9.5, fontWeight: '800', color: colors.muted }}>
                              (sin IVA)
                            </Text>
                          ) : null}
                        </View>
                        {c.currency !== 'USD' ? (
                          <Text style={{ fontSize: 10.5, fontWeight: '800', color: colors.brandText }}>
                            ≈ ${fmtUsd(oferta.usdEquiv)} USD
                            {c.exchange_rate ? ` (Tasa ${c.exchange_rate})` : ''}
                            {desgIva.tieneIva ? ' · sin IVA' : ''}
                          </Text>
                        ) : !desgIva.tieneIva && rateBcv > 0 ? (
                          <Text style={{ fontSize: 10, fontWeight: '700', color: colors.muted }}>
                            ≈ Bs. {fmtUsd(oferta.usdEquiv * rateBcv)}
                          </Text>
                        ) : null}
                        {desgIva.tieneIva ? (
                          <View style={{ alignItems: 'flex-end', marginTop: 2 }}>
                            <Text
                              style={{
                                fontSize: 11,
                                fontWeight: '900',
                                color: colors.brandText,
                              }}
                            >
                              Con IVA ({desgIva.alicuota}%): ${fmtUsd(desgIva.totalConIvaUsd)}
                            </Text>
                            {desgIva.totalConIvaBs > 0 ? (
                              <Text style={{ fontSize: 10, fontWeight: '700', color: colors.muted }}>
                                ≈ Bs. {fmtUsd(desgIva.totalConIvaBs)}
                              </Text>
                            ) : null}
                          </View>
                        ) : null}
                      </View>
                    );
                  })()}
                </View>

                {/* Archivos adjuntos + botón "Elegir esta" */}
                {(oferta.archivos.length > 0 || (canSelectWinner && onSelectWinner && !sel)) ? (
                  <View
                    style={{
                      flexDirection: 'row',
                      flexWrap: 'wrap',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 6,
                      marginTop: 2,
                    }}
                  >
                    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5, flex: 1 }}>
                      {oferta.archivos.map((f, fi) => (
                        <TouchableOpacity
                          key={f.id || fi}
                          onPress={() => abrirAdjunto(f.url, f.name || `Cotización ${c.supplier_name}`)}
                          style={{
                            backgroundColor: colors.surface,
                            borderWidth: 1,
                            borderColor: colors.brand,
                            borderRadius: radius.sm,
                            paddingHorizontal: 8,
                            paddingVertical: 3.5,
                          }}
                        >
                          <Text style={{ fontSize: 10.5, fontWeight: '800', color: colors.brandText }}>
                            📎 {f.name || `Ver cotización #${fi + 1}`}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>

                    {canSelectWinner && onSelectWinner && !sel ? (
                      <TouchableOpacity
                        onPress={() => handleElegir(c, oferta.usdEquiv)}
                        disabled={!!selectingId}
                        style={{
                          backgroundColor: '#16A34A',
                          borderRadius: radius.sm,
                          paddingHorizontal: 10,
                          paddingVertical: 4.5,
                          opacity: selectingId ? 0.65 : 1,
                        }}
                      >
                        <Text style={{ color: '#FFFFFF', fontSize: 10.5, fontWeight: '900' }}>
                          {selectingId === c.id ? 'Aplicando…' : '✅ Elegir esta'}
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                ) : null}
              </View>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}
