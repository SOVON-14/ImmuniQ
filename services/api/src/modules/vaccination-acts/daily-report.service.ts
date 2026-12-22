import { Injectable, Logger } from '@nestjs/common';
import { Cron } from '@nestjs/schedule';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { VaccinationAct, ActStatus } from './entities/vaccination-act.entity';
import { User } from '../identity/entities/user.entity';
import { Assignment } from '../identity/entities/assignment.entity';
import { Notification, NotificationStatus } from '../notifications/entities/notification.entity';
import { NotificationChannel } from '../notifications/entities/notification-template.entity';
import { RoleCode } from '../identity/entities/role.entity';

/** Rôles qui reçoivent le rapport de fin de journée d'un vaccinateur. */
const SUPERVISOR_ROLES = [
  RoleCode.NATIONAL_ADMIN,
  RoleCode.HEALTH_AUTHORITY,
  RoleCode.FACILITY_MANAGER,
  RoleCode.MOBILE_TEAM_LEADER,
];

/**
 * Rapport de fin de journée (chantier vaccinateur) : chaque soir, les actes
 * de la journée sont agrégés par vaccinateur et une notification PORTAL est
 * déposée dans la boîte des responsables de sa zone (même structure ou
 * territoire via les affectations). Le rapport est consultable ensuite dans
 * /notifications et /reports/activity.
 *
 * Togo = UTC : le cron à 18:30 UTC = 18:30 locale.
 */
@Injectable()
export class DailyReportService {
  private readonly logger = new Logger(DailyReportService.name);

  constructor(
    @InjectRepository(VaccinationAct) private acts: Repository<VaccinationAct>,
    @InjectRepository(User) private users: Repository<User>,
    @InjectRepository(Assignment) private assignments: Repository<Assignment>,
    @InjectRepository(Notification) private notifications: Repository<Notification>,
  ) {}

  @Cron('30 18 * * *')
  async sendDailyReports() {
    const start = new Date();
    start.setUTCHours(0, 0, 0, 0);
    const reportDate = start.toISOString().slice(0, 10);

    const rows = await this.acts.createQueryBuilder('a')
      .select('a.vaccinator_id', 'vaccinatorId')
      .addSelect('COUNT(*)', 'total')
      .addSelect(`SUM(CASE WHEN a.status = '${ActStatus.ADMINISTERED}' THEN 1 ELSE 0 END)`, 'administered')
      .addSelect(`SUM(CASE WHEN a.status = '${ActStatus.PLANNED}' THEN 1 ELSE 0 END)`, 'planned')
      .where('a.created_at >= :s', { s: start })
      .andWhere('a.vaccinator_id IS NOT NULL')
      .groupBy('a.vaccinator_id')
      .getRawMany<{ vaccinatorId: string; total: string; administered: string; planned: string }>();

    if (rows.length === 0) return { sent: 0 };

    let sent = 0;
    for (const r of rows) {
      const vaccinator = await this.users.findOne({ where: { id: r.vaccinatorId }, relations: ['role'] });
      if (!vaccinator) continue;

      const vaccAssignments = await this.assignments.find({
        where: [{ userId: vaccinator.id }],
      });
      const sids = vaccAssignments.map((a) => a.structureId).filter(Boolean) as string[];
      const tids = vaccAssignments.map((a) => a.territoryId).filter(Boolean) as string[];

      // Responsables : même structure/territoire + rôle superviseur ; à défaut, admins nationaux.
      const qb = this.users.createQueryBuilder('u')
        .leftJoinAndSelect('u.role', 'r')
        .leftJoin('u.assignments', 'as')
        .where('u.status = :st', { st: 'active' })
        .andWhere('u.id != :vid', { vid: vaccinator.id })
        .andWhere('r.code IN (:...roles)', { roles: SUPERVISOR_ROLES });
      if (sids.length || tids.length) {
        const conds: string[] = [];
        const params: Record<string, unknown> = {};
        if (sids.length) { conds.push('as.structure_id IN (:...sids)'); params.sids = sids; }
        if (tids.length) { conds.push('as.territory_id IN (:...tids)'); params.tids = tids; }
        qb.andWhere(`(${conds.join(' OR ')})`, params);
      }
      let recipients = await qb.getMany();
      if (recipients.length === 0) {
        recipients = await this.users.createQueryBuilder('u')
          .leftJoinAndSelect('u.role', 'r')
          .where('u.status = :st', { st: 'active' })
          .andWhere('r.code IN (:...roles)', { roles: [RoleCode.NATIONAL_ADMIN, RoleCode.HEALTH_AUTHORITY] })
          .getMany();
      }

      const name = `${vaccinator.firstName ?? ''} ${vaccinator.lastName ?? ''}`.trim() || vaccinator.username;
      const payload = {
        reportDate,
        vaccinatorId: vaccinator.id,
        vaccinatorName: name,
        total: Number(r.total),
        administered: Number(r.administered),
        planned: Number(r.planned),
      };

      for (const to of recipients) {
        // Idempotence : un rapport par (destinataire, vaccinateur, date).
        const dupe = await this.notifications.createQueryBuilder('n')
          .where('n.recipient_ref = :rr', { rr: to.id })
          .andWhere(`n.payload->>'reportDate' = :d`, { d: reportDate })
          .andWhere(`n.payload->>'vaccinatorId' = :v`, { v: vaccinator.id })
          .getCount();
        if (dupe > 0) continue;

        const n = this.notifications.create({
          channel: NotificationChannel.PORTAL,
          recipientRef: to.id,
          payload,
          status: NotificationStatus.SENT,
          sentAt: new Date(),
        });
        await this.notifications.save(n);
        sent++;
      }
    }
    this.logger.log(`Rapports de fin de journée ${reportDate} : ${sent} notification(s)`);
    return { sent, date: reportDate };
  }
}
