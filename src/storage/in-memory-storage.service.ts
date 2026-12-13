import { Injectable } from '@nestjs/common';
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
} from '../common/enums';

@Injectable()
export class InMemoryStorageService implements IFixFlowStorage {
  private users: User[] = [];
  private categories: Category[] = [];
  private requests: ServiceRequest[] = [];
  private histories: StatusHistory[] = [];
  private feedbacks: Feedback[] = [];

  private userIdSeq = 1;
  private categoryIdSeq = 1;
  private requestIdSeq = 1;
  private historyIdSeq = 1;
  private feedbackIdSeq = 1;

  async clear(): Promise<void> {
    this.users = [];
    this.categories = [];
    this.requests = [];
    this.histories = [];
    this.feedbacks = [];
    this.userIdSeq = 1;
    this.categoryIdSeq = 1;
    this.requestIdSeq = 1;
    this.historyIdSeq = 1;
    this.feedbackIdSeq = 1;
  }

  // Users
  async createUser(user: Omit<User, 'id' | 'createdAt'>): Promise<User> {
    const newUser: User = {
      ...user,
      id: this.userIdSeq++,
      createdAt: new Date(),
    };
    this.users.push(newUser);
    return { ...newUser };
  }

  async findUserById(id: number): Promise<User | null> {
    const user = this.users.find((u) => u.id === id);
    return user ? { ...user } : null;
  }

  async findUserByEmail(email: string): Promise<User | null> {
    const normalized = email.trim().toLowerCase();
    const user = this.users.find((u) => u.email.toLowerCase() === normalized);
    return user ? { ...user } : null;
  }

  async getAllTechnicians(): Promise<User[]> {
    return this.users
      .filter((u) => u.role === 'TECHNICIAN')
      .map((u) => ({ ...u }));
  }

  async getAllUsers(): Promise<User[]> {
    return this.users.map((u) => ({ ...u }));
  }

  // Categories
  async createCategory(category: Omit<Category, 'id'>): Promise<Category> {
    const newCategory: Category = {
      ...category,
      id: this.categoryIdSeq++,
    };
    this.categories.push(newCategory);
    return { ...newCategory };
  }

  async updateCategory(
    id: number,
    updates: Partial<Omit<Category, 'id'>>,
  ): Promise<Category | null> {
    const cat = this.categories.find((c) => c.id === id);
    if (!cat) return null;
    Object.assign(cat, updates);
    return { ...cat };
  }

  async findCategoryById(id: number): Promise<Category | null> {
    const cat = this.categories.find((c) => c.id === id);
    return cat ? { ...cat } : null;
  }

  async findCategoryByName(name: string): Promise<Category | null> {
    const normalized = name.trim().toLowerCase();
    const cat = this.categories.find(
      (c) => c.name.toLowerCase() === normalized,
    );
    return cat ? { ...cat } : null;
  }

  async listCategories(onlyActive = false): Promise<Category[]> {
    return this.categories
      .filter((c) => (onlyActive ? c.active : true))
      .map((c) => ({ ...c }));
  }

  // Requests
  async createRequest(
    request: Omit<ServiceRequest, 'id' | 'createdAt' | 'updatedAt'>,
  ): Promise<ServiceRequest> {
    const now = new Date();
    const newReq: ServiceRequest = {
      ...request,
      id: this.requestIdSeq++,
      createdAt: now,
      updatedAt: now,
    };
    this.requests.push(newReq);
    return { ...newReq };
  }

  async findRequestById(id: number): Promise<ServiceRequest | null> {
    const req = this.requests.find((r) => r.id === id);
    return req ? { ...req } : null;
  }

  async updateRequest(
    id: number,
    updates: Partial<ServiceRequest>,
  ): Promise<ServiceRequest | null> {
    const req = this.requests.find((r) => r.id === id);
    if (!req) return null;
    Object.assign(req, updates, { updatedAt: new Date() });
    return { ...req };
  }

