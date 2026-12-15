// Visor interno de Vista Previa para Comprobantes, Facturas y Documentos (15-dic-2026).
// Abre imágenes y PDFs dentro de un Modal sobre la misma pantalla (igual que
// «Muestra Técnica / Foto de Referencia») y descarga mediante Blob sin navegar a
// la URL directa de Supabase Storage en una pestaña nueva.
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Linking, Modal, Platform, Text, TouchableOpacity, View } from 'react-native';
import { useTheme } from '../theme/ThemeContext';
import { radius, spacing } from '../theme';
import { construirNombreDescargaFoto } from '../lib/formatosAdjuntos';

export interface VisorDocumentoState {
  url: string;
  titulo?: string | null;
  tipo?: 'image' | 'pdf' | null;
}

function esPdfUrl(url: string, tipo?: 'image' | 'pdf' | null): boolean {
  if (tipo === 'pdf') return true;
  if (tipo === 'image') return false;
  return /\.pdf($|\?|#)/i.test(url);
}

export function VisorDocumentoModal({
  doc,
  onClose,
}: {
  doc: VisorDocumentoState | null;
  onClose: () => void;
}) {
  const { colors } = useTheme();
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [cargandoBlob, setCargandoBlob] = useState(false);
  const [descargando, setDescargando] = useState(false);

  const esPdf = doc ? esPdfUrl(doc.url, doc.tipo) : false;

  // En web, para PDFs cargamos un blob: local para que el iframe muestre el PDF
  // embebido sin exponer ni navegar a la URL cruda del servidor en otra pestaña.
  useEffect(() => {
    let cancelado = false;
    let creado: string | null = null;
    setBlobUrl(null);
    if (!doc || !esPdf || Platform.OS !== 'web') {
      setCargandoBlob(false);
      return;
    }
    setCargandoBlob(true);
    fetch(doc.url)
      .then((res) => {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.blob();
      })
      .then((blob) => {
        if (cancelado) return;
        creado = URL.createObjectURL(blob);
        setBlobUrl(creado);
      })
      .catch(() => {
        if (!cancelado) setBlobUrl(null);
      })
      .finally(() => {
        if (!cancelado) setCargandoBlob(false);
      });
    return () => {
      cancelado = true;
      if (creado) {
        try { URL.revokeObjectURL(creado); } catch {}
      }
    };
  }, [doc?.url, esPdf]);

  if (!doc) return null;

  const tituloLimpio = (doc.titulo || (esPdf ? 'Documento PDF' : 'Comprobante / Soporte')).trim();

  const descargar = async () => {
    if (descargando) return;
    setDescargando(true);
    try {
      const baseName = tituloLimpio.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 48) || 'comprobante';
      const filename = esPdf
        ? `${baseName}.pdf`
        : construirNombreDescargaFoto(baseName, doc.url);

      if (Platform.OS === 'web') {
        const res = await fetch(doc.url);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const blob = await res.blob();
        const urlObj = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = urlObj;
        a.download = filename;
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        setTimeout(() => {
          try { a.remove(); } catch {}
          try { URL.revokeObjectURL(urlObj); } catch {}
        }, 10000);
        return;
      }
      await Linking.openURL(doc.url);
    } catch {
      // Silencioso en caso de bloqueo CORS/red
    } finally {
      setDescargando(false);
    }
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <View
        style={{
          flex: 1,
          backgroundColor: 'rgba(0,0,0,0.85)',
          justifyContent: 'center',
          alignItems: 'center',
          padding: spacing.md,
        }}
      >
        <View
          style={{
            width: '100%',
            maxWidth: 680,
            backgroundColor: colors.surface,
            borderRadius: radius.lg,
            padding: spacing.md,
            gap: spacing.sm,
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <Text style={{ fontWeight: '800', color: colors.text, fontSize: 14, flex: 1 }} numberOfLines={2}>
              {esPdf ? '📄' : '🖼️'} {tituloLimpio}
            </Text>
            <TouchableOpacity onPress={onClose} style={{ paddingHorizontal: 6, paddingVertical: 2 }}>
              <Text style={{ color: colors.muted, fontWeight: '800', fontSize: 18 }}>✕</Text>
            </TouchableOpacity>
          </View>

          {esPdf ? (
            Platform.OS === 'web' ? (
              cargandoBlob ? (
                <View style={{ height: 420, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0F172A', borderRadius: radius.md, gap: 8 }}>
                  <ActivityIndicator color={colors.brand} size="large" />
                  <Text style={{ color: '#CBD5E1', fontSize: 12 }}>Cargando vista previa del PDF…</Text>
                </View>
              ) : blobUrl ? (
                <View style={{ height: 460, borderRadius: radius.md, overflow: 'hidden', backgroundColor: '#0F172A' }}>
                  {React.createElement('iframe', {
                    src: blobUrl,
                    title: tituloLimpio,
                    style: { width: '100%', height: '100%', border: 'none' },
                  })}
                </View>
              ) : (
                <View style={{ height: 180, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0F172A', borderRadius: radius.md, padding: spacing.md }}>
                  <Text style={{ color: '#CBD5E1', fontSize: 13, textAlign: 'center' }}>
                    No se pudo renderizar el PDF aquí. Toca «⬇️ Descargar» para guardarlo y abrirlo.
                  </Text>
                </View>
              )
            ) : (
              <View style={{ height: 180, justifyContent: 'center', alignItems: 'center', backgroundColor: '#0F172A', borderRadius: radius.md, padding: spacing.md }}>
                <Text style={{ color: '#CBD5E1', fontSize: 13, textAlign: 'center' }}>
                  Toca «⬇️ Descargar» para abrir el documento PDF.
                </Text>
              </View>
            )
          ) : (
            <Image
              source={{ uri: doc.url }}
              style={{
                width: '100%',
                height: 440,
                borderRadius: radius.md,
                resizeMode: 'contain',
                backgroundColor: '#0F172A',
              }}
            />
          )}

          <Text style={{ color: colors.muted, fontSize: 11, textAlign: 'center' }}>
            💡 Vista previa interna · Toca «⬇️ Descargar» para guardar el archivo en tu equipo.
          </Text>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
            <TouchableOpacity
              onPress={onClose}
              style={{
                flex: 1,
                minWidth: 100,
                borderWidth: 1,
                borderColor: colors.border,
                paddingVertical: 10,
                borderRadius: radius.md,
                alignItems: 'center',
              }}
            >
              <Text style={{ color: colors.text, fontWeight: '700' }}>Cerrar</Text>
            </TouchableOpacity>
            <TouchableOpacity
              disabled={descargando}
              onPress={descargar}
              style={{
                flex: 1.5,
                minWidth: 140,
                backgroundColor: colors.brand,
                paddingVertical: 10,
                borderRadius: radius.md,
                alignItems: 'center',
                opacity: descargando ? 0.6 : 1,
              }}
            >
              <Text style={{ color: colors.brandContrast, fontWeight: '800' }}>
                {descargando ? '⏳ Descargando…' : '⬇️ Descargar'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
}
