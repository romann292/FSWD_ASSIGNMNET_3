import {
  Injectable,
  Inject,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
  ConflictException,
} from '@nestjs/common';
import { FIXFLOW_STORE } from '../storage/storage.constants';
import { IFixFlowStorage } from '../storage/storage.interface';
import {
  CreateRequestDto,
  UpdateRequestDto,
  AssignRequestDto,
  ResolveRequestDto,
  ReopenRequestDto,
  FeedbackDto,
  QueryRequestsDto,
} from './dto/request.dto';
import {
  User,
  UserRole,
  RequestStatus,
  ServiceRequest,
  StatusHistory,
} from '../common/enums';

@Injectable()
export class RequestsService {
  constructor(
    @Inject(FIXFLOW_STORE)
    private readonly storage: IFixFlowStorage,
  ) {}

  // Single-process concurrency lock helper to ensure check-and-update operations are indivisible
  private mutex = Promise.resolve();
  private async withLock<T>(fn: () => Promise<T>): Promise<T> {
    let release: () => void;
    const nextLock = new Promise<void>((resolve) => {
      release = resolve;
    });
    const currentLock = this.mutex;
    this.mutex = (async () => {
      await currentLock;
      await nextLock;
    })();
    await currentLock;
    try {
      return await fn();
    } finally {
      release!();
    }
  }

  // 1. Create Request
  async create(user: User, dto: CreateRequestDto): Promise<ServiceRequest> {
    return this.withLock(async () => {
      // Validate category exists and is active
      const category = await this.storage.findCategoryById(dto.categoryId);
      if (!category) {
        throw new BadRequestException(
          `Category with ID ${dto.categoryId} does not exist`,
        );
      }
      if (!category.active) {
        throw new BadRequestException(
          `Category "${category.name}" is deactivated and cannot accept new requests`,
        );
      }

      // Check active limit for requester: at most 5 active requests (any status other than CLOSED or CANCELLED)
      const activeCount = await this.storage.countActiveRequestsForRequester(
        user.id,
      );
      if (activeCount >= 5) {
        throw new ConflictException(
          'Requester capacity limit reached: Maximum 5 active requests allowed',
        );
      }

      const newReq = await this.storage.createRequest({
        title: dto.title,
        description: dto.description,
        categoryId: dto.categoryId,
        building: dto.building,
        room: dto.room,
        priority: dto.priority,
        status: RequestStatus.OPEN,
        requesterId: user.id,
        assignedTechnicianId: null,
      });

      // Audit history creation event
      await this.storage.addStatusHistory({
        requestId: newReq.id,
        oldStatus: null,
        newStatus: RequestStatus.OPEN,
        actorId: user.id,
        note: 'Request created',
      });

      return newReq;
    });
  }

  // 2. Edit Request (Owner only, while OPEN only)
  async update(
    id: number,
    user: User,
    dto: UpdateRequestDto,
  ): Promise<ServiceRequest> {
    if (!dto || Object.keys(dto).length === 0) {
      throw new BadRequestException('Update body cannot be empty');
    }

    return this.withLock(async () => {
      const request = await this.storage.findRequestById(id);
      if (!request) {
        throw new NotFoundException(`Request with ID ${id} not found`);
      }

      // Validate authorization before revealing status details
      if (request.requesterId !== user.id) {
        throw new ForbiddenException(
          'You are not authorized to edit this request',
        );
      }

      if (request.status !== RequestStatus.OPEN) {
        throw new ConflictException(
          `Cannot edit request in status "${request.status}". Only OPEN requests can be edited.`,
        );
      }

      if (dto.categoryId !== undefined) {
        const cat = await this.storage.findCategoryById(dto.categoryId);
        if (!cat) {
          throw new BadRequestException(
            `Category with ID ${dto.categoryId} does not exist`,
          );
        }
        if (!cat.active) {
          throw new BadRequestException(
            `Category "${cat.name}" is deactivated`,
          );
        }
      }

      const updated = await this.storage.updateRequest(id, dto);
      return updated!;
    });
  }

