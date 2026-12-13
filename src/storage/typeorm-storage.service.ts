import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  IFixFlowStorage,
  PaginatedResult,
  StorageFilterOptions,
} from './storage.interface';
import {
  User,
  Category,
  ServiceRequest,
  StatusHistory,
  Feedback,
  RequestStatus,
  UserRole,
} from '../common/enums';
import {
  UserEntity,
  CategoryEntity,
  ServiceRequestEntity,
  StatusHistoryEntity,
  FeedbackEntity,
} from '../database/entities';

@Injectable()
export class TypeOrmStorageService implements IFixFlowStorage {
  constructor(
    @InjectRepository(UserEntity)
    private readonly userRepo: Repository<UserEntity>,
    @InjectRepository(CategoryEntity)
    private readonly categoryRepo: Repository<CategoryEntity>,
    @InjectRepository(ServiceRequestEntity)
    private readonly requestRepo: Repository<ServiceRequestEntity>,
    @InjectRepository(StatusHistoryEntity)
    private readonly historyRepo: Repository<StatusHistoryEntity>,
    @InjectRepository(FeedbackEntity)
    private readonly feedbackRepo: Repository<FeedbackEntity>,
  ) {}

  private toUser(entity: UserEntity): User {
    return {
      id: entity.id,
      fullName: entity.fullName,
      email: entity.email,
      passwordHash: entity.passwordHash,
      role: entity.role,
      supportedCategoryIds: entity.supportedCategoryIds ?? undefined,
      createdAt: new Date(entity.createdAt),
    };
  }

  private toCategory(entity: CategoryEntity): Category {
    return {
      id: entity.id,
      name: entity.name,
      description: entity.description,
      active: Boolean(entity.active),
    };
  }

  private toRequest(entity: ServiceRequestEntity): ServiceRequest {
    return {
      id: entity.id,
      title: entity.title,
      description: entity.description,
      categoryId: entity.categoryId,
      building: entity.building,
      room: entity.room,
      priority: entity.priority,
      status: entity.status,
      requesterId: entity.requesterId,
      assignedTechnicianId: entity.assignedTechnicianId ?? null,
      createdAt: new Date(entity.createdAt),
      updatedAt: new Date(entity.updatedAt),
    };
  }

  private toHistory(entity: StatusHistoryEntity): StatusHistory {
    return {
      id: entity.id,
      requestId: entity.requestId,
      oldStatus: entity.oldStatus ?? null,
      newStatus: entity.newStatus,
      actorId: entity.actorId,
      timestamp: new Date(entity.timestamp),
      note: entity.note ?? undefined,
    };
  }

  private toFeedback(entity: FeedbackEntity): Feedback {
    return {
      id: entity.id,
      requestId: entity.requestId,
      requesterId: entity.requesterId,
      technicianId: entity.technicianId,
      rating: entity.rating,
      comment: entity.comment ?? undefined,
      createdAt: new Date(entity.createdAt),
    };
  }

  async clear(): Promise<void> {
    await this.feedbackRepo.createQueryBuilder().delete().execute();
    await this.historyRepo.createQueryBuilder().delete().execute();
    await this.requestRepo.createQueryBuilder().delete().execute();
    await this.userRepo.createQueryBuilder().delete().execute();
    await this.categoryRepo.createQueryBuilder().delete().execute();
  }

  // Users
  async createUser(user: Omit<User, 'id' | 'createdAt'>): Promise<User> {
    const entity = this.userRepo.create({
      fullName: user.fullName,
      email: user.email,
      passwordHash: user.passwordHash,
      role: user.role,
      supportedCategoryIds: user.supportedCategoryIds ?? null,
    });
    const saved = await this.userRepo.save(entity);
    return this.toUser(saved);
  }

  async findUserById(id: number): Promise<User | null> {
    const entity = await this.userRepo.findOne({ where: { id } });
    return entity ? this.toUser(entity) : null;
  }

  async findUserByEmail(email: string): Promise<User | null> {
    const normalized = email.trim().toLowerCase();
    const entity = await this.userRepo
      .createQueryBuilder('u')
      .where('LOWER(u.email) = :email', { email: normalized })
      .getOne();
    return entity ? this.toUser(entity) : null;
  }

  async getAllTechnicians(): Promise<User[]> {
    const entities = await this.userRepo.find({
      where: { role: UserRole.TECHNICIAN },
      order: { id: 'ASC' },
    });
    return entities.map((e) => this.toUser(e));
  }

  async getAllUsers(): Promise<User[]> {
    const entities = await this.userRepo.find({ order: { id: 'ASC' } });
    return entities.map((e) => this.toUser(e));
  }

  // Categories
  async createCategory(category: Omit<Category, 'id'>): Promise<Category> {
    const entity = this.categoryRepo.create(category);
    const saved = await this.categoryRepo.save(entity);
    return this.toCategory(saved);
  }

  async updateCategory(
    id: number,
    updates: Partial<Omit<Category, 'id'>>,
  ): Promise<Category | null> {
    const existing = await this.categoryRepo.findOne({ where: { id } });
    if (!existing) return null;
    Object.assign(existing, updates);
    const saved = await this.categoryRepo.save(existing);
    return this.toCategory(saved);
  }

  async findCategoryById(id: number): Promise<Category | null> {
    const entity = await this.categoryRepo.findOne({ where: { id } });
    return entity ? this.toCategory(entity) : null;
  }

  async findCategoryByName(name: string): Promise<Category | null> {
    const normalized = name.trim().toLowerCase();
    const entity = await this.categoryRepo
      .createQueryBuilder('c')
      .where('LOWER(c.name) = :name', { name: normalized })
      .getOne();
    return entity ? this.toCategory(entity) : null;
  }

