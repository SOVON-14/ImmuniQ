import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { get, isNetworkError } from '../lib/api';
import { kv } from '../lib/db';
import { Badge, Card } from '../components/ui';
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

interface HouseholdMember {
  id: string;
  immuniqId?: string;
  firstName?: string;
  lastName?: string;
}

interface Household {
  key: string;
  label: string;
  memberCount: number;
  members: HouseholdMember[];
}

const CACHE_KEY = 'due_today_cache';
const TOUR_KEY = `tour_done_${new Date().toISOString().slice(0, 10)}`;
const fmtDate = (d?: string) => (d ? new Date(d).toLocaleDateString('fr-FR') : '—');

function loadTourDone(): Set<string> {
  try {
    const raw = kv.get(TOUR_KEY);
    return new Set(raw ? (JSON.parse(raw) as string[]) : []);
  } catch {
    return new Set();
  }
}

interface HhGroup {
  key: string;
  label: string;
  memberCount: number;
  items: DueItem[];
  overdueCount: number;
}

export default function DueTodayScreen({ onSelect }: { onSelect: (id: string) => void }) {
  const [items, setItems] = useState<DueItem[]>([]);
  const [offline, setOffline] = useState(false);
  const [cachedAt, setCachedAt] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [householdData, setHouseholdData] = useState<Household[]>([]);
  const [tourDone, setTourDone] = useState<Set<string>>(loadTourDone);

  const toggleFoyer = (key: string) => {
    setTourDone((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key); else next.add(key);
      kv.set(TOUR_KEY, JSON.stringify([...next]));
      return next;
    });
  };

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const [data, households] = await Promise.all([
        get<DueItem[]>('/records/due-today'),
        get<Household[]>('/beneficiaries/households').catch(() => [] as Household[]),
      ]);
      setItems(data ?? []);
      setOffline(false);
      setCachedAt(null);
      kv.set(CACHE_KEY, JSON.stringify({ at: new Date().toISOString(), items: data ?? [], households: households ?? [] }));
      // Regroupement côté rendu via households
      setHouseholdData(households ?? []);
    } catch (e) {
      if (isNetworkError(e)) {
        setOffline(true);
        try {
          const raw = kv.get(CACHE_KEY);
          if (raw) {
            const c = JSON.parse(raw);
            setItems(c.items ?? []);
            setHouseholdData(c.households ?? []);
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

  // Index bénéficiaire → foyer
  const hhByBeneficiary = new Map<string, Household>();
  for (const h of householdData) {
    for (const m of h.members) hhByBeneficiary.set(m.id, h);
  }

  // Regroupe les doses par foyer
  const groups = new Map<string, HhGroup>();
  for (const it of items) {
    const hh = hhByBeneficiary.get(it.beneficiaryId);
    const key = hh?.key ?? `solo:${it.beneficiaryId}`;
    const g = groups.get(key) ?? {
      key,
      label: hh?.label ?? `${it.lastName} ${it.firstName}`,
      memberCount: hh?.memberCount ?? 1,
      items: [],
      overdueCount: 0,
    };
    g.items.push(it);
    if (it.status === 'overdue') g.overdueCount++;
    groups.set(key, g);
  }
  const sorted = [...groups.values()].sort(
    (a, b) => b.overdueCount - a.overdueCount || b.items.length - a.items.length || a.label.localeCompare(b.label, 'fr'),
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
            {loaded ? `${items.length} dose(s) · ${sorted.length} foyer(s)` : 'Chargement…'}
            {loaded && sorted.length > 0 ? ` · ${tourDone.size}/${sorted.length} foyers faits` : ''}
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

      {sorted.map((g) => {
        const done = tourDone.has(g.key);
        return (
        <Card key={g.key}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs }}>
            <Ionicons name="home" size={16} color={colors.teal} />
            <Text style={{ fontSize: 14, fontWeight: '700', color: colors.navy, flex: 1 }} numberOfLines={1}>
              {g.label}
            </Text>
            {g.memberCount > 1 && <Badge label={`${g.memberCount} membres`} tone="info" />}
            {g.overdueCount > 0 && <Badge label={`${g.overdueCount} en retard`} tone="danger" />}
            <TouchableOpacity onPress={() => toggleFoyer(g.key)} hitSlop={8} accessibilityLabel={done ? 'Marquer à faire' : 'Marquer fait'}>
              <Ionicons
                name={done ? 'checkbox' : 'square-outline'}
                size={22}
                color={done ? colors.success : colors.muted}
              />
            </TouchableOpacity>
          </View>
          {done && (
            <Text style={{ fontSize: 11, color: colors.success, fontWeight: '600', marginBottom: spacing.xs }}>
              ✓ Tournée effectuée
            </Text>
          )}
          {g.items.map((it) => (
            <TouchableOpacity
              key={`${it.beneficiaryId}-${it.vaccineId}-${it.doseNumber}`}
              onPress={() => onSelect(it.beneficiaryId)}
              activeOpacity={0.7}
            >
              <View style={styles.row}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.name}>
                    {g.memberCount > 1 ? `${it.lastName} ${it.firstName}` : '—'}
                  </Text>
                  <Text style={styles.rowSub}>
                    {it.vaccineName ?? 'Vaccin'} · dose {it.doseNumber} · IMQ {it.immuniqId ?? '—'}
                  </Text>
                  <Text style={styles.rowSub}>Éligible depuis le {fmtDate(it.eligibleAt)}</Text>
                </View>
                <Badge label={it.status === 'overdue' ? 'En retard' : 'À faire'} tone={it.status === 'overdue' ? 'danger' : 'warning'} />
                <Ionicons name="chevron-forward" size={16} color={colors.muted} />
              </View>
            </TouchableOpacity>
          ))}
        </Card>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.lg },
  title: { fontSize: 18, fontWeight: '700', color: colors.navy },
  sub: { fontSize: 12, color: colors.muted },
  row: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 10,
    borderTopWidth: 1, borderTopColor: colors.mist, gap: spacing.sm,
  },
  name: { fontSize: 14, fontWeight: '600', color: colors.ink },
  rowSub: { fontSize: 11, color: colors.muted },
});