  // 3. Cancel Request (Owner only, while OPEN only)
  async cancel(id: number, user: User): Promise<ServiceRequest> {
    return this.withLock(async () => {
      const request = await this.storage.findRequestById(id);
      if (!request) {
        throw new NotFoundException(`Request with ID ${id} not found`);
      }

      // Authorization check
      if (request.requesterId !== user.id) {
        throw new ForbiddenException(
          'You are not authorized to cancel this request',
        );
      }

      if (request.status !== RequestStatus.OPEN) {
        throw new ConflictException(
          `Cannot cancel request in status "${request.status}". Only OPEN requests can be cancelled.`,
        );
      }

      const updated = await this.storage.updateRequest(id, {
        status: RequestStatus.CANCELLED,
      });

      await this.storage.addStatusHistory({
        requestId: id,
        oldStatus: RequestStatus.OPEN,
        newStatus: RequestStatus.CANCELLED,
        actorId: user.id,
        note: 'Request cancelled by requester',
      });

      return updated!;
    });
  }

  // 4. Assign Request (Dispatcher only, from OPEN to ASSIGNED)
  async assign(
    id: number,
    user: User,
    dto: AssignRequestDto,
  ): Promise<ServiceRequest> {
    return this.withLock(async () => {
      const request = await this.storage.findRequestById(id);
      if (!request) {
        throw new NotFoundException(`Request with ID ${id} not found`);
      }

      if (request.status !== RequestStatus.OPEN) {
        throw new ConflictException(
          `Cannot assign request in status "${request.status}". Only OPEN requests can be assigned.`,
        );
      }

      // Verify technician
      const tech = await this.storage.findUserById(dto.technicianId);
      if (!tech || tech.role !== UserRole.TECHNICIAN) {
        throw new BadRequestException(
          `User with ID ${dto.technicianId} is not a valid technician`,
        );
      }

      // Check technician supported categories
      if (
        !tech.supportedCategoryIds ||
        !tech.supportedCategoryIds.includes(request.categoryId)
      ) {
        throw new BadRequestException(
          `Technician does not support category ID ${request.categoryId}`,
        );
      }

      // Check technician capacity: at most 3 ASSIGNED or IN_PROGRESS
      const activeWorkload = await this.storage.countActiveWorkloadForTechnician(
        tech.id,
      );
      if (activeWorkload >= 3) {
        throw new ConflictException(
          `Technician capacity limit reached: Technician already has ${activeWorkload} active jobs (max 3)`,
        );
      }

      const updated = await this.storage.updateRequest(id, {
        status: RequestStatus.ASSIGNED,
        assignedTechnicianId: tech.id,
      });

      await this.storage.addStatusHistory({
        requestId: id,
        oldStatus: RequestStatus.OPEN,
        newStatus: RequestStatus.ASSIGNED,
        actorId: user.id,
        note: `Assigned to technician ${tech.fullName} (ID: ${tech.id})`,
      });

      return updated!;
    });
  }

  // 5. Start Work (Assigned technician only, from ASSIGNED to IN_PROGRESS)
  async start(id: number, user: User): Promise<ServiceRequest> {
    return this.withLock(async () => {
      const request = await this.storage.findRequestById(id);
      if (!request) {
        throw new NotFoundException(`Request with ID ${id} not found`);
      }

      // Ownership / assignment check
      if (request.assignedTechnicianId !== user.id) {
        throw new ForbiddenException(
          'You are not the assigned technician for this request',
        );
      }

      if (request.status !== RequestStatus.ASSIGNED) {
        throw new ConflictException(
          `Cannot start request in status "${request.status}". Status must be ASSIGNED.`,
        );
      }

      const updated = await this.storage.updateRequest(id, {
        status: RequestStatus.IN_PROGRESS,
      });

      await this.storage.addStatusHistory({
        requestId: id,
        oldStatus: RequestStatus.ASSIGNED,
        newStatus: RequestStatus.IN_PROGRESS,
        actorId: user.id,
        note: 'Technician started work',
      });

      return updated!;
    });
  }

