// 📲 Mensaje / PDF de pago (02-nov-2026). Una cuenta por pagar o varias marcadas:
// vista previa del texto, interruptores de lo que sale (recordados por persona en
// este equipo) y tres salidas: copiar, WhatsApp y PDF. Lo apagado no sale.
//
// ⚠️ Se monta AL FINAL de la pantalla, con zIndex 9999 (en web gana el último montado).
import React, { useEffect, useMemo, useState } from 'react';
import { Modal, ScrollView, Switch, Text, TextInput, TouchableOpacity, View, Linking, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '../theme/ThemeContext';
import { spacing, radius } from '../theme';
import { exportPdf } from '../lib/pdf';
import { monedaDeMetodo } from '../lib/planPago';
import {
  DatosMensajeCuenta,
  OpcionesMensajeCuenta,
  OPCIONES_MENSAJE_DEFECTO,
  normalizarOpcionesMensaje,
  construirMensajeCuentas,
  construirMensajeCuentasCorto,
  planParaMensaje,
  mensajeCuentasHtml,
  urlWhatsappMensaje,
  ModoMensajeCuenta,
  VersionMensajeFicha,
  MotivoDecisionPago,
  DecisionCuentaPago,
  ETIQUETA_MOTIVO_DECISION,
  OpcionesListaTesoreria,
  OPCIONES_TESORERIA_DEFECTO,
  construirListaTesoreriaCuentas,
  listaTesoreriaCuentasHtml,
  claveCuentaDecision,
  construirResumenDecisionCuentas,
  resumenDecisionCuentasHtml,
  montoEs,
} from '../lib/cuentaMensaje';

const ETIQUETAS: { k: keyof OpcionesMensajeCuenta; t: string; soloPdf?: boolean }[] = [
  { k: 'nota', t: '📌 Nota del requerimiento' },
  { k: 'personas', t: '🙋 Solicitante / Compras / Autorizó' },
  { k: 'condiciones', t: '🤝 Condiciones de pago' },
  { k: 'bs', t: '💱 Monto en Bs' },
  { k: 'banco', t: '🏦 Datos bancarios del proveedor' },
  { k: 'empresa', t: '🏢 Empresa que paga' },
  { k: 'logoBcv', t: 'Logo BCV', soloPdf: true },
  { k: 'logoSos', t: 'Logo SOS', soloPdf: true },
  { k: 'logoGolden', t: 'Logo Golden Touch', soloPdf: true },
  { k: 'logoRenace', t: 'Logo Renace', soloPdf: true },
  { k: 'logoJhenzaen', t: 'Logo Jhenzaen', soloPdf: true },
  { k: 'marcaTexto', t: 'Línea de la empresa en el membrete', soloPdf: true },
];

const ETIQUETAS_TESORERIA: { k: keyof Omit<OpcionesListaTesoreria, 'desde' | 'hasta' | 'empresaTexto'>; t: string }[] = [
  { k: 'incluirDesgloseProveedores', t: '🏭 Desglose a pagar a cada proveedor' },
  { k: 'incluirMetodosPago', t: '💳 Métodos de pago de cada proveedor' },
  { k: 'incluirOrden', t: '🔢 Código de orden / documento (REQ)' },
  { k: 'incluirDetalle', t: '📝 Concepto / detalle del pedido' },
  { k: 'incluirPersonas', t: '🙋 Solicitante / Compras / Autorizó' },
  { k: 'incluirCondiciones', t: '🤝 Condiciones de pago' },
  { k: 'incluirBs', t: '💱 Equivalente en Bs' },
  { k: 'incluirPorPreparar', t: '💳 Resumen «Por preparar» (por método)' },
];

const MOTIVOS_DECISION: MotivoDecisionPago[] = ['si', 'sin_fondos', 'esperando_jefe', 'otro'];

export function MensajeCuentaModal({
  visible,
  datos,
  usuarioId,
  modoInicial,
  versionInicial,
  desde,
  hasta,
  empresaTexto,
  usarTasaDeEseDiaInicial,
  onToggleTasaDeEseDia,
  onClose,
  copiar,
}: {
  visible: boolean;
  datos: DatosMensajeCuenta[];
  usuarioId?: string | null;
  modoInicial?: ModoMensajeCuenta;
  versionInicial?: VersionMensajeFicha;
  desde?: string | null;
  hasta?: string | null;
  empresaTexto?: string | null;
  usarTasaDeEseDiaInicial?: boolean;
  onToggleTasaDeEseDia?: (usarEseDia: boolean) => void;
  onClose: () => void;
  copiar: (texto: string, msg?: string) => void | Promise<void>;
}) {
  const { colors } = useTheme();
  const [modo, setModo] = useState<ModoMensajeCuenta>(modoInicial ?? 'ficha');
  const [versionFicha, setVersionFicha] = useState<VersionMensajeFicha>(versionInicial ?? 'corta');
  const [op, setOp] = useState<OpcionesMensajeCuenta>(OPCIONES_MENSAJE_DEFECTO);
  const [opTes, setOpTes] = useState<OpcionesListaTesoreria>({
    ...OPCIONES_TESORERIA_DEFECTO,
    incluirDesgloseProveedores: true,
    incluirMetodosPago: true,
  });
  const [verOpciones, setVerOpciones] = useState(false);
  const [generando, setGenerando] = useState(false);
  // 26-nov-2026: el default es SIEMPRE la tasa del día. La tasa guardada solo se
  // usa si la persona toca el botón enorme «tasa de ese día».
  const [usarTasaEseDiaModal, setUsarTasaEseDiaModal] = useState<boolean>(
    () => Boolean(usarTasaDeEseDiaInicial ?? false),
  );

  useEffect(() => {
    setUsarTasaEseDiaModal(Boolean(usarTasaDeEseDiaInicial ?? false));
  }, [usarTasaDeEseDiaInicial, datos]);

  // Un plan con partes BCV guardadas también ofrece alternar a «esa día», aunque
  // los Bs globales de la cuenta no estén escritos a mano.
  const planTieneTasaGuardada = (d: DatosMensajeCuenta) =>
    (d.plan?.partes ?? []).some((p) =>
      monedaDeMetodo(p.metodo) === 'VES' &&
      (p.tasa_tipo ?? 'bcv') === 'bcv' &&
      Number(p.tasa) > 0 &&
      Math.abs(Number(p.tasa) - (Number(d.tasaBsHoy) || 0)) > 0.005,
    );

  const tieneAlgunaTasaEseDia = useMemo(
    () => datos.some((d) => Boolean(d.tieneTasaEseDia) || (Number(d.totalBsEseDia) > 0) || planTieneTasaGuardada(d)),
    [datos],
  );

  const faltaTasaHoyConPlan = useMemo(
    () => datos.some((d) => !(Number(d.tasaBsHoy) > 0) &&
      (d.plan?.partes ?? []).some((p) => monedaDeMetodo(p.metodo) === 'VES' && (p.tasa_tipo ?? 'bcv') === 'bcv')),
    [datos],
  );

  const datosEfectivos = useMemo<DatosMensajeCuenta[]>(() => {
    return datos.map((d) => {
      const usarDia = usarTasaEseDiaModal;
      // 26-nov-2026: la «Forma de pago» del mensaje y del PDF usa la tasa BCV de
      // hoy salvo que la persona elija explícitamente la tasa guardada.
      const plan = planParaMensaje(d.plan, usarDia, Number(d.tasaBsHoy) || null);
      if (!d.tieneTasaEseDia && !(Number(d.totalBsEseDia) > 0)) {
        return plan !== d.plan ? { ...d, plan } : d;
      }
      const totalBs = usarDia
        ? (Number(d.totalBsEseDia) || Number(d.totalBs) || 0)
        : (Number(d.totalBsHoy) || Number(d.totalBs) || 0);
      const saldoBs = usarDia
        ? (Number(d.saldoBsEseDia) || Number(d.saldoBs) || 0)
        : (Number(d.saldoBsHoy) || Number(d.saldoBs) || 0);
      const tasaBs = usarDia
        ? (Number(d.tasaBsEseDia) || Number(d.tasaBs) || null)
        : (Number(d.tasaBsHoy) || Number(d.tasaBs) || null);
      const desgloseProveedores = Array.isArray(d.desgloseProveedores)
        ? d.desgloseProveedores.map((g) => {
            const tasaHoyNum = Number(d.tasaBsHoy) || Number(d.tasaBs) || 0;
            const gBsHoy = tasaHoyNum > 0 ? Math.round((Number(g.totalUsd) || 0) * tasaHoyNum * 100) / 100 : (Number(g.totalBs) || 0);
            const gBsDia = Number(g.totalBsEseDia) > 0 ? Number(g.totalBsEseDia) : (Number(g.totalBs) || gBsHoy);
            return {
              ...g,
              totalBs: usarDia ? gBsDia : gBsHoy,
            };
          })
        : d.desgloseProveedores;
      return {
        ...d,
        totalBs,
        saldoBs,
        tasaBs,
        bsFijos: usarDia,
        desgloseProveedores,
        plan,
      };
    });
  }, [datos, usarTasaEseDiaModal]);

  // Estado de decisiones por cuenta en el modo 'decision' (¿Se pagará?)
  const [decisiones, setDecisiones] = useState<Record<string, DecisionCuentaPago>>(() => {
    const ini: Record<string, DecisionCuentaPago> = {};
    datos.forEach((d, idx) => {
      const k = claveCuentaDecision(d, idx);
      const notaEsp = String(d.notaEspera ?? '').trim();
      ini[k] = {
        motivo: 'si',
        motivoOtro: notaEsp || '',
      };
    });
    return ini;
  });

  const clave = `cxp_mensaje_opciones:${usuarioId || 'anon'}`;
  const claveTes = `cxp_tesoreria_opciones:${usuarioId || 'anon'}`;

  useEffect(() => {
    if (modoInicial) setModo(modoInicial);
  }, [modoInicial]);

  useEffect(() => {
    if (visible) setVersionFicha(versionInicial ?? 'corta');
  }, [visible, versionInicial]);

  useEffect(() => {
    let vivo = true;
    (async () => {
      try {
        const [raw, rawTes] = await Promise.all([
          AsyncStorage.getItem(clave),
          AsyncStorage.getItem(claveTes),
        ]);
        if (vivo && raw) setOp(normalizarOpcionesMensaje(JSON.parse(raw)));
        if (vivo && rawTes) {
          const parsedTes = JSON.parse(rawTes);
          if (parsedTes && typeof parsedTes === 'object') {
            setOpTes((prev) => ({ ...prev, ...parsedTes }));
          }
        }
      } catch { /* sin opciones guardadas: las de fábrica */ }
    })();
    return () => { vivo = false; };
  }, [clave, claveTes]);

  const cambiar = (k: keyof OpcionesMensajeCuenta, v: boolean) => {
    const sig = { ...op, [k]: v };
    setOp(sig);
    try { AsyncStorage.setItem(clave, JSON.stringify(sig)).catch(() => {}); } catch { /* solo esta vez */ }
  };

  const cambiarTes = (k: keyof Omit<OpcionesListaTesoreria, 'desde' | 'hasta' | 'empresaTexto'>, v: boolean) => {
    const sig = { ...opTes, [k]: v };
    setOpTes(sig);
    try { AsyncStorage.setItem(claveTes, JSON.stringify(sig)).catch(() => {}); } catch { /* solo esta vez */ }
  };

  const cambiarMotivoCuenta = (k: string, motivo: MotivoDecisionPago) => {
    setDecisiones((prev) => ({
      ...prev,
      [k]: {
        motivo,
        motivoOtro: prev[k]?.motivoOtro ?? '',
      },
    }));
  };

  const cambiarTextoOtroCuenta = (k: string, motivoOtro: string) => {
    setDecisiones((prev) => ({
      ...prev,
      [k]: {
        motivo: 'otro',
        motivoOtro,
      },
    }));
  };

  const aplicarLoteDecision = (motivo: MotivoDecisionPago) => {
    setDecisiones((prev) => {
      const next: Record<string, DecisionCuentaPago> = {};
      datos.forEach((d, idx) => {
        const k = claveCuentaDecision(d, idx);
        next[k] = {
          motivo,
          motivoOtro: prev[k]?.motivoOtro || String(d.notaEspera ?? '').trim() || '',
        };
      });
      return next;
    });
  };

  const cargarNotasEsperaActivas = () => {
    setDecisiones((prev) => {
      const next: Record<string, DecisionCuentaPago> = {};
      datos.forEach((d, idx) => {
        const k = claveCuentaDecision(d, idx);
        const notaEsp = String(d.notaEspera ?? '').trim();
        if (notaEsp) {
          next[k] = { motivo: 'otro', motivoOtro: notaEsp };
        } else if (d.aprobacionEstado === 'esperando_aprobacion') {
          next[k] = { motivo: 'esperando_jefe', motivoOtro: prev[k]?.motivoOtro ?? '' };
        } else {
          next[k] = { motivo: 'si', motivoOtro: prev[k]?.motivoOtro ?? '' };
        }
      });
      return next;
    });
  };

  const hayNotasEspera = useMemo(
    () => datos.some((d) => Boolean(String(d.notaEspera ?? '').trim()) || d.aprobacionEstado === 'esperando_aprobacion'),
    [datos],
  );

  const faltaOtroMotivo = useMemo(() => {
    if (modo !== 'decision') return false;
    return datos.some((d, idx) => {
      const k = claveCuentaDecision(d, idx);
      const dec = decisiones[k];
      return dec?.motivo === 'otro' && !String(dec.motivoOtro ?? '').trim();
    });
  }, [modo, datos, decisiones]);

  const texto = useMemo(() => {
    if (modo === 'tesoreria') {
      return construirListaTesoreriaCuentas(datosEfectivos, {
        ...opTes,
        desde,
        hasta,
        empresaTexto,
      });
    }
    if (modo === 'decision') {
      return construirResumenDecisionCuentas(datosEfectivos, decisiones, {
        incluirDetalle: true,
        incluirPersonas: op.personas,
        incluirCondiciones: op.condiciones,
        incluirBs: op.bs,
        incluirEmpresa: op.empresa,
      });
    }
    return versionFicha === 'corta'
      ? construirMensajeCuentasCorto(datosEfectivos, op)
      : construirMensajeCuentas(datosEfectivos, op);
  }, [modo, versionFicha, datosEfectivos, op, opTes, decisiones, desde, hasta, empresaTexto]);

  const abrirWhatsapp = async () => {
    const url = urlWhatsappMensaje(texto);
    try {
      if (Platform.OS === 'web' && typeof window !== 'undefined') window.open(url, '_blank');
      else await Linking.openURL(url);
    } catch { /* sin WhatsApp: queda el botón de copiar */ }
  };

  const pdf = async () => {
    setGenerando(true);
    try {
      if (modo === 'tesoreria') {
        const nombre = `Reporte Tesoreria Por Pagar (${datosEfectivos.length})`;
        await exportPdf(
          listaTesoreriaCuentasHtml(datosEfectivos, { ...opTes, ...op, desde, hasta, empresaTexto }),
          nombre,
        );
      } else if (modo === 'decision') {
        const nombre = `Resumen Decision Pagos (${datosEfectivos.length})`;
        await exportPdf(resumenDecisionCuentasHtml(datosEfectivos, decisiones, op), nombre);
      } else {
        const sufijo = versionFicha === 'corta' ? ' (corto)' : '';
        const nombre = datosEfectivos.length === 1
          ? `Pago ${datosEfectivos[0].orden} - ${datosEfectivos[0].proveedor}${sufijo}`
          : `Pagos pendientes (${datosEfectivos.length})${sufijo}`;
        await exportPdf(mensajeCuentasHtml(datosEfectivos, op, versionFicha), nombre);
      }
    } finally {
      setGenerando(false);
    }
  };

  const boton = (label: string, onPress: () => void, fondo: string, color: string, deshabilitado = false) => (
    <TouchableOpacity
      onPress={onPress}
      disabled={generando || deshabilitado}
      style={{
        flexGrow: 1,
        flexBasis: 110,
        backgroundColor: fondo,
        borderRadius: radius.md,
        paddingVertical: spacing.sm,
        alignItems: 'center',
        opacity: generando || deshabilitado ? 0.5 : 1,
      }}
    >
      <Text style={{ color, fontWeight: '900', fontSize: 13 }}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: spacing.md, zIndex: 9999 }}>
        <View style={{ width: '100%', maxWidth: 640, maxHeight: '94%', backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.md, zIndex: 9999 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm }}>
            <Text style={{ color: colors.text, fontWeight: '900', fontSize: 16, flexShrink: 1 }}>
              📲 {datos.length > 1 ? `Mensajes y Reportes WS (${datos.length} cuentas)` : 'Mensaje / Reporte de Pago'}
            </Text>
            <TouchableOpacity onPress={onClose}><Text style={{ color: colors.muted, fontWeight: '900', fontSize: 18 }}>✕</Text></TouchableOpacity>
          </View>

          {/* ── Selector de Formato de Mensaje (3 Modos) ── */}
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: spacing.xs }}>
            {(
              [
                ['ficha', '🏦 Ficha de Pago'],
                ['tesoreria', '🧾 Lista Tesorería (1 línea)'],
                ['decision', '⚖️ Resumen ¿Se pagará?'],
              ] as const
            ).map(([k, lbl]) => {
              const on = modo === k;
              return (
                <TouchableOpacity
                  key={k}
                  onPress={() => setModo(k)}
                  style={{
                    flexGrow: 1,
                    borderRadius: radius.pill,
                    borderWidth: 1,
                    borderColor: on ? colors.brand : colors.border,
                    backgroundColor: on ? colors.brand : colors.surfaceAlt,
                    paddingHorizontal: spacing.sm,
                    paddingVertical: 6,
                    alignItems: 'center',
                  }}
                >
                  <Text style={{ color: on ? colors.brandContrast : colors.text, fontWeight: '800', fontSize: 11.5 }}>
                    {lbl}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          {/* ── Selector rápido: 📄 Versión larga (completa) / ⚡ Versión corta ── */}
          {modo === 'ficha' ? (
            <View style={{ marginTop: spacing.xs, gap: 4 }}>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                {(
                  [
                    ['corta', '⚡ Versión corta'],
                    ['larga', '📄 Versión larga (completa)'],
                  ] as const
                ).map(([k, lbl]) => {
                  const on = versionFicha === k;
                  return (
                    <TouchableOpacity
                      key={k}
                      onPress={() => setVersionFicha(k)}
                      style={{
                        flexGrow: 1,
                        borderRadius: radius.pill,
                        borderWidth: 1.5,
                        borderColor: on ? '#F59E0B' : colors.border,
                        backgroundColor: on ? '#F59E0B' : colors.surfaceAlt,
                        paddingHorizontal: spacing.sm,
                        paddingVertical: 7,
                        alignItems: 'center',
                      }}
                    >
                      <Text style={{ color: on ? '#111827' : colors.text, fontWeight: '900', fontSize: 12 }}>
                        {lbl}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <Text style={{ color: colors.muted, fontSize: 11 }}>
                {versionFicha === 'corta'
                  ? 'Resumen rápido para pagar: solicitud, orden, quién solicitó y autorizó, prioridad, nota, total en $ y Bs y datos bancarios.'
                  : 'Incluye todo el detalle: proveedor, productos, nota, personas, condiciones, desglose y datos bancarios.'}
              </Text>
            </View>
          ) : null}

          {/* 26-nov-2026: si no hay tasa de hoy, no inventamos: se dice en palabras simples. */}
          {faltaTasaHoyConPlan ? (
            <Text style={{ color: '#92400E', fontSize: 11, fontWeight: '800', marginTop: spacing.xs }}>
              ⚠️ No hay tasa BCV de hoy: el mensaje y el PDF usarán la tasa guardada en el plan. Actualiza la tasa BCV antes de enviar.
            </Text>
          ) : null}

          {/* ── Botón enorme para alternar entre Tasa del Día de Hoy (BCV) y Tasa de Ese Día (Requerimiento) ── */}
          {tieneAlgunaTasaEseDia ? (
            <TouchableOpacity
              onPress={() => {
                const next = !usarTasaEseDiaModal;
                setUsarTasaEseDiaModal(next);
                if (onToggleTasaDeEseDia) onToggleTasaDeEseDia(next);
              }}
              activeOpacity={0.85}
              style={{
                marginTop: spacing.xs,
                paddingVertical: 10,
                paddingHorizontal: 12,
                borderRadius: radius.md,
                borderWidth: 2,
                borderColor: usarTasaEseDiaModal ? '#F59E0B' : '#16A34A',
                backgroundColor: usarTasaEseDiaModal ? 'rgba(245, 158, 11, 0.14)' : 'rgba(22, 163, 74, 0.14)',
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 6,
              }}
            >
              <View style={{ flex: 1, minWidth: 200 }}>
                <Text style={{ color: usarTasaEseDiaModal ? '#F59E0B' : '#16A34A', fontSize: 12, fontWeight: '900' }}>
                  {usarTasaEseDiaModal
                    ? '📅 USANDO LA TASA DE ESE DÍA (DEL REQUERIMIENTO)'
                    : '💱 ACTUALIZADO A LA TASA DEL DÍA DE HOY (BCV)'}
                </Text>
                <Text style={{ color: colors.text, fontSize: 11, fontWeight: '700' }}>
                  {usarTasaEseDiaModal
                    ? 'Toca este botón si prefieres actualizar el mensaje y PDF a la tasa BCV de hoy.'
                    : '¿Quieres la tasa de ese día (del requerimiento)? Toca este botón enorme.'}
                </Text>
              </View>
              <View
                style={{
                  backgroundColor: usarTasaEseDiaModal ? '#F59E0B' : '#16A34A',
                  paddingHorizontal: 10,
                  paddingVertical: 5,
                  borderRadius: radius.pill,
                }}
              >
                <Text style={{ color: '#FFFFFF', fontSize: 11, fontWeight: '900' }}>
                  {usarTasaEseDiaModal ? '💱 USAR TASA DE HOY' : '📅 USAR TASA DE ESE DÍA'}
                </Text>
              </View>
            </TouchableOpacity>
          ) : null}

          {/* ── Controles de Decisión por Cuenta cuando está en modo 'decision' ── */}
          {modo === 'decision' ? (
            <View
              style={{
                marginTop: spacing.xs,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: radius.md,
                backgroundColor: colors.surfaceAlt,
                padding: spacing.xs,
                maxHeight: 210,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 4, marginBottom: 6 }}>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 11.5 }}>
                  🎯 Marcar decisión para todas:
                </Text>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
                  <TouchableOpacity
                    onPress={() => aplicarLoteDecision('si')}
                    style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: colors.successSoftBg, borderWidth: 1, borderColor: colors.successSoftBorder }}
                  >
                    <Text style={{ color: colors.successSoftText, fontWeight: '800', fontSize: 10.5 }}>✓ Todas se pagan</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => aplicarLoteDecision('sin_fondos')}
                    style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: colors.warningSoftBg, borderWidth: 1, borderColor: colors.warningSoftBorder }}
                  >
                    <Text style={{ color: colors.warningSoftText, fontWeight: '800', fontSize: 10.5 }}>⏸ Sin fondos</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => aplicarLoteDecision('esperando_jefe')}
                    style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: colors.infoSoftBg, borderWidth: 1, borderColor: colors.infoSoftBorder }}
                  >
                    <Text style={{ color: colors.infoSoftText, fontWeight: '800', fontSize: 10.5 }}>⏳ Esperando al jefe</Text>
                  </TouchableOpacity>
                  {hayNotasEspera ? (
                    <TouchableOpacity
                      onPress={cargarNotasEsperaActivas}
                      style={{ paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill, backgroundColor: colors.surface, borderWidth: 1, borderColor: colors.brand }}
                    >
                      <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 10.5 }}>📝 Usar notas de espera</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>
              </View>

              <ScrollView nestedScrollEnabled style={{ maxHeight: 165 }}>
                {datos.map((d, idx) => {
                  const k = claveCuentaDecision(d, idx);
                  const dec = decisiones[k] ?? { motivo: 'si' as const };
                  const mUsd = d.saldoUsd != null ? Number(d.saldoUsd) || 0 : Number(d.totalUsd) || 0;
                  return (
                    <View
                      key={k}
                      style={{
                        borderTopWidth: idx === 0 ? 0 : 1,
                        borderTopColor: colors.border,
                        paddingVertical: 5,
                        gap: 4,
                      }}
                    >
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <Text style={{ color: colors.text, fontWeight: '800', fontSize: 11.5, flex: 1 }} numberOfLines={1}>
                          {idx + 1}. {d.orden ? `${d.orden} · ` : ''}{d.proveedor}
                        </Text>
                        <Text style={{ color: colors.brandText, fontWeight: '900', fontSize: 11.5 }}>
                          ${montoEs(mUsd)}
                        </Text>
                      </View>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
                        {MOTIVOS_DECISION.map((m) => {
                          const activo = dec.motivo === m;
                          return (
                            <TouchableOpacity
                              key={m}
                              onPress={() => cambiarMotivoCuenta(k, m)}
                              style={{
                                borderRadius: radius.pill,
                                borderWidth: 1,
                                borderColor: activo ? colors.brand : colors.border,
                                backgroundColor: activo ? colors.brand : colors.surface,
                                paddingHorizontal: 7,
                                paddingVertical: 2,
                              }}
                            >
                              <Text style={{ color: activo ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 10.5 }}>
                                {ETIQUETA_MOTIVO_DECISION[m]}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                      {dec.motivo === 'otro' ? (
                        <TextInput
                          value={dec.motivoOtro ?? ''}
                          onChangeText={(t) => cambiarTextoOtroCuenta(k, t)}
                          placeholder="Escribe el motivo por el cual no se pagará (obligatorio)…"
                          placeholderTextColor={colors.muted}
                          style={{
                            backgroundColor: colors.surface,
                            borderWidth: 1,
                            borderColor: !String(dec.motivoOtro ?? '').trim() ? colors.danger : colors.border,
                            borderRadius: radius.sm,
                            paddingHorizontal: 8,
                            paddingVertical: 4,
                            color: colors.text,
                            fontSize: 11.5,
                          }}
                        />
                      ) : null}
                    </View>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}

          <TouchableOpacity onPress={() => setVerOpciones((v) => !v)} style={{ marginTop: spacing.xs }}>
            <Text style={{ color: colors.brandText, fontWeight: '800', fontSize: 12 }}>
              {verOpciones ? '▴ Ocultar opciones' : '⚙️ Opciones (qué sale en el mensaje y PDF)'}
            </Text>
          </TouchableOpacity>
          {verOpciones ? (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: spacing.md, marginTop: spacing.xs }}>
              {modo === 'tesoreria'
                ? ETIQUETAS_TESORERIA.map((e) => (
                    <View key={e.k} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexBasis: 230, flexGrow: 1, paddingVertical: 2 }}>
                      <Switch value={!!opTes[e.k]} onValueChange={(v) => cambiarTes(e.k, v)} />
                      <Text style={{ color: colors.text, fontSize: 12, flexShrink: 1 }}>{e.t}</Text>
                    </View>
                  ))
                : ETIQUETAS.map((e) => (
                    <View key={e.k} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexBasis: 230, flexGrow: 1, paddingVertical: 2 }}>
                      <Switch value={!!op[e.k]} onValueChange={(v) => cambiar(e.k, v)} />
                      <Text style={{ color: colors.text, fontSize: 12, flexShrink: 1 }}>{e.t}{e.soloPdf ? ' (PDF)' : ''}</Text>
                    </View>
                  ))}
            </View>
          ) : null}

          <ScrollView
            style={{ marginTop: spacing.sm, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, backgroundColor: colors.surfaceAlt }}
            contentContainerStyle={{ padding: spacing.sm }}
          >
            <Text selectable style={{ color: colors.text, fontSize: 12.5, lineHeight: 18 }}>{texto}</Text>
          </ScrollView>

          {faltaOtroMotivo ? (
            <Text style={{ color: colors.danger, fontSize: 11, fontWeight: '700', marginTop: 4 }}>
              ⚠️ Escribe el motivo en las cuentas marcadas con «✏️ Otro motivo» antes de copiar o enviar.
            </Text>
          ) : null}

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm }}>
            {boton('📋 Copiar', () => copiar(texto, '📋 Mensaje copiado al portapapeles.'), colors.surfaceAlt, colors.text, faltaOtroMotivo)}
            {boton('🟢 WhatsApp', abrirWhatsapp, '#16A34A', '#fff', faltaOtroMotivo)}
            {boton(generando ? 'Generando…' : '📄 PDF', pdf, colors.brand, colors.brandContrast, faltaOtroMotivo)}
          </View>
        </View>
      </View>
    </Modal>
  );
}
