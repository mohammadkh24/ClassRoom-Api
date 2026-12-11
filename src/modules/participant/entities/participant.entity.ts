import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
  Index,
} from 'typeorm';

import { User } from '../../user/entities/user.entity';
import { Meeting } from '../../meeting/entities/meeting.entity';
import { ParticipantRole } from '../enums/participant-role.enum';
import { ParticipantStatus } from '../enums/participant-status.enum';
import { entityName } from 'src/common/enums/entity-name.enum';

@Entity(entityName.Participant)
@Index(['meetingId', 'userId'], { unique: true })
@Index(['guestId'], { unique: true })
export class Participant {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'meeting_id', type: 'uuid' })
  meetingId: string;

  @ManyToOne(() => Meeting, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'meeting_id' })
  meeting: Meeting;

  @Column({ name: 'user_id', type: 'uuid', nullable: true })
  userId: string | null;

  @ManyToOne(() => User, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'user_id' })
  user: User | null;

  @Column({
    name: 'guest_id',
    type: 'uuid',
    nullable: true,
  })
  guestId: string | null;

  @Column({
    name: 'guest_token_hash',
    type: 'varchar',
    length: 255,
    nullable: true,
    select: false,
  })
  guestTokenHash: string | null;

  @Column({
    name: 'guest_name',
    type: 'varchar',
    length: 100,
    nullable: true,
  })
  guestName: string | null;

  @Column({
    type: 'enum',
    enum: ParticipantRole,
    default: ParticipantRole.PARTICIPANT,
  })
  role: ParticipantRole;

  @Column({
    type: 'enum',
    enum: ParticipantStatus,
    default: ParticipantStatus.JOINED,
  })
  status: ParticipantStatus;

  @Column({
    name: 'joined_at',
    type: 'timestamptz',
    default: () => 'CURRENT_TIMESTAMP',
  })
  joinedAt: Date;

  @Column({ name: 'left_at', type: 'timestamptz', nullable: true })
  leftAt: Date | null;

  @CreateDateColumn({ name: 'created_at' })
  createdAt: Date;

  @UpdateDateColumn({ name: 'updated_at' })
  updatedAt: Date;
}