  // 6. Resolve Work (Assigned technician only, from IN_PROGRESS to RESOLVED)
  async resolve(
    id: number,
    user: User,
    dto: ResolveRequestDto,
  ): Promise<ServiceRequest> {
    return this.withLock(async () => {
      const request = await this.storage.findRequestById(id);
      if (!request) {
        throw new NotFoundException(`Request with ID ${id} not found`);
      }

      // Ownership check
      if (request.assignedTechnicianId !== user.id) {
        throw new ForbiddenException(
          'You are not the assigned technician for this request',
        );
      }

      if (request.status !== RequestStatus.IN_PROGRESS) {
        throw new ConflictException(
          `Cannot resolve request in status "${request.status}". Work must be IN_PROGRESS before resolving.`,
        );
      }

      const updated = await this.storage.updateRequest(id, {
        status: RequestStatus.RESOLVED,
      });

      await this.storage.addStatusHistory({
        requestId: id,
        oldStatus: RequestStatus.IN_PROGRESS,
        newStatus: RequestStatus.RESOLVED,
        actorId: user.id,
        note: dto.resolutionNote,
      });

      return updated!;
    });
  }

  // 7. Close Request (Owning requester only, from RESOLVED to CLOSED)
  async close(id: number, user: User): Promise<ServiceRequest> {
    return this.withLock(async () => {
      const request = await this.storage.findRequestById(id);
      if (!request) {
        throw new NotFoundException(`Request with ID ${id} not found`);
      }

      // Authorization check
      if (request.requesterId !== user.id) {
        throw new ForbiddenException(
          'You are not authorized to close this request',
        );
      }

      if (request.status !== RequestStatus.RESOLVED) {
        throw new ConflictException(
          `Cannot close request in status "${request.status}". Request must be RESOLVED.`,
        );
      }

      const updated = await this.storage.updateRequest(id, {
        status: RequestStatus.CLOSED,
      });

      await this.storage.addStatusHistory({
        requestId: id,
        oldStatus: RequestStatus.RESOLVED,
        newStatus: RequestStatus.CLOSED,
        actorId: user.id,
        note: 'Requester confirmed completion and closed request',
      });

      return updated!;
    });
  }

  // 8. Reopen Request (Owning requester only, from RESOLVED to OPEN)
  async reopen(
    id: number,
    user: User,
    dto: ReopenRequestDto,
  ): Promise<ServiceRequest> {
    return this.withLock(async () => {
      const request = await this.storage.findRequestById(id);
      if (!request) {
        throw new NotFoundException(`Request with ID ${id} not found`);
      }

      // Authorization check
      if (request.requesterId !== user.id) {
        throw new ForbiddenException(
          'You are not authorized to reopen this request',
        );
      }

      if (request.status !== RequestStatus.RESOLVED) {
        throw new ConflictException(
          `Cannot reopen request in status "${request.status}". Only RESOLVED requests can be reopened.`,
        );
      }

      // Check active limit for requester: if owner already has 5 active requests, reject reopen!
      const activeCount = await this.storage.countActiveRequestsForRequester(
        user.id,
      );
      // Note: in RESOLVED state, the request is already active in countActiveRequestsForRequester,
      // but if the owner had 5 active requests (including or not), let's ensure count <= 5.
      // Reopen keeps it active, but if activeCount >= 5, verify whether it exceeds limit:
      if (activeCount > 5) {
        throw new ConflictException(
          'Requester capacity limit reached: Maximum 5 active requests allowed',
        );
      }

      // Reopening clears the current assignment and sets status to OPEN
      const previousTechnicianId = request.assignedTechnicianId;
      const updated = await this.storage.updateRequest(id, {
        status: RequestStatus.OPEN,
        assignedTechnicianId: null,
      });

      await this.storage.addStatusHistory({
        requestId: id,
        oldStatus: RequestStatus.RESOLVED,
        newStatus: RequestStatus.OPEN,
        actorId: user.id,
        note: `Reopened (Previous Tech ID: ${previousTechnicianId}). Reason: ${dto.reason}`,
      });

      return updated!;
    });
  }

