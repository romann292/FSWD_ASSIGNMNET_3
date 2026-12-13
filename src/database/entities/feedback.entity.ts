import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { ServiceRequestEntity } from './service-request.entity';
import { UserEntity } from './user.entity';

@Entity('feedbacks')
export class FeedbackEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int', unique: true })
  requestId: number;

  @ManyToOne(() => ServiceRequestEntity, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'requestId' })
  request?: ServiceRequestEntity;

  @Column({ type: 'int' })
  requesterId: number;

  @ManyToOne(() => UserEntity)
  @JoinColumn({ name: 'requesterId' })
  requester?: UserEntity;

  @Column({ type: 'int' })
  technicianId: number;

  @ManyToOne(() => UserEntity)
  @JoinColumn({ name: 'technicianId' })
  technician?: UserEntity;

  @Column({ type: 'int' })
  rating: number;

  @Column({ type: 'text', nullable: true })
  comment?: string | null;

  @CreateDateColumn()
  createdAt: Date;
}
