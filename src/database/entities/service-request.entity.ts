import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  ManyToOne,
  JoinColumn,
} from 'typeorm';
import { RequestPriority, RequestStatus } from '../../common/enums';
import { CategoryEntity } from './category.entity';
import { UserEntity } from './user.entity';

@Entity('service_requests')
export class ServiceRequestEntity {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'varchar', length: 255 })
  title: string;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'int' })
  categoryId: number;

  @ManyToOne(() => CategoryEntity)
  @JoinColumn({ name: 'categoryId' })
  category?: CategoryEntity;

  @Column({ type: 'varchar', length: 120 })
  building: string;

  @Column({ type: 'varchar', length: 120 })
  room: string;

  @Column({ type: 'varchar', length: 30 })
  priority: RequestPriority;

  @Column({ type: 'varchar', length: 30 })
  status: RequestStatus;

  @Column({ type: 'int' })
  requesterId: number;

  @ManyToOne(() => UserEntity)
  @JoinColumn({ name: 'requesterId' })
  requester?: UserEntity;

  @Column({ type: 'int', nullable: true })
  assignedTechnicianId: number | null;

  @ManyToOne(() => UserEntity, { nullable: true })
  @JoinColumn({ name: 'assignedTechnicianId' })
  assignedTechnician?: UserEntity | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
