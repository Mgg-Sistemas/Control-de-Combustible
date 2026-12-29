import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, ActivityIndicator } from 'react-native';
import { useTheme } from '../../theme/ThemeContext';
import { spacing, radius } from '../../theme';
import { supabase } from '../../lib/supabase';
import { norm } from '../../lib/text';
import { useToast } from '../ToastProvider';

export interface UsuarioSimpleConfig {
  id: string;
  full_name: string;
  username?: string | null;
  role?: string | null;
  app_role_name?: string | null;
}

export interface SeccionVisiblesConfigAprobacionProps {
  visible: boolean;
  uid: string | null;
  usuarios: UsuarioSimpleConfig[];
}

export function SeccionVisiblesConfigAprobacion({
  visible,
  uid,
  usuarios,
}: SeccionVisiblesConfigAprobacionProps) {
  const { colors } = useTheme();
  const toast = useToast();
  const [idsVisibles, setIdsVisibles] = useState<string[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [verTodos, setVerTodos] = useState(false);

  useEffect(() => {
    if (!visible) return;
    let vivo = true;
    setCargando(true);
    supabase
      .from('feature_toggles')
      .select('extra_user_ids')
      .eq('key', 'compras_config_aprobacion_visibles')
      .maybeSingle()
      .then(({ data, error }) => {
        if (!vivo) return;
        setCargando(false);
        if (error) {
          toast.error('No se pudo cargar la lista de usuarios que ven el botón Aprobador: ' + error.message);
          return;
        }
        const arr = Array.isArray((data as { extra_user_ids?: string[] | null } | null)?.extra_user_ids)
          ? ((data as { extra_user_ids?: string[] }).extra_user_ids || [])
          : [];
        setIdsVisibles(arr);
      });
    return () => {
      vivo = false;
    };
  }, [visible]);

  const usuariosOrdenados = useMemo(
    () =>
      usuarios
        .filter((u) => u.id && u.id !== uid)
        .slice()
        .sort((a, b) => a.full_name.localeCompare(b.full_name, 'es')),
    [usuarios, uid],
  );

  const filtrados = useMemo(() => {
    const q = norm(busqueda);
    if (!q) return usuariosOrdenados;
    return usuariosOrdenados.filter((u) =>
      norm(`${u.full_name} ${u.username || ''} ${u.app_role_name || ''} ${u.role || ''}`).includes(q),
    );
  }, [usuariosOrdenados, busqueda]);

  const visiblesEnLista = verTodos || busqueda.trim().length > 0 ? filtrados : filtrados.slice(0, 12);

  if (!visible) return null;

  const toggleUsuario = (id: string) => {
    setIdsVisibles((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const guardar = async () => {
    setGuardando(true);
    try {
      const limpios = Array.from(new Set(idsVisibles.filter((x) => Boolean(x) && x !== uid)));
      const { data, error } = await supabase
        .from('feature_toggles')
        .upsert(
          {
            key: 'compras_config_aprobacion_visibles',
            enabled: true,
            extra_user_ids: limpios,
            updated_at: new Date().toISOString(),
            updated_by: uid,
          },
          { onConflict: 'key' },
        )
        .select('key');
      if (error) {
        toast.error('No se pudo guardar quiénes ven el botón Aprobador: ' + error.message);
        return;
      }
      if (!data || data.length === 0) {
        toast.error('La base de datos no autorizó guardar esta lista.');
        return;
      }
      setIdsVisibles(limpios);
      toast.success(
        limpios.length === 0
          ? 'Guardado: ahora solo tú (Anthony) ves el botón ⚙️ Aprobador.'
          : `Guardado: tú + ${limpios.length} usuario(s) pueden ver y usar el botón ⚙️ Aprobador.`,
      );
    } catch (e: unknown) {
      toast.error('Error al guardar: ' + (e instanceof Error ? e.message : String(e)));
    } finally {
      setGuardando(false);
    }
  };

  return (
    <View
      style={{
        marginTop: spacing.sm,
        marginBottom: spacing.sm,
        padding: spacing.sm,
        borderRadius: radius.md,
        borderWidth: 1.5,
        borderColor: colors.brand,
        backgroundColor: colors.surfaceAlt,
        gap: spacing.xs,
      }}
    >
      <Text style={{ fontSize: 12.5, fontWeight: '900', color: colors.brandText }}>
        👑 Quiénes pueden ver y usar el botón «⚙️ Aprobador» (solo Anthony)
      </Text>
      <Text style={{ fontSize: 11, color: colors.muted }}>
        Tú (Anthony Mansilla) siempre tienes acceso. Agrega o quita otros usuarios (ej. Angélica) para que puedan ver este botón y gestionar quién aprueba pagos.
      </Text>

      {cargando ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6 }}>
          <ActivityIndicator size="small" color={colors.brand} />
          <Text style={{ fontSize: 11.5, color: colors.muted }}>Cargando usuarios autorizados…</Text>
        </View>
      ) : (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            <View
              style={{
                paddingHorizontal: 10,
                paddingVertical: 5,
                borderRadius: radius.pill,
                backgroundColor: colors.brand + '22',
                borderWidth: 1,
                borderColor: colors.brand,
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: '800', color: colors.brandText }}>
                👑 Anthony Mansilla (siempre)
              </Text>
            </View>
            {idsVisibles.map((idSel) => {
              const u = usuarios.find((x) => x.id === idSel);
              const label = u?.full_name || idSel.slice(0, 8);
              return (
                <TouchableOpacity
                  key={idSel}
                  onPress={() => toggleUsuario(idSel)}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 5,
                    borderRadius: radius.pill,
                    backgroundColor: colors.infoSoftBg,
                    borderWidth: 1,
                    borderColor: colors.infoSoftBorder,
                  }}
                >
                  <Text style={{ fontSize: 11, fontWeight: '800', color: colors.infoSoftText }}>
                    👁️ {label} ✕
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <TextInput
            value={busqueda}
            onChangeText={setBusqueda}
            placeholder="🔍 Buscar usuario para dar o quitar acceso al botón…"
            placeholderTextColor={colors.muted}
            style={{
              backgroundColor: colors.surface,
              color: colors.text,
              borderRadius: radius.md,
              borderWidth: 1,
              borderColor: colors.border,
              paddingHorizontal: spacing.sm,
              paddingVertical: 7,
              fontSize: 12,
            }}
          />

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {visiblesEnLista.map((u) => {
              const sel = idsVisibles.includes(u.id);
              return (
                <TouchableOpacity
                  key={u.id}
                  onPress={() => toggleUsuario(u.id)}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 7,
                    borderRadius: radius.md,
                    borderWidth: 1,
                    borderColor: sel ? colors.brand : colors.border,
                    backgroundColor: sel ? colors.infoSoftBg : colors.surface,
                  }}
                >
                  <Text style={{ fontSize: 11.5, fontWeight: sel ? '800' : '600', color: colors.text }}>
                    {sel ? '☑ ' : '☐ '}
                    {u.full_name}
                    {u.app_role_name || u.role ? ` (${u.app_role_name || u.role})` : ''}
                  </Text>
                </TouchableOpacity>
              );
            })}
            {filtrados.length === 0 ? (
              <Text style={{ fontSize: 11.5, color: colors.muted }}>
                Sin usuarios que coincidan con «{busqueda}».
              </Text>
            ) : null}
          </View>

          {!busqueda.trim() && filtrados.length > 12 ? (
            <TouchableOpacity
              onPress={() => setVerTodos((v) => !v)}
              style={{ alignSelf: 'flex-start', paddingVertical: 4 }}
            >
              <Text style={{ fontSize: 11.5, fontWeight: '800', color: colors.brandText }}>
                {verTodos ? '▲ Ver menos usuarios' : `▼ Ver todos los usuarios (${filtrados.length})`}
              </Text>
            </TouchableOpacity>
          ) : null}

          <TouchableOpacity
            onPress={guardar}
            disabled={guardando}
            style={{
              marginTop: 4,
              backgroundColor: colors.brand,
              borderRadius: radius.md,
              paddingVertical: 9,
              alignItems: 'center',
              opacity: guardando ? 0.6 : 1,
            }}
          >
            <Text style={{ color: colors.brandContrast, fontWeight: '800', fontSize: 12.5 }}>
              {guardando ? 'Guardando…' : '💾 Guardar quiénes ven «⚙️ Aprobador»'}
            </Text>
          </TouchableOpacity>
        </>
      )}
    </View>
  );
}
