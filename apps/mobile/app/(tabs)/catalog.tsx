import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  fetchMobileCompatibleParts,
  fetchMobileFeaturedCatalog,
  MobileCatalogItem,
} from '../../src/lib/mobile-api';
import { useMobileGarageStore } from '../../src/stores/useMobileGarageStore';

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function CatalogScreen() {
  const { bikes, activeId } = useMobileGarageStore();
  const activeBike = useMemo(
    () => bikes.find((b) => b.id === activeId) ?? bikes[0],
    [bikes, activeId],
  );

  const [query, setQuery] = useState('');
  const [onlyCompatible, setOnlyCompatible] = useState(false);
  const [items, setItems] = useState<MobileCatalogItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadCatalog = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const hasSearch = query.trim().length > 0;
      if (hasSearch || onlyCompatible) {
        const modelId =
          onlyCompatible && activeBike && UUID_REGEX.test(activeBike.modelId)
            ? activeBike.modelId
            : undefined;
        const data = await fetchMobileCompatibleParts({
          modelId,
          year: modelId ? activeBike?.year : undefined,
          query,
        });
        setItems(data);
      } else {
        const data = await fetchMobileFeaturedCatalog();
        setItems(data);
      }
    } catch (err: unknown) {
      setErrorMsg(
        err instanceof Error ? err.message : 'No fue posible cargar el catalogo.',
      );
    } finally {
      setLoading(false);
    }
  }, [query, onlyCompatible, activeBike]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadCatalog();
    }, 250);
    return () => clearTimeout(timer);
  }, [loadCatalog]);

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>VITRINA TÉCNICA</Text>
        <Text style={styles.title}>Catálogo</Text>

        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Buscar por nombre, SKU u OEM..."
          placeholderTextColor="#647080"
          style={styles.searchInput}
          accessibilityLabel="Buscar repuestos o motos"
        />

        <TouchableOpacity
          onPress={() => setOnlyCompatible((v) => !v)}
          accessibilityRole="switch"
          accessibilityState={{ checked: onlyCompatible }}
          style={[styles.toggleBtn, onlyCompatible && styles.toggleBtnActive]}
        >
          <Text
            style={[styles.toggleText, onlyCompatible && styles.toggleTextActive]}
          >
            {onlyCompatible
              ? `Solo compatibles · ${activeBike?.model ?? 'Mi moto'}`
              : 'Filtrar solo compatibles con mi moto'}
          </Text>
        </TouchableOpacity>
      </View>

      {errorMsg && (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{errorMsg}</Text>
        </View>
      )}

      {loading && items.length === 0 ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator color="#C8F135" />
        </View>
      ) : (
        <FlatList
          data={items}
          keyExtractor={(item) => item.id}
          refreshing={loading}
          onRefresh={() => void loadCatalog()}
          contentContainerStyle={styles.listContent}
          ListEmptyComponent={
            <Text style={styles.emptyText}>
              Sin resultados para los filtros actuales.
            </Text>
          }
          renderItem={({ item }) => (
            <View style={styles.card}>
              <View style={styles.badgeRow}>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {item.type === 'MOTORCYCLE'
                      ? 'MOTO'
                      : item.partOrigin ?? 'REPUESTO'}
                  </Text>
                </View>
                <Text style={styles.skuText}>{item.sku}</Text>
              </View>
              <Text style={styles.cardTitle}>{item.name}</Text>
              <View style={styles.priceRow}>
                <Text style={styles.priceText}>
                  {Number(item.price).toLocaleString('es-CO', {
                    style: 'currency',
                    currency: 'COP',
                    maximumFractionDigits: 0,
                  })}
                </Text>
                <Text style={styles.stockText}>Stock: {item.stock}</Text>
              </View>
            </View>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#080A0D', paddingHorizontal: 16 },
  header: {
    paddingTop: 12,
    paddingBottom: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
    gap: 10,
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.6,
    color: '#C8F135',
  },
  title: { fontSize: 26, fontWeight: '700', color: '#F8FAFC' },
  searchInput: {
    minHeight: 46,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    backgroundColor: '#11151B',
    paddingHorizontal: 14,
    color: '#F8FAFC',
    fontSize: 14,
  },
  toggleBtn: {
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.15)',
    backgroundColor: '#11151B',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  toggleBtnActive: {
    backgroundColor: '#C8F135',
    borderColor: '#C8F135',
  },
  toggleText: { fontSize: 12, fontWeight: '700', color: '#CBD5E1' },
  toggleTextActive: { color: '#080A0D' },
  errorBox: {
    marginTop: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(200,241,53,0.4)',
    backgroundColor: '#11151B',
    padding: 12,
  },
  errorText: { color: '#C8F135', fontSize: 12 },
  loadingBox: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  listContent: { paddingVertical: 14, gap: 12 },
  emptyText: {
    marginTop: 32,
    textAlign: 'center',
    color: '#8B95A5',
    fontSize: 13,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: '#11151B',
    padding: 16,
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  badge: {
    borderRadius: 6,
    backgroundColor: '#C8F135',
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  badgeText: { fontSize: 10, fontWeight: '800', color: '#080A0D' },
  skuText: { fontSize: 11, color: '#8B95A5', fontWeight: '600' },
  cardTitle: { fontSize: 15, fontWeight: '700', color: '#F8FAFC' },
  priceRow: {
    marginTop: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  priceText: { fontSize: 17, fontWeight: '700', color: '#C8F135' },
  stockText: { fontSize: 12, color: '#94A3B8' },
});
