import 'reflect-metadata';
import * as bcrypt from 'bcrypt';
import { randomInt } from 'crypto';
import dataSource from './data-source';
import { User, UserStatus } from './modules/identity/entities/user.entity';
import { Role, RoleCode } from './modules/identity/entities/role.entity';
import { Assignment, AssignmentType } from './modules/identity/entities/assignment.entity';
import { Territory, TerritoryLevel } from './modules/org/entities/territory.entity';
import { Structure, StructureType, StructureStatus } from './modules/org/entities/structure.entity';
import { Vaccine } from './modules/referentials/entities/vaccine.entity';
import { Referential, ReferentialType, ReferentialStatus } from './modules/referentials/entities/referential.entity';
import { VaccinationRule, RuleContext } from './modules/referentials/entities/vaccination-rule.entity';
import { Beneficiary, BeneficiarySex, BeneficiaryStatus } from './modules/beneficiaries/entities/beneficiary.entity';
import { LegalRepresentative, RepresentativeLinkType, RepresentativeStatus } from './modules/beneficiaries/entities/legal-representative.entity';
import { RepresentationLink } from './modules/beneficiaries/entities/representation-link.entity';
import { VaccinationAct, ActStatus } from './modules/vaccination-acts/entities/vaccination-act.entity';
import { Product, ProductType } from './modules/logistics/entities/product.entity';

/**
 * Seed de démonstration : hiérarchie territoriale Togo, structures géolocalisées,
 * vaccinateurs affectés, calendrier PEV publié, bénéficiaires (dont un foyer)
 * et quelques actes administrés.
 * Prérequis : `pnpm --filter @immuniq/api seed` (rôles/permissions) puis `pnpm --filter @immuniq/api seed:demo`.
 * Idempotent : chaque bloc est ignoré si la donnée existe déjà (par code/username/immuniqId).
 */

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const imqi = () => `IMQ-${Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('')}`;

