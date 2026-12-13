import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { RequestStatus } from '../../common/enums';
import { ServiceRequestEntity } from './service-request.entity';
import { UserEntity } from './user.entity';

@Entity('status_history')
export class StatusHistoryEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int' })
  requestId: number;

  @ManyToOne(() => ServiceRequestEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'requestId' })
  request?: ServiceRequestEntity;

  @Column({ type: 'varchar', length: 30, nullable: true })
  oldStatus: RequestStatus | null;

  @Column({ type: 'varchar', length: 30 })
  newStatus: RequestStatus;

  @Column({ type: 'int' })
  actorId: number;

  @ManyToOne(() => UserEntity)
  @JoinColumn({ name: 'actorId' })
  actor?: UserEntity;

  @CreateDateColumn()
  timestamp: Date;

  @Column({ type: 'text', nullable: true })
  note?: string | null;
}
