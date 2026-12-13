import { entityName } from 'src/common/enums/entity-name.enum';
import {
  Column,
  CreateDateColumn,
  Entity,
  PrimaryGeneratedColumn,
} from 'typeorm';

@Entity(entityName.Webhook_Events)
export class WebhookEvent {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({
    type: 'varchar',
    length: 150,
    unique: true,
  })
  eventId: string;

  @Column({
    type: 'varchar',
    length: 100,
  })
  eventType: string;

  @CreateDateColumn({
    type: 'timestamptz',
  })
  createdAt: Date;
}
