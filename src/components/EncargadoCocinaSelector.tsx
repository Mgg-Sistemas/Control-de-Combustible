// Selector reutilizable de Encargado exclusivo del apartado de Cocina (`comida_encargados`).
// Incluye: check «Sin encargado», buscador, selección, añadir nuevo (solo Cocina) y editar.
import React, { useMemo, useState } from 'react';
import { Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { spacing, radius } from '../theme';
import {
  EncargadoCocina,
  filtrarEncargadosCocina,
  validarNombreEncargado,
} from '../lib/comidaEncargados';
import { crearEncargadoCocina, editarEncargadoCocina } from '../lib/comidaEncargadosDb';

type Props = {
  encargados: EncargadoCocina[];
  selectedId: string | null;
  sinEncargado: boolean;
  canEdit: boolean;
  disabled?: boolean;
  onSelect: (encargadoId: string | null, sinEncargado: boolean) => void;
  onCatalogoChanged: (actualizado: EncargadoCocina[]) => void;
};

export function EncargadoCocinaSelector({
  encargados,
  selectedId,
  sinEncargado,
  canEdit,
  disabled,
  onSelect,
  onCatalogoChanged,
}: Props) {
  const { colors } = useTheme();
  const [busqueda, setBusqueda] = useState('');
  const [creando, setCreando] = useState(false);
  const [nuevoNombre, setNuevoNombre] = useState('');
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [editNombre, setEditNombre] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtrados = useMemo(
    () => filtrarEncargadosCocina(encargados, busqueda),
    [encargados, busqueda],
  );

  const ocupado = !!disabled || guardando;

  const toggleSinEncargado = () => {
    setError(null);
    if (sinEncargado) {
      onSelect(selectedId, false);
    } else {
      onSelect(null, true);
    }
  };

  const guardarNuevo = async () => {
    setError(null);
    const motivo = validarNombreEncargado(nuevoNombre, encargados);
    if (motivo) { setError(motivo); return; }
    setGuardando(true);
    const res = await crearEncargadoCocina(nuevoNombre);
    setGuardando(false);
    if (res.error || !res.encargado) {
      setError(res.error ?? 'No se pudo guardar el encargado.');
      return;
    }
    const next = [...encargados, res.encargado].sort((a, b) => a.name.localeCompare(b.name, 'es'));
    onCatalogoChanged(next);
    onSelect(res.encargado.id, false);
    setNuevoNombre('');
    setCreando(false);
    setBusqueda('');
  };

  const guardarEdicion = async () => {
    if (!editandoId) return;
    setError(null);
    const motivo = validarNombreEncargado(editNombre, encargados, editandoId);
    if (motivo) { setError(motivo); return; }
    setGuardando(true);
    const res = await editarEncargadoCocina(editandoId, editNombre);
    setGuardando(false);
    if (res.error || !res.encargado) {
      setError(res.error ?? 'No se pudo editar el encargado.');
      return;
    }
    const next = encargados
      .map((e) => (e.id === res.encargado!.id ? res.encargado! : e))
      .sort((a, b) => a.name.localeCompare(b.name, 'es'));
    onCatalogoChanged(next);
    setEditandoId(null);
    setEditNombre('');
  };

  const inputStyle = {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    color: colors.text,
    backgroundColor: colors.surface,
    fontSize: 13,
  } as const;

  return (
    <View style={{ gap: spacing.xs, marginTop: 4 }}>
      {/* Check explícito por si no hay encargado */}
      <TouchableOpacity
        disabled={ocupado}
        onPress={toggleSinEncargado}
        style={{
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacing.xs,
          paddingVertical: 6,
          paddingHorizontal: spacing.sm,
          borderRadius: radius.md,
          borderWidth: 1,
          borderColor: sinEncargado ? colors.brand : colors.border,
          backgroundColor: sinEncargado ? colors.surfaceAlt : colors.surface,
        }}
      >
        <Text style={{ fontSize: 15 }}>{sinEncargado ? '☑️' : '⬜'}</Text>
        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 13 }}>
          Sin encargado
        </Text>
      </TouchableOpacity>

      {error ? (
        <View style={{ backgroundColor: colors.dangerSoftBg, borderWidth: 1, borderColor: colors.danger, borderRadius: radius.md, padding: spacing.xs }}>
          <Text style={{ color: colors.danger, fontSize: 12, fontWeight: '700' }}>⚠️ {error}</Text>
        </View>
      ) : null}

      {!sinEncargado ? (
        <View style={{ borderWidth: 1, borderColor: colors.border, borderRadius: radius.md, padding: spacing.sm, backgroundColor: colors.surfaceAlt, gap: spacing.xs }}>
          <View style={{ flexDirection: 'row', gap: spacing.xs, alignItems: 'center' }}>
            <TextInput
              value={busqueda}
              onChangeText={setBusqueda}
              placeholder="🔎 Buscar encargado (solo Cocina)…"
              placeholderTextColor={colors.muted}
              style={{ ...inputStyle, flex: 1 }}
            />
            {canEdit ? (
              <TouchableOpacity
                disabled={ocupado}
                onPress={() => { setCreando((v) => !v); setEditandoId(null); setError(null); }}
                style={{
                  paddingHorizontal: spacing.sm,
                  paddingVertical: spacing.xs,
                  borderRadius: radius.md,
                  backgroundColor: creando ? colors.surface : colors.brand,
                  borderWidth: 1,
                  borderColor: creando ? colors.border : colors.brand,
                }}
              >
                <Text style={{ color: creando ? colors.text : colors.brandContrast, fontWeight: '800', fontSize: 12 }}>
                  {creando ? 'Cancelar' : '➕ Nuevo'}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>

          {creando && canEdit ? (
            <View style={{ backgroundColor: colors.surface, borderRadius: radius.md, padding: spacing.xs, borderWidth: 1, borderColor: colors.brand, gap: spacing.xs }}>
              <Text style={{ color: colors.muted, fontSize: 11, fontWeight: '700' }}>
                Nuevo encargado (se guarda únicamente en Cocina)
              </Text>
              <View style={{ flexDirection: 'row', gap: spacing.xs }}>
                <TextInput
                  value={nuevoNombre}
                  onChangeText={setNuevoNombre}
                  placeholder="Nombre del encargado"
                  placeholderTextColor={colors.muted}
                  autoCapitalize="words"
                  style={{ ...inputStyle, flex: 1 }}
                />
                <TouchableOpacity
                  disabled={ocupado}
                  onPress={guardarNuevo}
                  style={{ backgroundColor: colors.brand, borderRadius: radius.md, paddingHorizontal: spacing.md, justifyContent: 'center' }}
                >
                  <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 12 }}>
                    {guardando ? '…' : 'Guardar'}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null}

          {filtrados.length === 0 ? (
            <Text style={{ color: colors.muted, fontSize: 12, paddingVertical: 4 }}>
              {busqueda ? `Sin resultados para «${busqueda}».` : 'No hay encargados cargados en Cocina todavía.'}
            </Text>
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
              {filtrados.map((e) => {
                const activo = selectedId === e.id;
                if (editandoId === e.id && canEdit) {
                  return (
                    <View key={e.id} style={{ width: '100%', flexDirection: 'row', gap: spacing.xs, alignItems: 'center', backgroundColor: colors.surface, padding: 6, borderRadius: radius.md, borderWidth: 1, borderColor: colors.brand }}>
                      <TextInput
                        value={editNombre}
                        onChangeText={setEditNombre}
                        placeholder="Nombre del encargado"
                        placeholderTextColor={colors.muted}
                        autoCapitalize="words"
                        style={{ ...inputStyle, flex: 1 }}
                      />
                      <TouchableOpacity disabled={ocupado} onPress={guardarEdicion} style={{ backgroundColor: colors.brand, borderRadius: radius.md, paddingHorizontal: spacing.sm, paddingVertical: 6 }}>
                        <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 12 }}>✓</Text>
                      </TouchableOpacity>
                      <TouchableOpacity disabled={ocupado} onPress={() => { setEditandoId(null); setError(null); }} style={{ backgroundColor: colors.surfaceAlt, borderRadius: radius.md, paddingHorizontal: spacing.sm, paddingVertical: 6 }}>
                        <Text style={{ color: colors.text, fontWeight: '700', fontSize: 12 }}>✕</Text>
                      </TouchableOpacity>
                    </View>
                  );
                }
                return (
                  <View key={e.id} style={{ flexDirection: 'row', alignItems: 'center', borderRadius: radius.pill, borderWidth: 1, borderColor: activo ? colors.brand : colors.border, backgroundColor: activo ? colors.brand : colors.surface }}>
                    <TouchableOpacity
                      disabled={ocupado}
                      onPress={() => onSelect(e.id, false)}
                      style={{ paddingLeft: spacing.md, paddingRight: canEdit ? spacing.xs : spacing.md, paddingVertical: 6 }}
                    >
                      <Text style={{ color: activo ? colors.brandContrast : colors.text, fontWeight: '700', fontSize: 12 }}>
                        {e.name}
                      </Text>
                    </TouchableOpacity>
                    {canEdit ? (
                      <TouchableOpacity
                        disabled={ocupado}
                        onPress={() => { setEditandoId(e.id); setEditNombre(e.name); setCreando(false); setError(null); }}
                        style={{ paddingRight: spacing.sm, paddingLeft: 2, paddingVertical: 6 }}
                      >
                        <Text style={{ fontSize: 12, color: activo ? colors.brandContrast : colors.muted }}>✏️</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                );
              })}
            </View>
          )}
        </View>
      ) : null}
    </View>
  );
}
