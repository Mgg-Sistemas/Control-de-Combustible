import React from 'react';
import { Modal, ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { radius, spacing } from '../theme';

export function DevolverARequerimientoModal({
  visible,
  reqCode,
  motivo,
  onChangeMotivo,
  desmarcarCot,
  onToggleDesmarcarCot,
  limpiarPrecios,
  onToggleLimpiarPrecios,
  busy,
  onCancel,
  onConfirm,
}: {
  visible: boolean;
  reqCode?: string | null;
  motivo: string;
  onChangeMotivo: (v: string) => void;
  desmarcarCot: boolean;
  onToggleDesmarcarCot: () => void;
  limpiarPrecios: boolean;
  onToggleLimpiarPrecios: () => void;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const { colors } = useTheme();
  if (!visible) return null;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => !busy && onCancel()}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'center', alignItems: 'center', padding: spacing.md }}>
        <View style={{ width: '100%', maxWidth: 520, backgroundColor: colors.surface, borderRadius: radius.lg, borderWidth: 1, borderColor: colors.border, overflow: 'hidden' }}>
          <View style={{ padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={{ color: colors.text, fontWeight: '900', fontSize: 15, flex: 1, paddingRight: spacing.sm }}>
              ↩️ Devolver {reqCode || 'Requerimiento'} a Requerimiento
            </Text>
            <TouchableOpacity disabled={busy} onPress={onCancel}>
              <Text style={{ color: colors.muted, fontWeight: '800', fontSize: 16 }}>✕</Text>
            </TouchableOpacity>
          </View>
          <ScrollView style={{ padding: spacing.md, maxHeight: 460 }} contentContainerStyle={{ gap: spacing.sm }}>
            <Text style={{ color: colors.muted, fontSize: 12.5, lineHeight: 18 }}>
              Esta acción regresará el requerimiento a estado <Text style={{ fontWeight: '800', color: colors.text }}>Pendiente</Text> en Requerimientos, anulará su cuenta pendiente en <Text style={{ fontWeight: '800', color: colors.text }}>Por Pagar</Text> (sacándola de la bandeja de aprobación sin borrar el histórico) y anulará la orden de compra no recibida.
            </Text>
            <View style={{ gap: 4 }}>
              <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12 }}>Motivo de devolución (obligatorio) *</Text>
              <TextInput
                value={motivo}
                onChangeText={onChangeMotivo}
                placeholder="Ej. Gerencia solicitó recotizar todo en marca Caterpillar…"
                placeholderTextColor={colors.muted}
                multiline
                numberOfLines={3}
                style={{
                  backgroundColor: colors.surfaceAlt,
                  borderWidth: 1,
                  borderColor: colors.border,
                  borderRadius: radius.md,
                  padding: spacing.sm,
                  color: colors.text,
                  fontSize: 13,
                  minHeight: 74,
                  textAlignVertical: 'top',
                }}
              />
            </View>
            <TouchableOpacity
              onPress={onToggleDesmarcarCot}
              activeOpacity={0.8}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: desmarcarCot ? colors.brand : colors.border, backgroundColor: colors.surfaceAlt }}
            >
              <Text style={{ fontSize: 16 }}>{desmarcarCot ? '☑️' : '⬜'}</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12.5 }}>Quitar marca de «ELEGIDA» en cotizaciones evaluadas</Text>
                <Text style={{ color: colors.muted, fontSize: 11 }}>Conserva los PDFs adjuntos como respaldo, pero permite elegir una nueva cotización.</Text>
              </View>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={onToggleLimpiarPrecios}
              activeOpacity={0.8}
              style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: spacing.sm, borderRadius: radius.md, borderWidth: 1, borderColor: limpiarPrecios ? colors.brand : colors.border, backgroundColor: colors.surfaceAlt }}
            >
              <Text style={{ fontSize: 16 }}>{limpiarPrecios ? '☑️' : '⬜'}</Text>
              <View style={{ flex: 1 }}>
                <Text style={{ color: colors.text, fontWeight: '800', fontSize: 12.5 }}>Limpiar proveedor y precios actuales</Text>
                <Text style={{ color: colors.muted, fontSize: 11 }}>Deja el requerimiento sin proveedor asignado y con precios en $0 para recotizar desde cero.</Text>
              </View>
            </TouchableOpacity>
          </ScrollView>
          <View style={{ padding: spacing.md, borderTopWidth: 1, borderTopColor: colors.border, flexDirection: 'row', gap: spacing.sm }}>
            <TouchableOpacity
              disabled={busy}
              onPress={onCancel}
              style={{ flex: 1, borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center' }}
            >
              <Text style={{ color: colors.text, fontWeight: '700' }}>Cancelar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              disabled={busy}
              onPress={onConfirm}
              style={{ flex: 1.5, backgroundColor: '#D97706', borderRadius: radius.md, paddingVertical: spacing.sm, alignItems: 'center', opacity: busy ? 0.6 : 1 }}
            >
              <Text style={{ color: '#fff', fontWeight: '800' }}>{busy ? 'Devolviendo…' : '↩️ Confirmar devolución'}</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}
