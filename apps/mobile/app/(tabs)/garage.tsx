import React, { useEffect } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMobileGarageStore } from '../../src/stores/useMobileGarageStore';

export default function GarageScreen() {
  const {
    bikes,
    activeId,
    loading,
    error,
    usingOfflineFallback,
    setActiveBike,
    loadModels,
  } = useMobileGarageStore();

  useEffect(() => {
    loadModels();
  }, [loadModels]);

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <View style={styles.header}>
        <Text style={styles.eyebrow}>GARAGE TÉCNICO</Text>
        <Text style={styles.title}>Mi Garaje</Text>
        <Text style={styles.subtitle}>
          Selecciona una motocicleta para validar compatibilidad al escanear repuestos.
        </Text>
      </View>

      {error && (
        <View style={styles.banner} accessibilityRole="alert">
          <Text style={styles.bannerText}>{error}</Text>
          <TouchableOpacity
            onPress={loadModels}
            accessibilityRole="button"
            accessibilityLabel="Reintentar carga de modelos"
            style={styles.retryButton}
          >
            <Text style={styles.retryButtonText}>Reintentar</Text>
          </TouchableOpacity>
        </View>
      )}

      {usingOfflineFallback && !error && !loading && (
        <Text style={styles.offlineHint}>Mostrando catálogo base local</Text>
      )}

      {loading && bikes.length === 0 ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator color="#C85A17" />
        </View>
      ) : (
        <FlatList
          data={bikes}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshing={loading}
          onRefresh={loadModels}
          renderItem={({ item }) => {
            const isSelected = item.id === activeId;
            return (
              <TouchableOpacity
                onPress={() => setActiveBike(item.id)}
                accessibilityRole="button"
                accessibilityState={{ selected: isSelected }}
                accessibilityLabel={`${item.brand} ${item.model} modelo ${item.year}`}
                style={[styles.card, isSelected && styles.cardActive]}
              >
                <View style={styles.cardHeader}>
                  <Text style={styles.cardTitle}>
                    {item.brand} {item.model} ({item.year})
                  </Text>
                  {isSelected && (
                    <View style={styles.activeBadge}>
                      <Text style={styles.activeBadgeText}>ACTIVA</Text>
                    </View>
                  )}
                </View>
                <Text style={styles.cardMeta}>Cilindraje: {item.displacement} cc</Text>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F6F5F1',
    paddingHorizontal: 16,
  },
  header: {
    paddingTop: 12,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#E3DFD7',
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.4,
    color: '#C85A17',
  },
  title: {
    marginTop: 4,
    fontSize: 26,
    fontWeight: '700',
    color: '#14171A',
  },
  subtitle: {
    marginTop: 6,
    fontSize: 14,
    lineHeight: 20,
    color: '#4F565E',
  },
  banner: {
    marginTop: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#C85A17',
    backgroundColor: '#FFFFFF',
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  bannerText: {
    flex: 1,
    fontSize: 12,
    color: '#14171A',
  },
  retryButton: {
    minHeight: 40,
    justifyContent: 'center',
    borderRadius: 8,
    backgroundColor: '#C85A17',
    paddingHorizontal: 12,
  },
  retryButtonText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#14171A',
  },
  offlineHint: {
    marginTop: 10,
    fontSize: 12,
    color: '#596068',
  },
  loadingBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingVertical: 16,
    gap: 12,
  },
  card: {
    minHeight: 72,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E3DFD7',
    backgroundColor: '#FFFFFF',
    padding: 16,
  },
  cardActive: {
    borderColor: '#C85A17',
    borderWidth: 1.5,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  cardTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: '700',
    color: '#14171A',
  },
  activeBadge: {
    borderRadius: 999,
    backgroundColor: '#F6E7DD',
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  activeBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#14171A',
  },
  cardMeta: {
    marginTop: 6,
    fontSize: 13,
    color: '#596068',
  },
});
