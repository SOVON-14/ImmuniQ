import 'reflect-metadata';
import * as bcrypt from 'bcrypt';
import dataSource from './data-source';
import { User, UserStatus } from './modules/identity/entities/user.entity';
import { Role, RoleCode } from './modules/identity/entities/role.entity';
import { Permission } from './modules/identity/entities/permission.entity';

/**
 * Seed initial : permissions, rôles et compte administrateur national.
 * Usage : pnpm --filter @immuniq/api seed   (après migration:run / synchronize)
 * Le mot de passe admin se surcharge via SEED_ADMIN_PASSWORD.
 */

// Ressources vues côté front + backend (code = "<ressource>.<action>")
const PERMISSION_CODES = [
  'account.read', 'account.create', 'account.update', 'account.validate', 'account.suspend',
  'act.read', 'act.create', 'act.update', 'act.validate',
  'activity.read', 'admin.settings', 'assignment.create', 'assignment.manage',
  'attestation.issue', 'audit.read',
  'backup.read', 'backup.manage',
  'beneficiary.read', 'beneficiary.create', 'beneficiary.update',
  'campaign.read', 'campaign.create', 'campaign.update', 'campaign.session_update',
  'coldchain.read', 'coldchain.manage', 'coldchain.equipment_create', 'coldchain.equipment_update',
  'coldchain.incident_create', 'incident.manage',
  'dashboard.read', 'export.create', 'inventory.manage',
  'nomenclature.read', 'nomenclature.create', 'nomenclature.update', 'nomenclature.manage',
  'notification.read', 'notification.preference_update', 'notification.template_create',
  'preference.manage', 'product.create', 'record.read', 'record.issue',
  'referential.read', 'referential.create', 'referential.validate',
  'report.read', 'representative.create', 'representative.manage',
  'retention.read', 'retention.update', 'retention.manage',
  'settings.read', 'settings.create', 'settings.update', 'settings.manage',
  'stock.read', 'structure.read', 'structure.create', 'structure.update',
  'team.create', 'territory.read', 'vaccine.create',
];

// Pour chaque rôle : ressources autorisées + verbes d'action contenus dans le code
const ROLE_GRANTS: Partial<Record<RoleCode, { resources?: string[]; verbs: string[] }>> = {
  [RoleCode.NATIONAL_ADMIN]: { verbs: ['read', 'create', 'update', 'validate', 'export', 'admin', 'manage', 'suspend', 'issue'] },
  [RoleCode.HEALTH_AUTHORITY]: { verbs: ['read', 'validate', 'export'] },
  [RoleCode.FACILITY_MANAGER]: {
    resources: ['account', 'assignment', 'beneficiary', 'act', 'record', 'campaign', 'coldchain', 'stock', 'structure', 'team', 'territory', 'notification', 'dashboard', 'activity', 'attestation', 'export'],
    verbs: ['read', 'create', 'update', 'issue', 'manage'],
  },
  [RoleCode.STOCK_MANAGER]: {
    resources: ['product', 'vaccine', 'nomenclature', 'inventory', 'stock', 'coldchain', 'incident', 'beneficiary', 'structure', 'territory', 'notification', 'dashboard', 'export'],
    verbs: ['read', 'create', 'update', 'manage'],
  },
  [RoleCode.VACCINATOR]: {
    resources: ['beneficiary', 'act', 'record', 'stock', 'coldchain', 'structure', 'territory', 'notification', 'dashboard', 'activity', 'attestation'],
    verbs: ['read', 'create', 'update', 'issue'],
  },
  [RoleCode.CAMPAIGN_AGENT]: {
    resources: ['campaign', 'beneficiary', 'act', 'record', 'territory', 'structure', 'notification', 'dashboard', 'activity'],
    verbs: ['read', 'create', 'update', 'session_update'],
  },
  [RoleCode.MOBILE_TEAM_LEADER]: {
    resources: ['campaign', 'team', 'beneficiary', 'act', 'record', 'territory', 'structure', 'stock', 'coldchain', 'notification', 'dashboard', 'activity', 'attestation'],
    verbs: ['read', 'create', 'update', 'issue', 'session_update', 'manage'],
  },
  [RoleCode.BENEFICIARY]: {
    resources: ['record', 'notification', 'preference', 'representative'],
    verbs: ['read', 'preference_update', 'create'],
  },
  [RoleCode.LEGAL_REPRESENTATIVE]: {
    resources: ['record', 'notification', 'preference', 'representative', 'beneficiary'],
    verbs: ['read', 'preference_update', 'create', 'manage'],
  },
};