  async listCategories(onlyActive = false): Promise<Category[]> {
    const entities = onlyActive
      ? await this.categoryRepo.find({ where: { active: true }, order: { id: 'ASC' } })
      : await this.categoryRepo.find({ order: { id: 'ASC' } });
    return entities.map((e) => this.toCategory(e));
  }

  // Requests
  async createRequest(
    request: Omit<ServiceRequest, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<ServiceRequest> {
    const entity = this.requestRepo.create({
      ...request,
      assignedTechnicianId: request.assignedTechnicianId ?? null,
    });
    const saved = await this.requestRepo.save(entity);
    return this.toRequest(saved);
  }

  async findRequestById(id: number): Promise<ServiceRequest | null> {
    const entity = await this.requestRepo.findOne({ where: { id } });
    return entity ? this.toRequest(entity) : null;
  }

  async updateRequest(
    id: number,
    updates: Partial<ServiceRequest>,
  ): Promise<ServiceRequest | null> {
    const existing = await this.requestRepo.findOne({ where: { id } });
    if (!existing) return null;
    Object.assign(existing, updates);
    const saved = await this.requestRepo.save(existing);
    return this.toRequest(saved);
  }

  async countActiveRequestsForRequester(requesterId: number): Promise<number> {
    return this.requestRepo
      .createQueryBuilder('r')
      .where('r.requesterId = :requesterId', { requesterId })
      .andWhere('r.status NOT IN (:...inactive)', {
        inactive: [RequestStatus.CLOSED, RequestStatus.CANCELLED],
      })
      .getCount();
  }

  async countActiveWorkloadForTechnician(technicianId: number): Promise<number> {
    return this.requestRepo
      .createQueryBuilder('r')
      .where('r.assignedTechnicianId = :technicianId', { technicianId })
      .andWhere('r.status IN (:...active)', {
        active: [RequestStatus.ASSIGNED, RequestStatus.IN_PROGRESS],
      })
      .getCount();
  }

  async findRequests(
    options: StorageFilterOptions,
  ): Promise<PaginatedResult<ServiceRequest>> {
    const qb = this.requestRepo.createQueryBuilder('r');

    if (options.requesterId !== undefined) {
      qb.andWhere('r.requesterId = :requesterId', {
        requesterId: options.requesterId,
      });
    }
    if (options.assignedTechnicianId !== undefined) {
      qb.andWhere('r.assignedTechnicianId = :assignedTechnicianId', {
        assignedTechnicianId: options.assignedTechnicianId,
      });
    }
    if (options.search) {
      qb.andWhere('LOWER(r.title) LIKE :search', {
        search: `%${options.search.trim().toLowerCase()}%`,
      });
    }
    if (options.categoryId !== undefined) {
      qb.andWhere('r.categoryId = :categoryId', {
        categoryId: options.categoryId,
      });
    }
    if (options.status) {
      qb.andWhere('r.status = :status', { status: options.status });
    }
    if (options.priority) {
      qb.andWhere('r.priority = :priority', { priority: options.priority });
    }

    const page = Math.max(1, options.page || 1);
    const limit = Math.min(50, Math.max(1, options.limit || 10));

    qb.orderBy('r.createdAt', 'DESC')
      .addOrderBy('r.id', 'DESC')
      .skip((page - 1) * limit)
      .take(limit);

    const [entities, total] = await qb.getManyAndCount();
    const totalPages = Math.ceil(total / limit) || 1;

    return {
      items: entities.map((e) => this.toRequest(e)),
      total,
      page,
      limit,
      totalPages,
    };
  }

  async getAllRequests(): Promise<ServiceRequest[]> {
    const entities = await this.requestRepo.find({ order: { id: 'ASC' } });
    return entities.map((e) => this.toRequest(e));
  }

  // Audit history
  async addStatusHistory(
    history: Omit<StatusHistory, 'id' | 'timestamp'>,
  ): Promise<StatusHistory> {
    const entity = this.historyRepo.create({
      requestId: history.requestId,
      oldStatus: history.oldStatus ?? null,
      newStatus: history.newStatus,
      actorId: history.actorId,
      note: history.note ?? null,
    });
    const saved = await this.historyRepo.save(entity);
    return this.toHistory(saved);
  }

  async getRequestHistory(requestId: number): Promise<StatusHistory[]> {
    const entities = await this.historyRepo.find({
      where: { requestId },
      order: { timestamp: 'ASC', id: 'ASC' },
    });
    return entities.map((e) => this.toHistory(e));
  }

  // Feedback
  async createFeedback(
    feedback: Omit<Feedback, 'id' | 'createdAt'>,
  ): Promise<Feedback> {
    const entity = this.feedbackRepo.create({
      requestId: feedback.requestId,
      requesterId: feedback.requesterId,
      technicianId: feedback.technicianId,
      rating: feedback.rating,
      comment: feedback.comment ?? null,
    });
    const saved = await this.feedbackRepo.save(entity);
    return this.toFeedback(saved);
  }

  async findFeedbackByRequestId(requestId: number): Promise<Feedback | null> {
    const entity = await this.feedbackRepo.findOne({ where: { requestId } });
    return entity ? this.toFeedback(entity) : null;
  }

  async getFeedbackForTechnician(technicianId: number): Promise<Feedback[]> {
    const entities = await this.feedbackRepo.find({
      where: { technicianId },
      order: { id: 'ASC' },
    });
    return entities.map((e) => this.toFeedback(e));
  }

  async getAllFeedbacks(): Promise<Feedback[]> {
    const entities = await this.feedbackRepo.find({ order: { id: 'ASC' } });
    return entities.map((e) => this.toFeedback(e));
  }
}
