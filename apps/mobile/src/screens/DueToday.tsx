import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { get, isNetworkError } from '../lib/api';
import { kv } from '../lib/db';
import { Badge, Card, SectionTitle } from '../components/ui';
import { colors, spacing } from '../theme';

export interface DueItem {
  beneficiaryId: string;
  immuniqId?: string;
  firstName?: string;
  lastName?: string;
  birthDate?: string;
  vaccineId: string;
  vaccineName?: string;
  doseNumber: number;
  status: 'due' | 'overdue' | string;
  eligibleAt?: string;
}

const CACHE_KEY = 'due_today_cache';
const fmtDate = (d?: string) => (d ? new Date(d).toLocaleDateString('fr-FR') : '—');

export default function DueTodayScreen({ onSelect }: { onSelect: (id: string) => void }) {
  const [items, setItems] = useState<DueItem[]>([]);
  const [offline, setOffline] = useState(false);
  const [cachedAt, setCachedAt] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const data = await get<DueItem[]>('/records/due-today');
      setItems(data ?? []);
      setOffline(false);
      setCachedAt(null);
      kv.set(CACHE_KEY, JSON.stringify({ at: new Date().toISOString(), items: data ?? [] }));
    } catch (e) {
      if (isNetworkError(e)) {
        setOffline(true);
        try {
          const raw = kv.get(CACHE_KEY);
          if (raw) {
            const c = JSON.parse(raw);
            setItems(c.items ?? []);
            setCachedAt(c.at ?? null);
          }
        } catch { /* cache illisible */ }
      }
    } finally {
      setLoaded(true);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const overdue = items.filter((i) => i.status === 'overdue');
  const due = items.filter((i) => i.status !== 'overdue');

  const row = (item: DueItem) => (
    <TouchableOpacity key={`${item.beneficiaryId}-${item.vaccineId}-${item.doseNumber}`} onPress={() => onSelect(item.beneficiaryId)} activeOpacity={0.7}>
      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={styles.name}>
            {item.lastName} {item.firstName}
          </Text>
          <Text style={styles.sub}>
            {item.vaccineName ?? 'Vaccin'} · dose {item.doseNumber} · IMQ {item.immuniqId ?? '—'}
          </Text>
          <Text style={styles.sub}>Éligible depuis le {fmtDate(item.eligibleAt)}</Text>
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.muted} />
      </View>
    </TouchableOpacity>
  );

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.mistLight }}
      contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} tintColor={colors.teal} />}
    >
      <View style={styles.header}>
        <Ionicons name="calendar-clear-outline" size={22} color={colors.teal} />
        <View style={{ flex: 1 }}>
          <Text style={styles.title}>À vacciner</Text>
          <Text style={styles.sub}>
            {loaded ? `${items.length} dose(s) à faire ou en retard` : 'Chargement…'}
            {offline && cachedAt ? ` · données du ${new Date(cachedAt).toLocaleString('fr-FR')}` : ''}
          </Text>
        </View>
        {offline && <Badge label="Hors ligne" tone="danger" />}
      </View>

      {loaded && items.length === 0 && !offline && (
        <Card>
          <View style={{ alignItems: 'center', paddingVertical: spacing.md }}>
            <Ionicons name="checkmark-circle-outline" size={40} color={colors.success} />
            <Text style={{ color: colors.muted, fontSize: 13, marginTop: spacing.sm, textAlign: 'center' }}>
              Aucune dose à faire dans votre périmètre.{'\n'}Tout est à jour.
            </Text>
          </View>
        </Card>
      )}

      {overdue.length > 0 && (
        <>
          <SectionTitle>En retard ({overdue.length})</SectionTitle>
          <Card>{overdue.map(row)}</Card>
        </>
      )}
      {due.length > 0 && (
        <>
          <SectionTitle>À faire ({due.length})</SectionTitle>
          <Card>{due.map(row)}</Card>
        </>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.lg },
  title: { fontSize: 18, fontWeight: '700', color: colors.navy },
  sub: { fontSize: 12, color: colors.muted },
  row: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 10,
    borderBottomWidth: 1, borderBottomColor: colors.mist, gap: spacing.sm,
  },
  name: { fontSize: 14, fontWeight: '600', color: colors.ink },
});