  // 9. Submit Feedback (Owning requester only, on CLOSED request only)
  async submitFeedback(id: number, user: User, dto: FeedbackDto) {
    return this.withLock(async () => {
      const request = await this.storage.findRequestById(id);
      if (!request) {
        throw new NotFoundException(`Request with ID ${id} not found`);
      }

      // Check ownership
      if (request.requesterId !== user.id) {
        throw new ForbiddenException(
          'You are not authorized to submit feedback for this request',
        );
      }

      // Check CLOSED status
      if (request.status !== RequestStatus.CLOSED) {
        throw new ConflictException(
          `Cannot submit feedback for request in status "${request.status}". Request must be CLOSED.`,
        );
      }

      // Check duplicate feedback
      const existing = await this.storage.findFeedbackByRequestId(id);
      if (existing) {
        throw new ConflictException(
          'Feedback has already been submitted for this request',
        );
      }

      // Identify technician who completed the final successful repair
      // Look up status history for IN_PROGRESS -> RESOLVED events
      const histories = await this.storage.getRequestHistory(id);
      const resolveEvents = histories.filter(
        (h) =>
          h.oldStatus === RequestStatus.IN_PROGRESS &&
          h.newStatus === RequestStatus.RESOLVED,
      );

      let completingTechnicianId = request.assignedTechnicianId;
      if (resolveEvents.length > 0) {
        // Last resolution event actor
        completingTechnicianId = resolveEvents[resolveEvents.length - 1].actorId;
      }

      if (!completingTechnicianId) {
        throw new BadRequestException(
          'Could not determine completing technician for feedback attribution',
        );
      }

      const feedback = await this.storage.createFeedback({
        requestId: id,
        requesterId: user.id,
        technicianId: completingTechnicianId,
        rating: dto.rating,
        comment: dto.comment,
      });

      return feedback;
    });
  }

  // 10. List requests (Scoped by role + search + filters + pagination)
  async findAll(user: User, query: QueryRequestsDto) {
    let requesterId: number | undefined = undefined;
    let assignedTechnicianId: number | undefined = undefined;

    if (user.role === UserRole.REQUESTER) {
      requesterId = user.id;
    } else if (user.role === UserRole.TECHNICIAN) {
      assignedTechnicianId = user.id;
    }
    // DISPATCHER sees all requests (neither requesterId nor assignedTechnicianId set)

    return this.storage.findRequests({
      search: query.search,
      categoryId: query.categoryId,
      status: query.status,
      priority: query.priority,
      requesterId,
      assignedTechnicianId,
      page: query.page || 1,
      limit: query.limit || 10,
    });
  }

  // 11. Get Request Details (Scoped)
  async findOne(id: number, user: User) {
    const request = await this.storage.findRequestById(id);
    if (!request) {
      throw new NotFoundException(`Request with ID ${id} not found`);
    }

    // Role-based access validation
    if (user.role === UserRole.REQUESTER && request.requesterId !== user.id) {
      throw new ForbiddenException(
        'You are not authorized to view this request',
      );
    }

    if (
      user.role === UserRole.TECHNICIAN &&
      request.assignedTechnicianId !== user.id
    ) {
      throw new ForbiddenException(
        'You are not authorized to view this request',
      );
    }

    // Get assignment technician details if present
    let assignedTechnician: Partial<User> | null = null;
    if (request.assignedTechnicianId) {
      const tech = await this.storage.findUserById(request.assignedTechnicianId);
      if (tech) {
        const { passwordHash, ...safeTech } = tech;
        assignedTechnician = safeTech;
      }
    }

    // Chronological status history
    const history = await this.storage.getRequestHistory(id);

    // Feedback if any
    const feedback = await this.storage.findFeedbackByRequestId(id);

    return {
      ...request,
      assignedTechnician,
      history,
      feedback,
    };
  }
}

