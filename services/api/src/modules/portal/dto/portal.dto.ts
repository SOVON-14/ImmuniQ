import { IsDateString, IsIn, IsOptional, IsString, Matches, MaxLength } from 'class-validator';
import { NotificationChannel } from '../../notifications/entities/notification-template.entity';

export class LinkBeneficiaryDto {
  /** Voie principale : identifiant ImmuniQ. Alternative : identité + téléphone. */
  @IsOptional()
  @IsString()
  @Matches(/^IMQ-[A-Z0-9-]+$/i, { message: 'immuniqId invalide (format IMQ-…)' })
  immuniqId?: string;

  @IsDateString({}, { message: 'birthDate invalide (AAAA-MM-JJ)' })
  birthDate: string;

  // Voie alternative (sans IMQ-id) : nom + naissance + téléphone
  @IsOptional()
  @IsString()
  @MaxLength(100)
  firstName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  lastName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;
}

export class UpdatePreferenceDto {
  @IsIn(['sms', 'push', 'portal', 'email'])
  channel: NotificationChannel;

  @IsOptional()
  optedIn?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phoneOverride?: string;

  @IsOptional()
  @IsIn(['fr', 'ewe'])
  locale?: string;
}