async function main() {
  await dataSource.initialize();
  console.log('Seed démo — connecte…');

  const admin = await dataSource.getRepository(User).findOne({ where: { username: 'admin' } });
  const vaccRole = await dataSource.getRepository(Role).findOne({ where: { code: RoleCode.VACCINATOR } });
  const mgrRole = await dataSource.getRepository(Role).findOne({ where: { code: RoleCode.FACILITY_MANAGER } })
    ?? await dataSource.getRepository(Role).findOne({ where: { code: RoleCode.NATIONAL_ADMIN } });
  if (!admin || !vaccRole) throw new Error('Lance d’abord `pnpm seed` (rôles + admin requis).');
  const adminId = admin.id;

  // ---------- Territoires ----------
  const territories = dataSource.getRepository(Territory);
  async function territory(level: TerritoryLevel, code: string, name: string, parent?: Territory) {
    let t = await territories.findOne({ where: { code } });
    if (!t) {
      t = await territories.save(territories.create({ level, code, name, parent }));
      console.log(`Territoire ${code} — ${name}`);
    }
    return t;
  }
  const tg = await territory(TerritoryLevel.NATIONAL, 'TG', 'Togo');
  const maritime = await territory(TerritoryLevel.REGIONAL, 'MAR', 'Région Maritime', tg);
  const centrale = await territory(TerritoryLevel.REGIONAL, 'CEN', 'Région Centrale', tg);
  const lome = await territory(TerritoryLevel.DISTRICT, 'LOME', 'Lomé', maritime);
  const tsevie = await territory(TerritoryLevel.DISTRICT, 'TSE', 'Tsévié', maritime);
  const sokode = await territory(TerritoryLevel.DISTRICT, 'SOK', 'Sokodé', centrale);

  // ---------- Structures (coordonnées réelles approximatives) ----------
  const structures = dataSource.getRepository(Structure);
  async function structure(code: string, name: string, territory: Territory, lat: number, lng: number, address: string) {
    let s = await structures.findOne({ where: { code } });
    if (!s) {
      s = await structures.save(structures.create({
        code, name, type: StructureType.PUBLIC, territoryId: territory.id,
        latitude: lat, longitude: lng, address,
        phone: '+228 22 00 00 00', status: StructureStatus.ACTIVE,
      }));
      console.log(`Structure ${code} — ${name}`);
    }
    return s;
  }
  const csuKok = await structure('CSU-KOK', 'CSU Kokétimé', lome, 6.1705, 1.2310, 'Quartier Bè, Lomé');
  const chpAgla = await structure('CHP-AGLA', 'CHP Agla', lome, 6.1319, 1.2228, 'Agla, Lomé');
  const csrTsev = await structure('CSR-TSE', 'CSR Tsévié', tsevie, 6.4020, 1.3900, 'Tsévié centre');
  const csrSok = await structure('CSR-SOK', 'CSR Sokodé', sokode, 8.9830, 1.1350, 'Sokodé centre');

  // ---------- Utilisateurs vaccinateurs / responsables ----------
  const users = dataSource.getRepository(User);
  const assignments = dataSource.getRepository(Assignment);
  async function pro(username: string, firstName: string, lastName: string, role: Role, password: string, struct?: Structure, terr?: Territory) {
    let u = await users.findOne({ where: { username } });
    if (!u) {
      u = await users.save(users.create({
        username, firstName, lastName,
        email: `${username}@immuniq.tg`,
        passwordHash: await bcrypt.hash(password, 12),
        status: UserStatus.ACTIVE, mfaEnabled: false, role,
      }));
      console.log(`Utilisateur ${username}`);
    }
    u.role = role;
    await users.save(u);
    const existing = await assignments.findOne({ where: { userId: u.id } });
    if (!existing) {
      await assignments.save(assignments.create({
        userId: u.id, structureId: struct?.id, territoryId: terr?.id,
        type: AssignmentType.PERMANENT, isPrimary: true, startsAt: new Date('2026-01-01'),
        createdBy: adminId,
      }));
    }
    return u;
  }
  const vaccinateur = await pro('kossi.vacc', 'Kossi', 'Mensah', vaccRole, 'Vaccinateur@2026', csuKok, lome);
  const vaccinateur2 = await pro('esi.vacc', 'Esi', 'Agbeko', vaccRole, 'Vaccinateur@2026', csrTsev, tsevie);
  const responsable = await pro('ame.dosso', 'Afi', 'Dosso', mgrRole!, 'Responsable@2026', csuKok, lome);
  const leader = await pro('mawuli.chef', 'Mawuli', 'Koffi', await dataSource.getRepository(Role).findOne({ where: { code: RoleCode.MOBILE_TEAM_LEADER } }) ?? mgrRole!, 'Leader@2026', undefined, sokode);

  // Compte parent (portail famille) — créé par l'admin, jamais en self-service
  const repRole = await dataSource.getRepository(Role).findOne({ where: { code: RoleCode.LEGAL_REPRESENTATIVE } });
  let parent = await users.findOne({ where: { username: 'kossi.parent' } });
  if (!parent && repRole) {
    parent = await users.save(users.create({
      username: 'kossi.parent', firstName: 'Kossi', lastName: 'Mensah',
      email: 'kossi.mensah@mail.tg',
      passwordHash: await bcrypt.hash('Parent@2026', 12),
      status: UserStatus.ACTIVE, mfaEnabled: false, role: repRole,
    }));
    console.log('Utilisateur kossi.parent (représentant légal)');
  }

  // ---------- Calendrier PEV (référentiel publié) ----------
  const referentials = dataSource.getRepository(Referential);
  const vaccines = dataSource.getRepository(Vaccine);
  const rules = dataSource.getRepository(VaccinationRule);
  let ref = await referentials.findOne({ where: { type: ReferentialType.ROUTINE_CALENDAR, version: 1 } });
  if (!ref) {
    ref = await referentials.save(referentials.create({
      type: ReferentialType.ROUTINE_CALENDAR, version: 1,
      status: ReferentialStatus.PUBLISHED,
      sourceOfficial: 'Programme Élargi de Vaccination — Togo (PnEV)',
      effectiveFrom: new Date('2026-01-01'),
      createdBy: adminId, submittedBy: admin.id, approvedBy: admin.id,
      approvedAt: new Date('2026-01-01'), publishedAt: new Date('2026-01-01'),
    }));
    console.log('Référentiel calendrier PEV v1 publié');
  }

  async function vaccine(code: string, name: string) {
    let v = await vaccines.findOne({ where: { code } });
    if (!v) {
      v = await vaccines.save(vaccines.create({ code, name, status: 'active' as any, sourceReference: 'PnEV Togo' }));
    }
    return v;
  }
  async function rule(v: Vaccine, doseNumber: number, minAgeDays: number | null, minIntervalDays: number | null, maxAgeDays: number | null = null) {
    const exists = await rules.findOne({ where: { referentialId: ref!.id, vaccineId: v.id, doseNumber } });
    if (!exists) {
      await rules.save(rules.create({
        referentialId: ref!.id, vaccineId: v.id, doseNumber,
        minAgeDays: minAgeDays ?? undefined, minIntervalDays: minIntervalDays ?? undefined, maxAgeDays: maxAgeDays ?? undefined,
        context: RuleContext.ROUTINE,
        contraindicationFlags: { fever: true, severe_illness: true },
        notes: 'Règle du calendrier PEV Togo (démo)',
      }));
    }
  }
  const bcg = await vaccine('BCG', 'BCG (Tuberculose)');
  const penta = await vaccine('PENTA', 'Penta (Diphtérie-Tétanos-Coqueluche-Hépatite B-Hib)');
  const rougeole = await vaccine('ROUG', 'Rougeole');
  const vpo = await vaccine('VPO', 'VPO (Polio oral)');
  const pcv = await vaccine('PCV', 'Pneumocoque conjugué (PCV)');
  const rota = await vaccine('ROTA', 'Rotavirus');
  const ror = await vaccine('ROR', 'ROR (Rougeole-Rubéole-Oreillons)');
  const vfa = await vaccine('VFA', 'Fièvre jaune');
  const menA = await vaccine('MENA', 'Méningite A (MenAfriVac)');
  const vph = await vaccine('VPH', 'VPH (Papillomavirus)');
  const tet = await vaccine('TET', 'Tétanos / anatoxine tétanique (Tétanos maternel)');
  await rule(bcg, 1, 0, null);
  await rule(penta, 1, 60, null);
  await rule(penta, 2, null, 30);
  await rule(penta, 3, null, 30);
  await rule(rougeole, 1, 270, null);
  await rule(vpo, 1, 0, null);
  await rule(vpo, 2, null, 30);
  await rule(vpo, 3, null, 30);
  await rule(pcv, 1, 42, null);
  await rule(pcv, 2, null, 28);
  await rule(pcv, 3, null, 28);
  await rule(rota, 1, 42, null);
  await rule(rota, 2, null, 28);
  await rule(ror, 1, 270, null);
  await rule(ror, 2, null, 270);
  await rule(vfa, 1, 365, null);
  await rule(menA, 1, 270, null);
  await rule(vph, 1, 3287, null); // 9 ans — campagne VPH
  await rule(tet, 1, null, null); // Tétanos maternel : femmes enceintes
  console.log('Vaccins + règles du calendrier créés.');

  // ---------- Produits de campagne non vaccins (vitamine A, médicaments) ----------
  const products = dataSource.getRepository(Product);
  async function product(code: string, name: string, type: ProductType, description: string) {
    let p = await products.findOne({ where: { code } });
    if (!p) {
      p = await products.save(products.create({ code, name, type, description, active: true }));
      console.log(`Produit ${code} créé`);
    }
    return p;
  }
  await product('VITA', 'Vitamine A 200 000 UI (capsule)', ProductType.SUPPLEMENT, 'Supplémentation en vitamine A — campagnes Child Health Days, cible 6-59 mois');
  await product('ALBEN', 'Albendazole 400 mg (comprimé)', ProductType.MEDICATION, 'Déparasitage — campagnes Child Health Days, cible 12-59 mois');
  await product('SP', 'Sulfadoxine-pyriméthamine (SP/IPTp)', ProductType.MEDICATION, 'Traitement préventif intermittent du paludisme pendant la grossesse');

  // ---------- Bénéficiaires ----------
  const beneficiaries = dataSource.getRepository(Beneficiary);
  const reps = dataSource.getRepository(LegalRepresentative);
  const links = dataSource.getRepository(RepresentationLink);
  const acts = dataSource.getRepository(VaccinationAct);

  async function beneficiary(firstName: string, lastName: string, birthDate: string, sex: BeneficiarySex, struct: Structure, phone?: string) {
    const existing = await beneficiaries.findOne({ where: { firstName, lastName, birthDate: birthDate as any } });
    if (existing) return existing;
    const b = await beneficiaries.save(beneficiaries.create({
      immuniqId: imqi(), firstName, lastName,
      birthDate: birthDate as any, sex,
      phone, commune: 'Lomé', address: 'Quartier démo',
      status: BeneficiaryStatus.ACTIVE,
      originStructureId: struct.id,
      createdBy: adminId, createdVia: 'professional_portal',
    }));
    console.log(`Bénéficiaire ${b.immuniqId} — ${firstName} ${lastName}`);
    return b;
  }

  // Foyer 1 : deux enfants, même mère (Kossi Mensah)
  const afi = await beneficiary('Afi', 'Mensah', '2026-01-10', BeneficiarySex.FEMALE, csuKok, '+228 90 00 00 01');
  const kossi = await beneficiary('Kossi', 'Agbeko', '2025-06-01', BeneficiarySex.MALE, csuKok);
  const esi = await beneficiary('Esi', 'Lawson', '2024-03-15', BeneficiarySex.FEMALE, csuKok);
  const mawuli = await beneficiary('Mawuli', 'Doe', '2025-11-20', BeneficiarySex.MALE, chpAgla, '+228 90 00 00 01');
  const abla = await beneficiary('Abla', 'Koffi', '2026-08-05', BeneficiarySex.FEMALE, csrTsev);
  const yao = await beneficiary('Yao', 'Mensah', '2023-05-20', BeneficiarySex.MALE, csrSok);

  let rep = await reps.findOne({ where: { fullName: 'Kossi Mensah' } });
  if (!rep) {
    rep = await reps.save(reps.create({
      fullName: 'Kossi Mensah', phone: '+228 90 00 00 01', userId: parent?.id ?? undefined,
      linkType: RepresentativeLinkType.PARENT, status: RepresentativeStatus.ACTIVE,
      authorityBasis: 'Déclaration parentale', validFrom: new Date('2026-01-01'), createdBy: adminId,
    }));
  }
  if (rep && parent && rep.userId !== parent.id) {
    rep.userId = parent.id;
    await reps.save(rep);
    console.log('Représentant légal rattaché au compte kossi.parent');
  }
  for (const b of [afi, mawuli]) {
    const has = await links.findOne({ where: { beneficiaryId: b.id, representativeId: rep.id } });
    if (!has) {
      await links.save(links.create({ beneficiaryId: b.id, representativeId: rep.id, grantedBy: adminId, rights: { read: true, notifications: true } }));
    }
  }
  console.log('Foyer Kossi Mensah : Afi + Mawuli rattachés.');

  // ---------- Actes déjà administrés ----------
  async function act(b: Beneficiary, v: Vaccine, doseNumber: number, date: string, vaccinator: User, struct: Structure) {
    const exists = await acts.findOne({ where: { beneficiaryId: b.id, vaccineId: v.id, doseNumber, status: ActStatus.ADMINISTERED } });
    if (!exists) {
      await acts.save(acts.create({
        beneficiaryId: b.id, vaccineId: v.id, doseNumber,
        status: ActStatus.ADMINISTERED, administeredAt: new Date(date),
        temperatureC: 36.8 + Math.random() * 0.6,
        site: 'bras gauche', lotNumber: `LOT-${v.code}-${doseNumber}`,
        vaccinatorId: vaccinator.id, structureId: struct.id,
        createdBy: vaccinator.id,
      }));
      console.log(`Acte ${v.code} dose ${doseNumber} — ${b.firstName} ${b.lastName} (${date})`);
    }
  }
  // Afi (11 mois) : BCG + Penta1 + Penta2 faits → Penta3, VPO, Rougeole à venir
  await act(afi, bcg, 1, '2026-01-12', vaccinateur, csuKok);
  await act(afi, penta, 1, '2026-01-12', vaccinateur, csuKok);
  await act(afi, penta, 2, '2026-02-15', vaccinateur, csuKok);
  await act(afi, vpo, 1, '2026-01-12', vaccinateur, csuKok);
  // Kossi (18 mois) : BCG + Penta1 faits
  await act(kossi, bcg, 1, '2025-06-03', vaccinateur, csuKok);
  await act(kossi, penta, 1, '2025-06-03', vaccinateur, csuKok);
  // Mawuli (1 mois) : rien encore → BCG + Penta1 dus
  // Esi (2 ans et 9 mois) : tout le calendrier → beaucoup de doses en retard
  // Abla (4 mois, Tsévié) : BCG fait par vaccinateur2
  await act(abla, bcg, 1, '2026-08-07', vaccinateur2, csrTsev);
  console.log('Actes démo créés.');

  await dataSource.destroy();
  console.log('Seed démo terminé.');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
