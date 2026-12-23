// ============================================================================
// HelpTooltip — Leyenda / tooltip accesible en PC (hover) y teléfono (toque ℹ️).
// Solo informativo: no cambia cálculos, filtros ni estado de negocio.
// ============================================================================
import React, { useState } from 'react';
import { Platform, View, Text, TouchableOpacity } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { radius, spacing } from '../theme';

type WebHoverProps = {
  title?: string;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
};

/**
 * Ícono discreto `ℹ️` que muestra la explicación al pasar el mouse (PC) o al
 * tocarlo (teléfono y PC). El toque detiene la propagación para no activar por
 * error un interruptor o filtro padre.
 */
export function HelpIcon({ texto }: { texto: string }) {
  const { colors } = useTheme();
  const [abierto, setAbierto] = useState(false);

  const webProps: WebHoverProps = Platform.OS === 'web'
    ? {
        title: texto,
        onMouseEnter: () => setAbierto(true),
        onMouseLeave: () => setAbierto(false),
      }
    : {};

  return (
    <View style={{ position: 'relative', alignSelf: 'center' }} {...(webProps as Record<string, unknown>)}>
      <TouchableOpacity
        accessibilityRole="button"
        accessibilityLabel={`Ayuda: ${texto}`}
        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
        onPress={(e) => {
          e?.stopPropagation?.();
          setAbierto((v) => !v);
        }}
        style={{
          width: 20,
          height: 20,
          borderRadius: 10,
          borderWidth: 1,
          borderColor: abierto ? colors.primary : colors.border,
          backgroundColor: abierto ? colors.primary : colors.surfaceAlt,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Text style={{ fontSize: 11, fontWeight: '800', color: abierto ? colors.primaryContrast : colors.brandText, lineHeight: 13 }}>
          i
        </Text>
      </TouchableOpacity>
      {abierto ? (
        <View
          style={{
            marginTop: 4,
            backgroundColor: colors.surface,
            borderWidth: 1,
            borderColor: colors.primary,
            borderRadius: radius.md,
            paddingHorizontal: spacing.sm,
            paddingVertical: 6,
            maxWidth: 320,
            ...(Platform.OS === 'web'
              ? {
                  position: 'absolute' as const,
                  top: 22,
                  right: 0,
                  zIndex: 50,
                  boxShadow: '0 6px 18px rgba(0,0,0,0.28)',
                }
              : {}),
          }}
        >
          <Text style={{ color: colors.text, fontSize: 11, lineHeight: 15 }}>{texto}</Text>
        </View>
      ) : null}
    </View>
  );
}

/**
 * Fila que envuelve un control existente (ej. un `Toggle` o un título de filtro)
 * y añade el botón `ℹ️` + soporte de tooltip nativo/visual al pasar el puntero.
 * En teléfono, tocar `ℹ️` abre/cierra la explicación justo debajo sin romper el ancho.
 */
export function WithHelpTip({
  texto,
  children,
}: {
  texto: string;
  children: React.ReactNode;
}) {
  const { colors } = useTheme();
  const [abierto, setAbierto] = useState(false);

  const hoverProps: WebHoverProps = Platform.OS === 'web'
    ? {
        title: texto,
        onMouseEnter: () => setAbierto(true),
        onMouseLeave: () => setAbierto(false),
      }
    : {};

  return (
    <View {...(hoverProps as Record<string, unknown>)}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.xs }}>
        <View style={{ flex: 1 }}>{children}</View>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel={`Ayuda: ${texto}`}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          onPress={(e) => {
            e?.stopPropagation?.();
            setAbierto((v) => !v);
          }}
          style={{
            width: 20,
            height: 20,
            borderRadius: 10,
            borderWidth: 1,
            borderColor: abierto ? colors.primary : colors.border,
            backgroundColor: abierto ? colors.primary : colors.surfaceAlt,
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
          }}
        >
          <Text style={{ fontSize: 11, fontWeight: '800', color: abierto ? colors.primaryContrast : colors.brandText, lineHeight: 13 }}>
            i
          </Text>
        </TouchableOpacity>
      </View>
      {abierto ? (
        <View
          style={{
            marginTop: 2,
            marginBottom: 4,
            marginLeft: 2,
            backgroundColor: colors.surfaceAlt,
            borderLeftWidth: 3,
            borderLeftColor: colors.primary,
            borderRadius: radius.sm,
            paddingHorizontal: spacing.sm,
            paddingVertical: 5,
          }}
        >
          <Text style={{ color: colors.text, fontSize: 11, lineHeight: 15 }}>{texto}</Text>
        </View>
      ) : null}
    </View>
  );
}
