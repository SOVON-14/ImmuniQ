import {
  IsString, IsNotEmpty, IsOptional, IsEnum, IsInt, IsDateString, IsUUID, Min, IsNumber,
} from 'class-validator';
import { ActStatus, ActSource } from '../entities/vaccination-act.entity';
import { AdverseEventSeverity } from '../entities/adverse-event.entity';

export class CreateActDto {
  @IsString() @IsOptional()
  localId?: string; // idempotence sync hors ligne (format libre, ex. "op-…")

  @IsUUID()
  beneficiaryId: string;

  /** Vaccin administré — obligatoire sauf si `productId` est fourni (supplément/médicament de campagne). */
  @IsUUID() @IsOptional()
  vaccineId?: string;

  /** Supplément ou médicament administré (vitamine A, albendazole…) — alternative à vaccineId. */
  @IsUUID() @IsOptional()
  productId?: string;

  @IsUUID() @IsOptional()
  presentationId?: string;

  @IsInt() @Min(1) @IsOptional()
  doseNumber?: number;

  @IsUUID() @IsOptional()
  ruleId?: string;

  @IsUUID() @IsOptional()
  referentialId?: string;

  @IsDateString() @IsOptional()
  administeredAt?: string;

  @IsUUID() @IsOptional()
  structureId?: string;

  @IsUUID() @IsOptional()
  campaignId?: string;

  @IsUUID() @IsOptional()
  lotId?: string;

  @IsString() @IsOptional()
  lotNumber?: string;

  @IsString() @IsOptional()
  site?: string;

  @IsString() @IsOptional()
  route?: string;

  @IsEnum(ActStatus) @IsOptional()
  status?: ActStatus;

  @IsEnum(ActSource) @IsOptional()
  source?: ActSource;

  @IsString() @IsOptional()
  notes?: string;

  /** Température corporelle (°C) relevée avant l'acte — aide à la décision clinique. */
  @IsNumber() @Min(30) @IsOptional()
  temperatureC?: number;

  /** Coordonnées GPS du lieu d'administration (optionnel). */
  @IsNumber() @IsOptional()
  latitude?: number;

  @IsNumber() @IsOptional()
  longitude?: number;
}

export class UpdateActDto {
  @IsDateString() @IsOptional()
  administeredAt?: string;

  @IsUUID() @IsOptional()
  structureId?: string;

  @IsUUID() @IsOptional()
  presentationId?: string;

  @IsUUID() @IsOptional()
  lotId?: string;

  @IsString() @IsOptional()
  lotNumber?: string;

  @IsString() @IsOptional()
  site?: string;

  @IsString() @IsOptional()
  route?: string;

  @IsString() @IsOptional()
  notes?: string;
}

export class TransitionActDto {
  @IsEnum(ActStatus)
  status: ActStatus; // administered | not_performed | cancelled | planned

  @IsDateString() @IsOptional()
  administeredAt?: string;

  @IsString() @IsNotEmpty()
  reason: string; // motif obligatoire pour not_performed / cancelled / correction
}

export class DeclareAdverseEventDto {
  @IsUUID() @IsOptional()
  actId?: string;

  @IsUUID()
  beneficiaryId: string;

  @IsEnum(AdverseEventSeverity)
  severity: AdverseEventSeverity;

  @IsString() @IsNotEmpty()
  description: string;

  @IsDateString() @IsOptional()
  occurredAt?: string;
}

export class ListActsQuery {
  @IsUUID() @IsOptional()
  beneficiaryId?: string;

  @IsUUID() @IsOptional()
  vaccineId?: string;

  @IsEnum(ActStatus) @IsOptional()
  status?: ActStatus;

  @IsDateString() @IsOptional()
  from?: string;

  @IsDateString() @IsOptional()
  to?: string;
}
