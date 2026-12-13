
import {
    Column,
    CreateDateColumn,
    Entity,
    Index,
    JoinColumn,
    ManyToOne,
    PrimaryGeneratedColumn,
  } from 'typeorm';
  
  import { Meeting } from '../../meeting/entities/meeting.entity';
  import { Participant } from '../../participant/entities/participant.entity';
  
  @Entity('attendances')
  @Index(['meetingId', 'participantId'], { unique: true })
  export class Attendance {
    @PrimaryGeneratedColumn('uuid')
    id: string;
  
    @Column({ type: 'uuid' })
    meetingId: string;
  
    @ManyToOne(() => Meeting, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'meetingId' })
    meeting: Meeting;
  
    @Column({ type: 'uuid' })
    participantId: string;
  
    @ManyToOne(() => Participant, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'participantId' })
    participant: Participant;
  
    @Column({ type: 'timestamptz' })
    joinedAt: Date;
  
    @Column({ type: 'timestamptz', nullable: true })
    leftAt: Date | null;
  
    @Column({ type: 'int', default: 0 })
    durationSeconds: number;
  
    @CreateDateColumn({ type: 'timestamptz' })
    createdAt: Date;
  }
  