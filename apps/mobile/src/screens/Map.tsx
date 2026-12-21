import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import MapView, { Marker, Region } from 'react-native-maps';
import * as Location from 'expo-location';
import { get, isNetworkError } from '../lib/api';
import { kv } from '../lib/db';
import { Badge, Card } from '../components/ui';
import { colors, spacing } from '../theme';

interface StructurePin {
  id: string;
  name: string;
  code: string;
  type?: string;
  address?: string;
  latitude: number;
  longitude: number;
}

const LOME: Region = {
  latitude: 6.1319,
  longitude: 1.2228,
  latitudeDelta: 0.08,
  longitudeDelta: 0.08,
};

export default function MapScreen() {
  const mapRef = useRef<MapView>(null);
  const [region, setRegion] = useState<Region>(LOME);
  const [position, setPosition] = useState<{ latitude: number; longitude: number } | null>(null);
  const [structures, setStructures] = useState<StructurePin[]>([]);
  const [locStatus, setLocStatus] = useState<'pending' | 'granted' | 'denied'>('pending');
  const [offline, setOffline] = useState(false);
  const [loaded, setLoaded] = useState(false);

  // Position GPS en continu
  useEffect(() => {
    let sub: Location.LocationSubscription | null = null;
    (async () => {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setLocStatus('denied');
        return;
      }
      setLocStatus('granted');
      const last = await Location.getLastKnownPositionAsync();
      if (last) {
        setPosition({ latitude: last.coords.latitude, longitude: last.coords.longitude });
        setRegion((r) => ({ ...r, latitude: last.coords.latitude, longitude: last.coords.longitude }));
      }
      sub = await Location.watchPositionAsync(
        { accuracy: Location.Accuracy.Balanced, distanceInterval: 25, timeInterval: 10000 },
        (loc) => {
          const p = { latitude: loc.coords.latitude, longitude: loc.coords.longitude };
          setPosition(p);
          setRegion((r) => ({ ...r, latitude: p.latitude, longitude: p.longitude }));
        },
      );
    })();
    return () => sub?.remove();
  }, []);

  // Structures du périmètre ayant des coordonnées
  useEffect(() => {
    (async () => {
      try {
        const data = await get<StructurePin[]>('/org/structures');
        const withCoords = (data ?? []).filter(
          (s) => typeof s.latitude === 'number' && typeof s.longitude === 'number',
        );
        setStructures(withCoords);
        setOffline(false);
        kv.set('map_structures', JSON.stringify(withCoords));
        // Centrer sur la position si connue, sinon sur la structure la plus proche de Lomé
        if (withCoords.length && position) {
          mapRef.current?.fitToCoordinates(
            [...withCoords.map((s) => ({ latitude: s.latitude, longitude: s.longitude })), position],
            { edgePadding: { top: 60, right: 60, bottom: 60, left: 60 }, animated: true },
          );
        } else if (withCoords.length) {
          mapRef.current?.fitToCoordinates(
            withCoords.map((s) => ({ latitude: s.latitude, longitude: s.longitude })),
            { edgePadding: { top: 60, right: 60, bottom: 60, left: 60 }, animated: true },
          );
        }
      } catch (e) {
        if (isNetworkError(e)) {
          setOffline(true);
          try {
            const raw = kv.get('map_structures');
            if (raw) setStructures(JSON.parse(raw));
          } catch { /* cache illisible */ }
        }
      } finally {
        setLoaded(true);
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: colors.mistLight }}>
      <View style={{ padding: spacing.lg, paddingBottom: 0 }}>
        <Card>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing.sm }}>
            <Text style={{ fontSize: 15, fontWeight: '700', color: colors.navy, flex: 1 }}>Carte de ma zone</Text>
            {locStatus === 'granted' ? <Badge label="GPS actif" tone="success" /> : locStatus === 'denied' ? <Badge label="GPS refusé" tone="warning" /> : null}
            {offline && <Badge label="Hors ligne" tone="danger" />}
          </View>
          <Text style={{ fontSize: 12, color: colors.muted, marginTop: 4 }}>
            {structures.length} structure(s) géolocalisée(s) dans votre périmètre
            {position ? ` · position : ${position.latitude.toFixed(4)}, ${position.longitude.toFixed(4)}` : ''}
          </Text>
        </Card>
      </View>

      <View style={{ flex: 1, margin: spacing.lg, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}>
        {!loaded ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface }}>
            <ActivityIndicator color={colors.teal} size="large" />
            <Text style={{ color: colors.muted, marginTop: spacing.sm, fontSize: 13 }}>Chargement de la carte…</Text>
          </View>
        ) : (
          <MapView
            ref={mapRef}
            style={{ flex: 1 }}
            initialRegion={region}
            showsUserLocation={locStatus === 'granted'}
            showsMyLocationButton
            onRegionChangeComplete={setRegion}
          >
            {structures.map((s) => (
              <Marker
                key={s.id}
                coordinate={{ latitude: s.latitude, longitude: s.longitude }}
                title={s.name}
                description={`${s.code}${s.address ? ` · ${s.address}` : ''}`}
                pinColor={colors.teal}
              />
            ))}
          </MapView>
        )}
      </View>

      {locStatus === 'denied' && (
        <View style={{ paddingHorizontal: spacing.lg, paddingBottom: spacing.lg }}>
          <Card>
            <Text style={{ fontSize: 13, color: colors.warning }}>
              La localisation est désactivée — la carte affiche vos structures mais pas votre position.
              Autorisez la localisation dans les réglages pour vous repérer sur le terrain.
            </Text>
          </Card>
        </View>
      )}
    </View>
  );
}
