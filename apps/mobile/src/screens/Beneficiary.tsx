import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { get, isNetworkError, patch, post } from '../lib/api';
import { pendingOps } from '../lib/db';
import { opId } from '../lib/sync';
import { Badge, Button, Card, Field, Input, SectionTitle } from '../components/ui';
import { colors, radius, spacing } from '../theme';

interface Beneficiary {
  id: string;
  immuniqId?: string;
  firstName?: string;
  lastName?: string;
  birthDate?: string;
  sex?: string;
  phone?: string;
  commune?: string;
  address?: string;
}

interface Act {
  id: string;
  doseNumber?: number;
  status?: string;
  administeredAt?: string;
  vaccine?: { name?: string };
  vaccineId?: string;
  product?: { name?: string };
  productId?: string;
  lotNumber?: string;
  site?: string;
}

interface ScheduleDose {
  rule: { doseNumber: number; contraindicationFlags?: Record<string, unknown> | null };
  status: 'completed' | 'due' | 'upcoming' | 'overdue' | 'unknown_age';
  eligibleAt?: string;
  deadlineAt?: string;
}
interface ScheduleVaccine {
  vaccine: { id: string; name?: string };
  doses: ScheduleDose[];
  status: string;
}

const DOSE_TONE: Record<string, 'success' | 'info' | 'warning' | 'danger' | 'neutral'> = {
  completed: 'success', due: 'warning', upcoming: 'info', overdue: 'danger', unknown_age: 'neutral',
};
const DOSE_LABEL: Record<string, string> = {
  completed: 'Administrée', due: 'À faire', upcoming: 'À venir', overdue: 'En retard', unknown_age: 'Âge inconnu',
};
const ACT_TONE: Record<string, 'success' | 'warning' | 'danger' | 'info' | 'neutral'> = {
  administered: 'success', not_performed: 'warning', cancelled: 'danger', planned: 'info',
};
const ACT_LABEL: Record<string, string> = {
  administered: 'Administré', not_performed: 'Non réalisé', cancelled: 'Annulé', planned: 'Planifié',
};

const fmtDate = (d?: string) => (d ? new Date(d).toLocaleDateString('fr-FR') : '—');
const age = (birth?: string) => {
  if (!birth) return '—';
  const months = Math.floor((Date.now() - new Date(birth).getTime()) / (30.44 * 86400000));
  return months < 24 ? `${months} mois` : `${Math.floor(months / 12)} ans`;
};

