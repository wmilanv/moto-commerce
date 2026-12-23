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
        <Text style={styles.eyebrow}>MOTORSPORT STUDIO</Text>
        <Text style={styles.title}>Mi Garaje</Text>
        <Text style={styles.subtitle}>
          Selecciona una motocicleta para validar compatibilidad al explorar o escanear repuestos.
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
          <ActivityIndicator color="#C8F135" />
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
    backgroundColor: '#080A0D',
    paddingHorizontal: 16,
  },
  header: {
    paddingTop: 12,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.1)',
  },
  eyebrow: {
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 1.6,
    color: '#C8F135',
  },
  title: {
    marginTop: 4,
    fontSize: 26,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  subtitle: {
    marginTop: 6,
    fontSize: 13,
    lineHeight: 19,
    color: '#8B95A5',
  },
  banner: {
    marginTop: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(200,241,53,0.4)',
    backgroundColor: '#11151B',
    padding: 12,
  },
  bannerText: {
    fontSize: 12,
    color: '#C8F135',
  },
  retryButton: {
    marginTop: 8,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 10,
    backgroundColor: '#C8F135',
  },
  retryButtonText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#080A0D',
  },
  offlineHint: {
    marginTop: 10,
    fontSize: 12,
    color: '#8B95A5',
  },
  loadingBox: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listContent: {
    paddingVertical: 14,
    gap: 12,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: '#11151B',
    padding: 16,
  },
  cardActive: {
    borderColor: '#C8F135',
    backgroundColor: '#161C24',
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
    color: '#F8FAFC',
  },
  activeBadge: {
    borderRadius: 6,
    backgroundColor: '#C8F135',
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  activeBadgeText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#080A0D',
    letterSpacing: 0.8,
  },
  cardMeta: {
    marginTop: 6,
    fontSize: 13,
    color: '#94A3B8',
  },
});
