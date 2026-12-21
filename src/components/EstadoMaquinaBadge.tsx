import React from 'react';
import { Text, View } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { radius } from '../theme';
import { estadoCheckMaquina, type MaquinaEstadoMin } from '../lib/checkMaquinaResumen';

export function EstadoMaquinaBadge({
  maquina,
  compact = false,
}: {
  maquina: MaquinaEstadoMin;
  compact?: boolean;
}) {
  const { colors } = useTheme();
  const est = estadoCheckMaquina(maquina);
  const paleta = est.key === 'activa'
    ? { bg: colors.successSoftBg, border: colors.successSoftBorder, text: colors.successSoftText }
    : est.key === 'averiada'
      ? { bg: colors.dangerSoftBg, border: colors.dangerSoftBorder, text: colors.dangerSoftText }
      : est.key === 'en_espera'
        ? { bg: colors.warningSoftBg, border: colors.warningSoftBorder, text: colors.warningSoftText }
        : { bg: colors.surfaceAlt, border: colors.border, text: colors.muted };

  return (
    <View
      style={{
        alignSelf: 'flex-start',
        paddingHorizontal: compact ? 6 : 8,
        paddingVertical: compact ? 1 : 2,
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: paleta.border,
        backgroundColor: paleta.bg,
      }}
    >
      <Text style={{ color: paleta.text, fontSize: compact ? 10 : 10.5, fontWeight: '800' }}>
        {est.icon} {compact ? est.shortLabel : est.label}
      </Text>
    </View>
  );
}