export default function BeneficiaryScreen({ id, onBack }: { id: string; onBack: () => void }) {
  const [tab, setTab] = useState<'dossier' | 'echeancier'>('dossier');
  const [beneficiary, setBeneficiary] = useState<Beneficiary | null>(null);
  const [acts, setActs] = useState<Act[]>([]);
  const [schedule, setSchedule] = useState<ScheduleVaccine[]>([]);
  const [referential, setReferential] = useState<{ code?: string; version?: number } | null>(null);
  const [error, setError] = useState('');
  const [showActForm, setShowActForm] = useState(false);

  const load = useCallback(async () => {
    setError('');
    try {
      const record = await get<{ beneficiary: Beneficiary; acts: Act[] }>(`/records/${id}`);
      setBeneficiary(record.beneficiary);
      setActs(record.acts ?? []);
    } catch (e) {
      if (!isNetworkError(e)) setError(e instanceof Error ? e.message : 'Erreur');
      // en hors ligne : impossible de charger le dossier distant
    }
  }, [id]);

  const loadSchedule = useCallback(async () => {
    try {
      const s = await get<{ referential: { code?: string; version?: number } | null; vaccines: ScheduleVaccine[] }>(`/records/${id}/schedule`);
      setSchedule(s.vaccines ?? []);
      setReferential(s.referential);
    } catch { /* silencieux */ }
  }, [id]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (tab === 'echeancier') loadSchedule(); }, [tab, loadSchedule]);

  const nextDose = schedule.flatMap((v) => v.doses).find((d) => d.status === 'due' || d.status === 'overdue');

  return (
    <View style={{ flex: 1, backgroundColor: colors.mistLight }}>
      {/* En-tête */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn} accessibilityLabel="Retour">
          <Ionicons name="arrow-back" size={20} color="#fff" />
          <Text style={{ color: '#fff', fontSize: 14, fontWeight: '600' }}>Retour</Text>
        </TouchableOpacity>
        <Text style={styles.topTitle}>Dossier vaccinal</Text>
        <View style={{ width: 90 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: spacing.lg, paddingBottom: 60 }}>
        {beneficiary && (
          <Card>
            <Text style={{ fontSize: 20, fontWeight: '800', color: colors.navy }}>
              {beneficiary.lastName} {beneficiary.firstName}
            </Text>
            <View style={{ marginTop: spacing.sm, gap: 4 }}>
              <Field label="IMQ-id" value={beneficiary.immuniqId ?? '—'} />
              <Field label="Âge" value={age(beneficiary.birthDate)} />
              <Field label="Naissance" value={fmtDate(beneficiary.birthDate)} />
              <Field label="Téléphone" value={beneficiary.phone ?? '—'} />
              <Field label="Ville / commune" value={beneficiary.commune ?? '—'} />
              <Field label="Adresse" value={beneficiary.address ?? '—'} />
            </View>
          </Card>
        )}

        {nextDose && (
          <Card style={{ borderColor: colors.warning }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Ionicons name="warning" size={15} color={colors.warning} />
              <Text style={{ fontSize: 13, fontWeight: '700', color: colors.warning }}>Prochaine dose en retard / à faire</Text>
            </View>
            <Text style={{ fontSize: 12, color: colors.muted, marginTop: 2 }}>
              Dose {nextDose.rule.doseNumber} — éligible depuis le {fmtDate(nextDose.eligibleAt)}
            </Text>
          </Card>
        )}

        {/* Onglets */}
        <View style={styles.tabs}>
          {(['dossier', 'echeancier'] as const).map((t) => (
            <TouchableOpacity key={t} style={[styles.tab, tab === t && styles.tabActive]} onPress={() => setTab(t)}>
              <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
                {t === 'dossier' ? 'Dossier' : 'Échéancier'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {error ? <Text style={{ color: colors.danger, fontSize: 13, marginBottom: spacing.sm }}>{error} — mode hors ligne : seules les données en cache sont visibles.</Text> : null}

        {tab === 'dossier' && (
          <>
            <SectionTitle>Actes enregistrés ({acts.length})</SectionTitle>
            <Card>
              {acts.length === 0 ? (
                <Text style={{ color: colors.muted, textAlign: 'center', fontSize: 13 }}>Aucun acte.</Text>
              ) : (
                acts.map((a) => (
                  <View key={a.id} style={styles.actRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontSize: 14, fontWeight: '600', color: colors.ink }}>{a.vaccine?.name ?? a.product?.name ?? 'Acte'}</Text>
                      <Text style={{ fontSize: 11, color: colors.muted }}>
                        {a.doseNumber ? `Dose ${a.doseNumber} · ` : ''}{fmtDate(a.administeredAt)}{a.lotNumber ? ` · lot ${a.lotNumber}` : ''}
                      </Text>
                    </View>
                    <Badge label={ACT_LABEL[a.status ?? ''] ?? a.status ?? ''} tone={ACT_TONE[a.status ?? ''] ?? 'neutral'} />
                  </View>
                ))
              )}
            </Card>
          </>
        )}

        {tab === 'echeancier' && (
          <>
            {referential && (
              <Text style={{ fontSize: 11, color: colors.muted, marginBottom: spacing.sm }}>
                Référentiel {referential.code ?? ''} v{referential.version ?? '?'}
              </Text>
            )}
            {schedule.length === 0 ? (
              <Card><Text style={{ color: colors.muted, textAlign: 'center', fontSize: 13 }}>Aucun échéancier disponible hors ligne.</Text></Card>
            ) : (
              schedule.map((sv) => (
                <Card key={sv.vaccine.id}>
                  <Text style={{ fontSize: 15, fontWeight: '700', color: colors.navy, marginBottom: spacing.sm }}>
                    {sv.vaccine.name}
                  </Text>
                  {sv.doses.map((d) => (
                    <View key={d.rule.doseNumber} style={styles.actRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 13, fontWeight: '500', color: colors.ink }}>Dose {d.rule.doseNumber}</Text>
                        <Text style={{ fontSize: 11, color: colors.muted }}>
                          {d.eligibleAt ? `Éligible : ${fmtDate(d.eligibleAt)}` : ''}
                          {d.deadlineAt ? ` · limite : ${fmtDate(d.deadlineAt)}` : ''}
                        </Text>
                      </View>
                      <Badge label={DOSE_LABEL[d.status] ?? d.status} tone={DOSE_TONE[d.status] ?? 'neutral'} />
                    </View>
                  ))}
                </Card>
              ))
            )}
          </>
        )}

        <Button title="+ Enregistrer une vaccination" onPress={() => setShowActForm(true)} />
      </ScrollView>

      {showActForm && (
        <ActForm
          beneficiaryId={id}
          beneficiary={beneficiary}
          schedule={schedule}
          acts={acts}
          onClose={() => setShowActForm(false)}
          onDone={() => { setShowActForm(false); load(); loadSchedule(); }}
        />
      )}
    </View>
  );
}

/* ------------------------------------------------------------------ */
/*  Formulaire d'acte : en ligne si possible, sinon file locale         */
/* ------------------------------------------------------------------ */

function ActForm({ beneficiaryId, beneficiary, schedule, acts, onClose, onDone }: {
  beneficiaryId: string;
  beneficiary: Beneficiary | null;
  schedule: ScheduleVaccine[];
  acts: Act[];
  onClose: () => void;
  onDone: () => void;
}) {
  const [vaccineOptions, setVaccineOptions] = useState<{ id: string; name: string }[]>([]);
  const [productOptions, setProductOptions] = useState<{ id: string; name: string }[]>([]);
  const [vaccineOpen, setVaccineOpen] = useState(false);
  const [vaccineId, setVaccineId] = useState('');
  const [productId, setProductId] = useState('');
  const [doseNumber, setDoseNumber] = useState('1');
  const [lotNumber, setLotNumber] = useState('');
  const [commune, setCommune] = useState(beneficiary?.commune ?? '');
  const [quartier, setQuartier] = useState('');
  const [houseNumber, setHouseNumber] = useState('');
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [notes, setNotes] = useState('');
  const [temperature, setTemperature] = useState('');
  const [status, setStatus] = useState('administered');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Catalogue des vaccins : référentiel API, sinon ceux de l'échéancier (hors ligne)
  useEffect(() => {
    let alive = true;
    get<{ id: string; name?: string; code?: string }[]>('/referentials/vaccines?status=active')
      .then((list) => {
        if (!alive || !Array.isArray(list)) return;
        const opts = list.map((v) => ({ id: v.id, name: v.name ?? v.code ?? v.id }));
        for (const sv of schedule) {
          if (!opts.some((o) => o.id === sv.vaccine.id)) opts.push({ id: sv.vaccine.id, name: sv.vaccine.name ?? sv.vaccine.id });
        }
        setVaccineOptions(opts);
      })
      .catch(() => {
        if (alive) setVaccineOptions(schedule.map((sv) => ({ id: sv.vaccine.id, name: sv.vaccine.name ?? sv.vaccine.id })));
      });
    // Suppléments et médicaments administrables en campagne (vitamine A, albendazole…)
    get<{ id: string; name?: string; type?: string }[]>('/stock/products')
      .then((list) => {
        if (!alive || !Array.isArray(list)) return;
        setProductOptions(
          list
            .filter((p) => p.type === 'supplement' || p.type === 'medication')
            .map((p) => ({ id: p.id, name: p.name ?? p.id })),
        );
      })
      .catch(() => {});
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const doseNum = Number(doseNumber) || 1;
  // Alerte décisionnelle : dose déjà administrée, pas encore éligible, ou éligible
  const existingAct = vaccineId
    ? acts.find((a) => a.vaccineId === vaccineId && a.doseNumber === doseNum && a.status === 'administered')
    : undefined;
  const scheduleVaccine = vaccineId ? schedule.find((v) => v.vaccine.id === vaccineId) : undefined;
  const scheduleDose = scheduleVaccine?.doses.find((d) => d.rule.doseNumber === doseNum);

  // Aide à la décision clinique : fièvre et contre-indications de la règle
  const tempC = temperature.trim() === '' ? null : Number(temperature.replace(',', '.'));
  const fever = tempC != null && !Number.isNaN(tempC) && tempC >= 38;
  const highFever = tempC != null && !Number.isNaN(tempC) && tempC >= 39;
  const contraFlags = scheduleDose?.rule.contraindicationFlags
    ? Object.keys(scheduleDose.rule.contraindicationFlags).filter((k) => scheduleDose.rule.contraindicationFlags![k])
    : [];

  // Doses à faire : sélection rapide en un geste
  const dueDoses = schedule.flatMap((v) =>
    v.doses
      .filter((d) => d.status === 'due' || d.status === 'overdue')
      .map((d) => ({ vaccineId: v.vaccine.id, vaccineName: v.vaccine.name, doseNumber: d.rule.doseNumber })),
  );

  const captureLocation = async () => {
    setLocating(true);
    try {
      const { status: perm } = await Location.requestForegroundPermissionsAsync();
      if (perm !== 'granted') {
        setError('Autorisation de localisation refusée — activez-la dans les réglages.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      setError('');
    } catch {
      setError('Position GPS indisponible — réessayez à l’extérieur.');
    } finally {
      setLocating(false);
    }
  };

  const submit = async () => {
    setError('');
    setBusy(true);
    const addressText = [houseNumber && `N° ${houseNumber}`, quartier].filter(Boolean).join(', ');
    const siteText = [addressText, commune].filter(Boolean).join(', ');
    const payload = {
      beneficiaryId,
      vaccineId: vaccineId || undefined,
      productId: productId || undefined,
      doseNumber: productId ? undefined : Number(doseNumber) || 1,
      administeredAt: status === 'administered' ? new Date().toISOString() : undefined,
      lotNumber: lotNumber || undefined,
      site: siteText || undefined,
      latitude: coords?.lat,
      longitude: coords?.lng,
      notes: notes || undefined,
      temperatureC: tempC != null && !Number.isNaN(tempC) ? tempC : undefined,
      status,
    };

    const id = opId();
    try {
      // Tente l'envoi direct d'abord (mode en ligne)
      await post('/vaccination-acts', { ...payload, localId: id });
      // Adresse complète du domicile : rattachée au dossier bénéficiaire
      if (commune.trim() || addressText) {
        patch(`/beneficiaries/${beneficiaryId}`, {
          commune: commune.trim() || undefined,
          address: addressText || undefined,
        }).catch(() => {});
      }
      onDone();
    } catch (e) {
      if (isNetworkError(e)) {
        // Hors ligne → file locale idempotente, synchronisée plus tard via /sync/push
        pendingOps.enqueue({ opId: id, type: 'act.create', payload });
        onDone();
      } else {
        setError(e instanceof Error ? e.message : 'Erreur');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.modalBg}>
      <View style={styles.modal}>
        <ScrollView style={{ flexGrow: 0, flexShrink: 1 }} keyboardShouldPersistTaps="handled">
        <Text style={{ fontSize: 17, fontWeight: '700', color: colors.navy, marginBottom: spacing.md }}>Nouvel acte</Text>
        {error ? <Text style={{ color: colors.danger, fontSize: 12, marginBottom: spacing.sm }}>{error}</Text> : null}

        {dueDoses.length > 0 && (
          <>
            <Text style={styles.label}>Doses à faire — sélection rapide</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md }}>
              {dueDoses.map((d) => {
                const active = vaccineId === d.vaccineId && doseNum === d.doseNumber;
                return (
                  <TouchableOpacity
                    key={`${d.vaccineId}-${d.doseNumber}`}
                    style={[styles.chip, { flex: undefined, paddingHorizontal: 12 }, active && styles.chipActive]}
                    onPress={() => { setVaccineId(d.vaccineId); setProductId(''); setDoseNumber(String(d.doseNumber)); }}
                  >
                    <Text style={[styles.chipText, active && styles.chipTextActive]}>
                      {d.vaccineName ?? 'Vaccin'} · dose {d.doseNumber}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
          </>
        )}

        <Text style={styles.label}>Vaccin / produit administré</Text>
        <TouchableOpacity style={styles.select} onPress={() => setVaccineOpen((o) => !o)} accessibilityLabel="Choisir le vaccin ou le produit">
          <Text style={{ fontSize: 14, color: vaccineId || productId ? colors.ink : colors.muted, flex: 1 }} numberOfLines={1}>
            {vaccineOptions.find((v) => v.id === vaccineId)?.name
              ?? productOptions.find((p) => p.id === productId)?.name
              ?? 'Choisir un vaccin ou un produit…'}
          </Text>
          <Ionicons name={vaccineOpen ? 'chevron-up' : 'chevron-down'} size={16} color={colors.muted} />
        </TouchableOpacity>
        {vaccineOpen && (
          <View style={styles.selectList}>
            <ScrollView style={{ maxHeight: 200 }} nestedScrollEnabled keyboardShouldPersistTaps="handled">
              <TouchableOpacity style={styles.selectItem} onPress={() => { setVaccineId(''); setProductId(''); setVaccineOpen(false); }}>
                <Text style={{ fontSize: 13, color: colors.muted, fontStyle: 'italic' }}>— Aucun / inconnu —</Text>
              </TouchableOpacity>
              {vaccineOptions.length > 0 && (
                <Text style={styles.groupLabel}>Vaccins</Text>
              )}
              {vaccineOptions.map((v) => (
                <TouchableOpacity key={v.id} style={styles.selectItem} onPress={() => { setVaccineId(v.id); setProductId(''); setVaccineOpen(false); }}>
                  <Text style={{ fontSize: 13, color: colors.ink, flex: 1 }}>{v.name}</Text>
                  {vaccineId === v.id && <Ionicons name="checkmark" size={16} color={colors.teal} />}
                </TouchableOpacity>
              ))}
              {productOptions.length > 0 && (
                <Text style={styles.groupLabel}>Suppléments & médicaments (campagnes)</Text>
              )}
              {productOptions.map((p) => (
                <TouchableOpacity key={p.id} style={styles.selectItem} onPress={() => { setProductId(p.id); setVaccineId(''); setVaccineOpen(false); }}>
                  <Text style={{ fontSize: 13, color: colors.ink, flex: 1 }}>{p.name}</Text>
                  {productId === p.id && <Ionicons name="checkmark" size={16} color={colors.teal} />}
                </TouchableOpacity>
              ))}
              {vaccineOptions.length === 0 && productOptions.length === 0 && (
                <Text style={{ fontSize: 12, color: colors.muted, padding: spacing.sm }}>Aucun élément chargé — vérifiez la connexion.</Text>
              )}
            </ScrollView>
          </View>
        )}
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          {!productId && (
            <View style={{ flex: 1 }}>
              <Input label="Dose n°" value={doseNumber} onChangeText={setDoseNumber} keyboardType="number-pad" />
            </View>
          )}
          <View style={{ flex: productId ? 1 : 2 }}>
            <Input label="N° de lot" value={lotNumber} onChangeText={setLotNumber} />
          </View>
        </View>
        <Text style={styles.label}>Adresse du domicile</Text>
        <Input label="Ville / commune" value={commune} onChangeText={setCommune} placeholder="Ex : Lomé" />
        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <View style={{ flex: 2 }}>
            <Input label="Quartier" value={quartier} onChangeText={setQuartier} placeholder="Ex : Kokétimé" />
          </View>
          <View style={{ flex: 1 }}>
            <Input label="N° maison" value={houseNumber} onChangeText={setHouseNumber} keyboardType="number-pad" placeholder="N°" />
          </View>
        </View>
        <TouchableOpacity
          style={[styles.gpsBtn, coords && { borderColor: colors.success }]}
          onPress={captureLocation}
          disabled={locating}
          accessibilityLabel="Enregistrer la position GPS"
        >
          <Ionicons name={coords ? 'checkmark-circle' : 'navigate-circle-outline'} size={16} color={coords ? colors.success : colors.navy} />
          <Text style={{ fontSize: 12, fontWeight: '600', color: coords ? colors.success : colors.navy }}>
            {locating ? 'Localisation…' : coords ? `Position enregistrée (${coords.lat.toFixed(4)}, ${coords.lng.toFixed(4)})` : 'Enregistrer ma position GPS'}
          </Text>
        </TouchableOpacity>
        <Input label="Température (°C)" value={temperature} onChangeText={setTemperature} keyboardType="decimal-pad" placeholder="Relevée avant l'acte" />
        <Input label="Notes" value={notes} onChangeText={setNotes} />

        {/* Alerte décisionnelle */}
        {existingAct && (
          <View style={[styles.alert, { borderColor: colors.danger, backgroundColor: '#FDF2F2' }]}>
            <Ionicons name="warning" size={15} color={colors.danger} />
            <Text style={[styles.alertText, { color: colors.danger }]}>
              Cette dose a déjà été administrée le {fmtDate(existingAct.administeredAt)}.
            </Text>
          </View>
        )}
        {!existingAct && scheduleDose?.status === 'completed' && (
          <View style={[styles.alert, { borderColor: colors.danger, backgroundColor: '#FDF2F2' }]}>
            <Ionicons name="warning" size={15} color={colors.danger} />
            <Text style={[styles.alertText, { color: colors.danger }]}>
              Dose déjà enregistrée dans l'échéancier — vérifiez avant de continuer.
            </Text>
          </View>
        )}
        {!existingAct && scheduleDose?.status === 'upcoming' && scheduleDose.eligibleAt && (
          <View style={[styles.alert, { borderColor: colors.warning, backgroundColor: '#FFFBEB' }]}>
            <Ionicons name="time-outline" size={15} color={colors.warning} />
            <Text style={[styles.alertText, { color: colors.warning }]}>
              Dose pas encore éligible — éligible à partir du {fmtDate(scheduleDose.eligibleAt)}.
            </Text>
          </View>
        )}
        {!existingAct && (scheduleDose?.status === 'due' || scheduleDose?.status === 'overdue') && (
          <View style={[styles.alert, { borderColor: colors.success, backgroundColor: '#F0FDF4' }]}>
            <Ionicons name="checkmark-circle-outline" size={15} color={colors.success} />
            <Text style={[styles.alertText, { color: colors.success }]}>
              Dose {scheduleDose.status === 'overdue' ? 'en retard' : 'éligible'} — conforme à l'échéancier.
            </Text>
          </View>
        )}
        {fever && status === 'administered' && (
          <View style={[styles.alert, { borderColor: highFever ? colors.danger : colors.warning, backgroundColor: highFever ? '#FDF2F2' : '#FFFBEB' }]}>
            <Ionicons name="thermometer" size={15} color={highFever ? colors.danger : colors.warning} />
            <Text style={[styles.alertText, { color: highFever ? colors.danger : colors.warning }]}>
              {highFever
                ? `Fièvre élevée (${tempC} °C) — la vaccination est déconseillée. Enregistrez « non administré » ou reportez.`
                : `Fièvre (${tempC} °C) — vérifiez l'état clinique avant d'administrer.`}
            </Text>
          </View>
        )}
        {contraFlags.length > 0 && (
          <View style={[styles.alert, { borderColor: colors.warning, backgroundColor: '#FFFBEB' }]}>
            <Ionicons name="medkit-outline" size={15} color={colors.warning} />
            <Text style={[styles.alertText, { color: colors.warning }]}>
              Contre-indications possibles : {contraFlags.join(', ')} — vérifiez avant l'acte.
            </Text>
          </View>
        )}

        <Text style={styles.label}>Statut</Text>
        <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md }}>
          {(['administered', 'not_performed', 'cancelled'] as const).map((s) => (
            <TouchableOpacity key={s} style={[styles.chip, status === s && styles.chipActive]} onPress={() => setStatus(s)}>
              <Text style={[styles.chipText, status === s && styles.chipTextActive]}>
                {ACT_LABEL[s]}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <View style={{ flexDirection: 'row', gap: spacing.sm }}>
          <View style={{ flex: 1 }}><Button title="Annuler" onPress={onClose} variant="ghost" /></View>
          <View style={{ flex: 1 }}><Button title={busy ? '…' : 'Valider'} onPress={submit} disabled={busy || (highFever && status === 'administered')} loading={busy} /></View>
        </View>
        <Text style={{ fontSize: 10, color: colors.muted, textAlign: 'center', marginTop: spacing.sm }}>
          Hors ligne ? L'acte est mis en file et synchronisé automatiquement.
        </Text>
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  topBar: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: spacing.lg, paddingTop: spacing.xl, paddingBottom: spacing.md,
    backgroundColor: colors.navy,
  },
  backBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 12, borderRadius: 18, backgroundColor: 'rgba(255,255,255,.18)' },
  topTitle: { color: '#fff', fontSize: 16, fontWeight: '700' },
  tabs: { flexDirection: 'row', backgroundColor: colors.mist, borderRadius: radius.md, padding: 4, marginBottom: spacing.md },
  tab: { flex: 1, paddingVertical: 8, borderRadius: radius.sm, alignItems: 'center' },
  tabActive: { backgroundColor: colors.surface, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 4, elevation: 2 },
  tabText: { fontSize: 13, fontWeight: '600', color: colors.muted },
  tabTextActive: { color: colors.navy },
  actRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.mist },
  label: { fontSize: 11, fontWeight: '600', color: colors.muted, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 6 },
  modalBg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(8,56,96,.5)', justifyContent: 'center', padding: spacing.lg },
  modal: { backgroundColor: colors.surface, borderRadius: radius.xl, padding: spacing.lg, maxHeight: '92%' },
  select: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
    paddingHorizontal: spacing.md, paddingVertical: 12, marginBottom: spacing.sm,
    backgroundColor: colors.surface,
  },
  selectList: {
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
    marginBottom: spacing.sm, backgroundColor: colors.surface, overflow: 'hidden',
  },
  selectItem: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    paddingHorizontal: spacing.md, paddingVertical: 11,
    borderBottomWidth: 1, borderBottomColor: colors.mist,
  },
  groupLabel: {
    fontSize: 10, fontWeight: '700', color: colors.muted, textTransform: 'uppercase',
    letterSpacing: 0.5, paddingHorizontal: spacing.md, paddingTop: 8, paddingBottom: 2,
    backgroundColor: colors.mistLight,
  },
  gpsBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
    borderWidth: 1, borderColor: colors.border, borderRadius: radius.md,
    paddingVertical: 10, marginBottom: spacing.md, backgroundColor: colors.mistLight,
  },
  chip: { flex: 1, paddingVertical: 10, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, alignItems: 'center', backgroundColor: colors.surface },
  chipActive: { backgroundColor: colors.navy, borderColor: colors.navy },
  chipText: { fontSize: 12, fontWeight: '600', color: colors.muted },
  chipTextActive: { color: '#fff' },
  alert: {
    flexDirection: 'row', alignItems: 'center', gap: 6,
    borderWidth: 1, borderRadius: radius.md, padding: 10, marginBottom: spacing.md,
  },
  alertText: { flex: 1, fontSize: 12, fontWeight: '600' },
});
