import { useEffect, useState } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { get, isNetworkError } from '../lib/api';
import { Badge, Button, Card, Input } from '../components/ui';
import { colors, spacing } from '../theme';

interface Beneficiary {
  id: string;
  immuniqId?: string;
  firstName?: string;
  lastName?: string;
  birthDate?: string;
  sex?: string;
  phone?: string;
  status?: string;
}

interface HouseholdMember {
  id: string;
  immuniqId?: string;
  firstName?: string;
  lastName?: string;
  birthDate?: string;
}

interface Household {
  key: string;
  label: string;
  memberCount: number;
  members: HouseholdMember[];
}

type Mode = 'person' | 'household';

const fmtBirth = (d?: string) => (d ? new Date(d).toLocaleDateString('fr-FR') : '');

export default function SearchScreen({ onSelect }: { onSelect: (id: string) => void }) {
  const [mode, setMode] = useState<Mode>('person');
  const [q, setQ] = useState('');
  const [results, setResults] = useState<Beneficiary[] | null>(null);
  const [households, setHouseholds] = useState<Household[] | null>(null);
  const [error, setError] = useState('');
  const [offline, setOffline] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadHouseholds = async () => {
    setBusy(true);
    setError('');
    setOffline(false);
    try {
      const data = await get<Household[]>('/beneficiaries/households');
      setHouseholds(data ?? []);
    } catch (e) {
      if (isNetworkError(e)) {
        setOffline(true);
        setHouseholds(null);
      } else {
        setError(e instanceof Error ? e.message : 'Erreur');
      }
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => {
    if (mode === 'household' && households === null) loadHouseholds();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  const search = async () => {
    if (mode === 'household') {
      await loadHouseholds();
      return;
    }
    if (q.trim().length < 2) return;
    setBusy(true);
    setError('');
    setOffline(false);
    try {
      const data = await get<Beneficiary[]>(`/beneficiaries?q=${encodeURIComponent(q.trim())}`);
      setResults(data);
    } catch (e) {
      if (isNetworkError(e)) {
        setOffline(true);
        setResults(null);
      } else {
        setError(e instanceof Error ? e.message : 'Erreur');
      }
    } finally {
      setBusy(false);
    }
  };

  // Filtre local des foyers par nom de représentant, membre ou IMQ-id
  const filteredHouseholds = (households ?? []).filter((h) => {
    if (mode !== 'household' || q.trim().length < 2) return true;
    const needle = q.trim().toLowerCase();
    return (
      h.label.toLowerCase().includes(needle) ||
      h.members.some(
        (m) =>
          m.lastName?.toLowerCase().includes(needle) ||
          m.firstName?.toLowerCase().includes(needle) ||
          m.immuniqId?.toLowerCase().includes(needle),
      )
    );
  });

  return (
    <View style={{ flex: 1, backgroundColor: colors.mistLight, padding: spacing.lg }}>
      {/* Bascule personnes / foyers */}
      <View style={styles.modeBar}>
        {(
          [
            { key: 'person', label: 'Personnes', icon: 'person-outline' },
            { key: 'household', label: 'Foyers', icon: 'home-outline' },
          ] as { key: Mode; label: string; icon: 'person-outline' | 'home-outline' }[]
        ).map((m) => (
          <TouchableOpacity
            key={m.key}
            style={[styles.modeBtn, mode === m.key && styles.modeBtnActive]}
            onPress={() => { setMode(m.key); setResults(null); }}
          >
            <Ionicons name={m.icon} size={15} color={mode === m.key ? '#fff' : colors.muted} />
            <Text style={[styles.modeText, mode === m.key && styles.modeTextActive]}>{m.label}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Card>
        <Input
          label={mode === 'person' ? 'Rechercher un bénéficiaire' : 'Filtrer les foyers'}
          value={q}
          onChangeText={setQ}
          placeholder={mode === 'person' ? 'IMQ-id, nom, prénom, téléphone…' : 'Nom du foyer, membre, IMQ-id…'}
          returnKeyType="search"
          onSubmitEditing={search}
        />
        <Button
          title={busy ? 'Chargement…' : mode === 'person' ? 'Rechercher' : 'Actualiser'}
          onPress={search}
          disabled={busy || (mode === 'person' && q.trim().length < 2)}
          loading={busy}
        />
        {offline && (
          <View style={{ marginTop: spacing.sm }}>
            <Badge label="Hors ligne — recherche impossible" tone="warning" />
          </View>
        )}
        {error ? <Text style={{ color: colors.danger, fontSize: 13, marginTop: spacing.sm }}>{error}</Text> : null}
      </Card>

      {mode === 'person' && results !== null && (
        <FlatList
          data={results}
          keyExtractor={(b) => b.id}
          contentContainerStyle={{ paddingBottom: 30 }}
          ListEmptyComponent={
            <Card><Text style={{ color: colors.muted, textAlign: 'center', fontSize: 13 }}>Aucun bénéficiaire trouvé.</Text></Card>
          }
          renderItem={({ item }) => (
            <TouchableOpacity onPress={() => onSelect(item.id)}>
              <Card>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 15, fontWeight: '600', color: colors.ink }}>
                      {item.lastName} {item.firstName}
                    </Text>
                    <Text style={{ fontSize: 11, color: colors.muted }}>
                      {item.immuniqId ?? item.id.slice(0, 8)}
                    </Text>
                  </View>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                    <Text style={{ fontSize: 12, color: colors.tealDark }}>Ouvrir</Text>
                    <Ionicons name="chevron-forward" size={14} color={colors.tealDark} />
                  </View>
                </View>
              </Card>
            </TouchableOpacity>
          )}
        />
      )}

      {mode === 'household' && households !== null && (
        <FlatList
          data={filteredHouseholds}
          keyExtractor={(h) => h.key}
          contentContainerStyle={{ paddingBottom: 30 }}
          ListEmptyComponent={
            <Card><Text style={{ color: colors.muted, textAlign: 'center', fontSize: 13 }}>Aucun foyer trouvé.</Text></Card>
          }
          renderItem={({ item: h }) => (
            <Card>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm, marginBottom: spacing.xs }}>
                <Ionicons name="home" size={18} color={colors.teal} />
                <Text style={{ fontSize: 15, fontWeight: '700', color: colors.navy, flex: 1 }}>{h.label}</Text>
                <Badge label={`${h.memberCount} membre${h.memberCount > 1 ? 's' : ''}`} tone={h.memberCount > 1 ? 'info' : 'neutral'} />
              </View>
              {h.members.map((m) => (
                <TouchableOpacity
                  key={m.id}
                  style={styles.memberRow}
                  onPress={() => onSelect(m.id)}
                  activeOpacity={0.7}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontSize: 14, fontWeight: '600', color: colors.ink }}>
                      {m.lastName} {m.firstName}
                    </Text>
                    <Text style={{ fontSize: 11, color: colors.muted }}>
                      {m.immuniqId ?? ''} {fmtBirth(m.birthDate) ? `· né(e) le ${fmtBirth(m.birthDate)}` : ''}
                    </Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={colors.muted} />
                </TouchableOpacity>
              ))}
            </Card>
          )}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  modeBar: {
    flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md,
    backgroundColor: colors.mist, borderRadius: 12, padding: 4,
  },
  modeBtn: {
    flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    gap: 6, paddingVertical: 9, borderRadius: 9,
  },
  modeBtnActive: { backgroundColor: colors.navy },
  modeText: { fontSize: 13, fontWeight: '600', color: colors.muted },
  modeTextActive: { color: '#fff' },
  memberRow: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 8,
    borderTopWidth: 1, borderTopColor: colors.mist, gap: spacing.sm,
  },
});
