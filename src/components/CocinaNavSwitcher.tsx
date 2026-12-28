// 🍳📦 Barra mínima de cambio entre Cocina / Distribución de comida y Solicitudes de material.
// Solo se renderiza para usuarios con rol `cocina` que tienen permiso explícito en
// `solicitudes_material` («Pedir Material / Repuestos»). Los demás usuarios nunca la ven.
import React from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../theme/ThemeContext';
import { spacing, radius } from '../theme';

type DestinoCocina = 'cocina' | 'comida' | 'solicitudes';

const ITEMS: readonly { key: DestinoCocina; route: string; icon: string; label: string }[] = [
  { key: 'cocina', route: 'CocinaHome', icon: '🍳', label: 'Cocina' },
  { key: 'comida', route: 'Comida', icon: '🍽️', label: 'Distribución de comida' },
  { key: 'solicitudes', route: 'SolicitudMaterial', icon: '📦', label: 'Solicitudes' },
];

export function CocinaNavSwitcher({ active }: { active: DestinoCocina }) {
  const { role, appRole, canCocinaSolicitudes } = useAuth();
  const { colors } = useTheme();
  const navigation = useNavigation<any>();

  // Exclusivo para rol fijo cocina con permiso puntual de Solicitud de material y repuestos.
  if (role !== 'cocina' || appRole || !canCocinaSolicitudes) return null;

  return (
    <View
      style={{
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing.xs,
        marginBottom: spacing.sm,
        padding: 4,
        borderRadius: radius.md,
        backgroundColor: colors.surfaceAlt,
        borderWidth: 1,
        borderColor: colors.border,
      }}
    >
      {ITEMS.map((it) => {
        const on = active === it.key;
        return (
          <TouchableOpacity
            key={it.key}
            activeOpacity={0.8}
            disabled={on}
            onPress={() => {
              if (!on) navigation.navigate(it.route);
            }}
            style={{
              flexGrow: 1,
              flexBasis: 105,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 5,
              paddingVertical: 8,
              paddingHorizontal: spacing.sm,
              borderRadius: radius.sm,
              backgroundColor: on ? colors.primary : colors.surface,
              borderWidth: 1,
              borderColor: on ? colors.primary : colors.border,
            }}
          >
            <Text style={{ fontSize: 14 }}>{it.icon}</Text>
            <Text
              numberOfLines={1}
              style={{
                color: on ? colors.primaryContrast : colors.text,
                fontWeight: '800',
                fontSize: 12,
              }}
            >
              {it.label}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}