const ROLE_NAMES: Record<RoleCode, string> = {
  [RoleCode.NATIONAL_ADMIN]: 'Administrateur national',
  [RoleCode.HEALTH_AUTHORITY]: 'Autorité sanitaire',
  [RoleCode.FACILITY_MANAGER]: 'Responsable de structure',
  [RoleCode.STOCK_MANAGER]: 'Gestionnaire de stock',
  [RoleCode.VACCINATOR]: 'Vaccinateur',
  [RoleCode.CAMPAIGN_AGENT]: 'Agent de campagne',
  [RoleCode.MOBILE_TEAM_LEADER]: 'Chef d’équipe mobile',
  [RoleCode.BENEFICIARY]: 'Bénéficiaire',
  [RoleCode.LEGAL_REPRESENTATIVE]: 'Représentant légal',
};

function splitCode(code: string) {
  const i = code.indexOf('.');
  return { resource: code.slice(0, i), action: code.slice(i + 1) };
}

async function main() {
  await dataSource.initialize();
  console.log('Connecté à la base. Seed en cours…');

  // 1. Permissions
  const perms = new Map<string, Permission>();
  for (const code of PERMISSION_CODES) {
    const { resource, action } = splitCode(code);
    let p = await dataSource.getRepository(Permission).findOne({ where: { code } });
    if (!p) {
      p = dataSource.getRepository(Permission).create({ code, resource, action });
      p = await dataSource.getRepository(Permission).save(p);
    }
    perms.set(code, p);
  }
  console.log(`${perms.size} permissions.`);

  // 2. Rôles + habilitations
  const roles = new Map<RoleCode, Role>();
  for (const code of Object.values(RoleCode)) {
    let role = await dataSource.getRepository(Role).findOne({ where: { code }, relations: { permissions: true } });
    if (!role) {
      role = dataSource.getRepository(Role).create({ code, name: ROLE_NAMES[code] });
    }
    const grant = ROLE_GRANTS[code];
    if (grant) {
      const granted = [...perms.values()].filter((p) => {
        const { resource, action } = splitCode(p.code);
        if (grant.resources && !grant.resources.includes(resource)) return false;
        return grant.verbs.some((v) => action === v || action.endsWith(`_${v}`) || action.includes(v));
      });
      role.permissions = granted;
    } else {
      role.permissions = [];
    }
    role = await dataSource.getRepository(Role).save(role);
    roles.set(code, role);
    console.log(`Rôle ${code} : ${role.permissions.length} permissions.`);
  }

  // 3. Compte administrateur national
  const username = process.env.SEED_ADMIN_USERNAME ?? 'admin';
  const password = process.env.SEED_ADMIN_PASSWORD ?? 'ImmuniQ@2025';
  const email = process.env.SEED_ADMIN_EMAIL ?? 'admin@immuniq.tg';
  const users = dataSource.getRepository(User);
  let admin = await users.findOne({ where: { username } });
  if (!admin) {
    admin = users.create({
      username,
      email,
      firstName: 'Administrateur',
      lastName: 'ImmuniQ',
      passwordHash: await bcrypt.hash(password, 12),
      status: UserStatus.ACTIVE,
      mfaEnabled: false,
    });
  } else {
    admin.passwordHash = await bcrypt.hash(password, 12);
    admin.status = UserStatus.ACTIVE;
  }
  admin.role = roles.get(RoleCode.NATIONAL_ADMIN)!;
  await users.save(admin);
  console.log(`Compte admin prêt : ${username} / ${email}`);

  await dataSource.destroy();
  console.log('Seed terminé.');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
