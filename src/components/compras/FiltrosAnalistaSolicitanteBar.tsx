import React, { useMemo } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { radius, spacing } from '../../theme';
import {
  contarPersonasEnLista,
  extraerAnalistaResponsable,
  extraerSolicitanteDestinatario,
  SIN_ASIGNAR_LABEL,
  SIN_SOLICITANTE_LABEL,
} from '../../lib/filtrosComprasResponsables';

type Props<T> = {
  listaBase: readonly T[];
  analistaSel: string;
  onChangeAnalista: (v: string) => void;
  solicitanteSel: string;
  onChangeSolicitante: (v: string) => void;
};

export function FiltrosAnalistaSolicitanteBar<T>({
  listaBase,
  analistaSel,
  onChangeAnalista,
  solicitanteSel,
  onChangeSolicitante,
}: Props<T>) {
  const { colors } = useTheme();

  const analistas = useMemo(
    () => contarPersonasEnLista(listaBase, extraerAnalistaResponsable, SIN_ASIGNAR_LABEL),
    [listaBase],
  );
  const solicitantes = useMemo(
    () => contarPersonasEnLista(listaBase, extraerSolicitanteDestinatario, SIN_SOLICITANTE_LABEL),
    [listaBase],
  );

  if (listaBase.length === 0) return null;

  const renderGrupo = (
    titulo: string,
    items: { key: string; label: string; count: number }[],
    sel: string,
    onSelect: (v: string) => void,
  ) => (
    <View style={{ marginTop: spacing.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 4 }}>
        <Text style={{ color: colors.muted, fontSize: 11.5, fontWeight: '800' }}>{titulo}</Text>
        {sel !== 'TODOS' ? (
          <TouchableOpacity onPress={() => onSelect('TODOS')}>
            <Text style={{ color: colors.brand, fontSize: 11, fontWeight: '800' }}>✕ Limpiar</Text>
          </TouchableOpacity>
        ) : null}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        <TouchableOpacity
          onPress={() => onSelect('TODOS')}
          style={{
            borderRadius: radius.pill,
            borderWidth: 1,
            borderColor: sel === 'TODOS' ? colors.brand : colors.border,
            backgroundColor: sel === 'TODOS' ? colors.brand : colors.surfaceAlt,
            paddingHorizontal: 10,
            paddingVertical: 4,
          }}
        >
          <Text style={{ color: sel === 'TODOS' ? colors.brandContrast : colors.text, fontSize: 11.5, fontWeight: '800' }}>
            Todos ({listaBase.length})
          </Text>
        </TouchableOpacity>
        {items.map((it) => {
          const active = sel === it.key;
          return (
            <TouchableOpacity
              key={it.key}
              onPress={() => onSelect(active ? 'TODOS' : it.key)}
              style={{
                borderRadius: radius.pill,
                borderWidth: 1,
                borderColor: active ? colors.brand : colors.border,
                backgroundColor: active ? colors.brand : colors.surfaceAlt,
                paddingHorizontal: 10,
                paddingVertical: 4,
              }}
            >
              <Text style={{ color: active ? colors.brandContrast : colors.text, fontSize: 11.5, fontWeight: '700' }}>
                {it.label} ({it.count})
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );

  return (
    <View style={{ marginTop: spacing.xs, marginBottom: spacing.xs }}>
      {renderGrupo('👤 Analista Responsable', analistas, analistaSel, onChangeAnalista)}
      {renderGrupo('👷 Solicitante / Destinatario', solicitantes, solicitanteSel, onChangeSolicitante)}
    </View>
  );
}