  async countActiveRequestsForRequester(requesterId: number): Promise<number> {
    return this.requests.filter(
      (r) =>
        r.requesterId === requesterId &&
        r.status !== RequestStatus.CLOSED &&
        r.status !== RequestStatus.CANCELLED,
    ).length;
  }

  async countActiveWorkloadForTechnician(technicianId: number): Promise<number> {
    return this.requests.filter(
      (r) =>
        r.assignedTechnicianId === technicianId &&
        (r.status === RequestStatus.ASSIGNED ||
          r.status === RequestStatus.IN_PROGRESS),
    ).length;
  }

  async findRequests(
    options: StorageFilterOptions,
  ): Promise<PaginatedResult<ServiceRequest>> {
    let filtered = [...this.requests];

    // Scoping
    if (options.requesterId !== undefined) {
      filtered = filtered.filter((r) => r.requesterId === options.requesterId);
    }
    if (options.assignedTechnicianId !== undefined) {
      filtered = filtered.filter(
        (r) => r.assignedTechnicianId === options.assignedTechnicianId,
      );
    }

    // Filters
    if (options.search) {
      const q = options.search.trim().toLowerCase();
      filtered = filtered.filter((r) => r.title.toLowerCase().includes(q));
    }
    if (options.categoryId !== undefined) {
      filtered = filtered.filter((r) => r.categoryId === options.categoryId);
    }
    if (options.status) {
      filtered = filtered.filter((r) => r.status === options.status);
    }
    if (options.priority) {
      filtered = filtered.filter((r) => r.priority === options.priority);
    }

    // Sort newest first (createdAt descending), tie-breaker id descending
    filtered.sort((a, b) => {
      const timeDiff = b.createdAt.getTime() - a.createdAt.getTime();
      if (timeDiff !== 0) return timeDiff;
      return b.id - a.id;
    });

    const total = filtered.length;
    const page = Math.max(1, options.page || 1);
    const limit = Math.min(50, Math.max(1, options.limit || 10));
    const totalPages = Math.ceil(total / limit) || 1;

    const startIndex = (page - 1) * limit;
    const items = filtered.slice(startIndex, startIndex + limit).map((r) => ({ ...r }));

    return {
      items,
      total,
      page,
      limit,
      totalPages,
    };
  }

  async getAllRequests(): Promise<ServiceRequest[]> {
    return this.requests.map((r) => ({ ...r }));
  }

  // Audit history
  async addStatusHistory(
    history: Omit<StatusHistory, 'id' | 'timestamp'>,
  ): Promise<StatusHistory> {
    const newHistory: StatusHistory = {
      ...history,
      id: this.historyIdSeq++,
      timestamp: new Date(),
    };
    this.histories.push(newHistory);
    return { ...newHistory };
  }

  async getRequestHistory(requestId: number): Promise<StatusHistory[]> {
    return this.histories
      .filter((h) => h.requestId === requestId)
      .sort((a, b) => a.timestamp.getTime() - b.timestamp.getTime())
      .map((h) => ({ ...h }));
  }

  // Feedback
  async createFeedback(
    feedback: Omit<Feedback, 'id' | 'createdAt'>,
  ): Promise<Feedback> {
    const newFeedback: Feedback = {
      ...feedback,
      id: this.feedbackIdSeq++,
      createdAt: new Date(),
    };
    this.feedbacks.push(newFeedback);
    return { ...newFeedback };
  }

  async findFeedbackByRequestId(requestId: number): Promise<Feedback | null> {
    const fb = this.feedbacks.find((f) => f.requestId === requestId);
    return fb ? { ...fb } : null;
  }

  async getFeedbackForTechnician(technicianId: number): Promise<Feedback[]> {
    return this.feedbacks
      .filter((f) => f.technicianId === technicianId)
      .map((f) => ({ ...f }));
  }

  async getAllFeedbacks(): Promise<Feedback[]> {
    return this.feedbacks.map((f) => ({ ...f }));
  }
}

