import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { fetchProductByBarcode, ScannedProduct } from '../../src/lib/mobile-api';
import { useMobileGarageStore } from '../../src/stores/useMobileGarageStore';

export default function BarcodeScannerScreen() {
  const [permission, requestPermission] = useCameraPermissions();
  const [scanned, setScanned] = useState(false);
  const [loading, setLoading] = useState(false);
  const [product, setProduct] = useState<ScannedProduct | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const { bikes, activeId } = useMobileGarageStore();
  const activeBike = useMemo(
    () => bikes.find((bike) => bike.id === activeId) ?? bikes[0],
    [bikes, activeId],
  );

  const isCompatibleWithActiveBike = useMemo(() => {
    if (!product || !activeBike) return false;
    const compatList = product.compatibilities ?? [];
    return compatList.some((comp) => {
      const modelMatch =
        comp.motorcycleModel?.id === activeBike.modelId ||
        comp.motorcycleModel?.name.toLowerCase().includes(activeBike.model.toLowerCase());
      if (!modelMatch) return false;
      const yearOk =
        activeBike.year >= comp.yearFrom &&
        (comp.yearTo === null || activeBike.year <= comp.yearTo);
      return yearOk;
    });
  }, [product, activeBike]);

  if (!permission) {
    return <View style={styles.permissionFallback} />;
  }

  if (!permission.granted) {
    return (
      <SafeAreaView style={styles.permissionContainer} edges={['bottom']}>
        <Text style={styles.permissionTitle}>Acceso a cámara requerido</Text>
        <Text style={styles.permissionBody}>
          Necesitamos acceso a la cámara para escanear códigos de barras y etiquetas OEM de repuestos.
        </Text>
        <TouchableOpacity
          onPress={requestPermission}
          accessibilityRole="button"
          accessibilityLabel="Habilitar cámara"
          style={styles.primaryButton}
        >
          <Text style={styles.primaryButtonText}>Habilitar Cámara</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const handleBarCodeScanned = async ({ data }: { data: string }) => {
    if (scanned || loading) return;
    setScanned(true);
    setLoading(true);
    setErrorMsg(null);

    try {
      const item = await fetchProductByBarcode(data);
      setProduct(item);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Error consultando el código.');
    } finally {
      setLoading(false);
    }
  };

  const formattedPrice = product
    ? Number(product.price).toLocaleString('es-CO', {
        style: 'currency',
        currency: 'COP',
        maximumFractionDigits: 0,
      })
    : '';

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      {activeBike && (
        <View style={styles.activeBikeStrip}>
          <Text style={styles.activeBikeText}>
            Moto activa: {activeBike.brand} {activeBike.model} ({activeBike.year})
          </Text>
        </View>
      )}

      <View style={styles.cameraBox}>
        <CameraView
          style={StyleSheet.absoluteFill}
          barcodeScannerSettings={{
            barcodeTypes: ['ean13', 'ean8', 'upc_a', 'code128', 'qr'],
          }}
          onBarcodeScanned={scanned ? undefined : handleBarCodeScanned}
        />

        <View style={styles.cameraOverlay}>
          <View style={styles.reticle} />
          <Text style={styles.cameraHint}>
            Apunta al código de barras o SKU del repuesto
          </Text>
        </View>
      </View>

      <View style={styles.sheet}>
        {loading && <ActivityIndicator color="#C8F135" />}

        {errorMsg && (
          <View>
            <Text style={styles.errorText}>{errorMsg}</Text>
            <TouchableOpacity
              onPress={() => {
                setScanned(false);
                setErrorMsg(null);
              }}
              accessibilityRole="button"
              style={styles.secondaryButton}
            >
              <Text style={styles.secondaryButtonText}>Escanear de nuevo</Text>
            </TouchableOpacity>
          </View>
        )}

        {product && (
          <View>
            <View style={styles.badgeRow}>
              <View style={styles.originBadge}>
                <Text style={styles.originBadgeText}>
                  {product.partOrigin ?? product.type}
                </Text>
              </View>
              {isCompatibleWithActiveBike && (
                <View style={styles.compatBadge}>
                  <Text style={styles.compatBadgeText}>Compatible con tu moto</Text>
                </View>
              )}
            </View>

            <Text style={styles.productTitle}>{product.name}</Text>
            <Text style={styles.productMeta}>
              SKU: {product.sku}
              {product.oemCode ? ` · OEM: ${product.oemCode}` : ''}
            </Text>

            <View style={styles.priceRow}>
              <Text style={styles.priceText}>{formattedPrice}</Text>
              <Text style={styles.stockText}>Stock: {product.stock} und.</Text>
            </View>

            <TouchableOpacity
              onPress={() => {
                setScanned(false);
                setProduct(null);
              }}
              accessibilityRole="button"
              style={styles.primaryButton}
            >
              <Text style={styles.primaryButtonText}>Escanear otro producto</Text>
            </TouchableOpacity>
          </View>
        )}

        {!loading && !errorMsg && !product && (
          <Text style={styles.idleText}>
            Listo para leer código EAN, UPC o SKU del catálogo.
          </Text>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  permissionFallback: {
    flex: 1,
    backgroundColor: '#080A0D',
  },
  permissionContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#080A0D',
    paddingHorizontal: 24,
  },
  permissionTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#F8FAFC',
    textAlign: 'center',
  },
  permissionBody: {
    marginTop: 8,
    marginBottom: 20,
    fontSize: 14,
    lineHeight: 20,
    color: '#8B95A5',
    textAlign: 'center',
  },
  container: {
    flex: 1,
    backgroundColor: '#080A0D',
  },
  activeBikeStrip: {
    backgroundColor: '#11151B',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  activeBikeText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#C8F135',
  },
  cameraBox: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
  },
  cameraOverlay: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(8, 10, 13, 0.35)',
  },
  reticle: {
    height: 190,
    width: 270,
    borderRadius: 16,
    borderWidth: 2,
    borderColor: '#C8F135',
    backgroundColor: 'transparent',
  },
  cameraHint: {
    marginTop: 14,
    fontSize: 12,
    fontWeight: '600',
    color: '#F8FAFC',
  },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.12)',
    backgroundColor: '#11151B',
    padding: 20,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 8,
  },
  originBadge: {
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    backgroundColor: '#080A0D',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  originBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#CBD5E1',
  },
  compatBadge: {
    borderRadius: 6,
    backgroundColor: '#C8F135',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  compatBadgeText: {
    fontSize: 11,
    fontWeight: '800',
    color: '#080A0D',
  },
  productTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  productMeta: {
    marginTop: 4,
    fontSize: 12,
    color: '#8B95A5',
  },
  priceRow: {
    marginTop: 12,
    marginBottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  priceText: {
    fontSize: 20,
    fontWeight: '700',
    color: '#C8F135',
  },
  stockText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94A3B8',
  },
  primaryButton: {
    minHeight: 46,
    borderRadius: 12,
    backgroundColor: '#C8F135',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  primaryButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#080A0D',
  },
  secondaryButton: {
    marginTop: 12,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#C8F135',
    backgroundColor: '#080A0D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryButtonText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#C8F135',
  },
  errorText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#C8F135',
  },
  idleText: {
    fontSize: 13,
    color: '#8B95A5',
    textAlign: 'center',
  },
});
