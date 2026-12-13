import {
  User,
  Category,
  ServiceRequest,
  StatusHistory,
  Feedback,
  RequestStatus,
  RequestPriority,
} from '../common/enums';

export interface StorageFilterOptions {
  search?: string;
  categoryId?: number;
  status?: RequestStatus;
  priority?: RequestPriority;
  requesterId?: number;
  assignedTechnicianId?: number;
  page: number;
  limit: number;
}

export interface PaginatedResult<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export interface IFixFlowStorage {
  // Users
  createUser(user: Omit<User, 'id' | 'createdAt'>): Promise<User>;
  findUserById(id: number): Promise<User | null>;
  findUserByEmail(email: string): Promise<User | null>;
  getAllTechnicians(): Promise<User[]>;
  getAllUsers(): Promise<User[]>;

  // Categories
  createCategory(category: Omit<Category, 'id'>): Promise<Category>;
  updateCategory(id: number, updates: Partial<Omit<Category, 'id'>>): Promise<Category | null>;
  findCategoryById(id: number): Promise<Category | null>;
  findCategoryByName(name: string): Promise<Category | null>;
  listCategories(onlyActive?: boolean): Promise<Category[]>;

  // Requests
  createRequest(request: Omit<ServiceRequest, 'id' | 'createdAt' | 'updatedAt'>): Promise<ServiceRequest>;
  findRequestById(id: number): Promise<ServiceRequest | null>;
  updateRequest(id: number, updates: Partial<ServiceRequest>): Promise<ServiceRequest | null>;
  countActiveRequestsForRequester(requesterId: number): Promise<number>;
  countActiveWorkloadForTechnician(technicianId: number): Promise<number>;
  findRequests(options: StorageFilterOptions): Promise<PaginatedResult<ServiceRequest>>;
  getAllRequests(): Promise<ServiceRequest[]>;

  // History / Audit
  addStatusHistory(history: Omit<StatusHistory, 'id' | 'timestamp'>): Promise<StatusHistory>;
  getRequestHistory(requestId: number): Promise<StatusHistory[]>;

  // Feedback
  createFeedback(feedback: Omit<Feedback, 'id' | 'createdAt'>): Promise<Feedback>;
  findFeedbackByRequestId(requestId: number): Promise<Feedback | null>;
  getFeedbackForTechnician(technicianId: number): Promise<Feedback[]>;
  getAllFeedbacks(): Promise<Feedback[]>;

  // Reset / Seeding
  clear(): Promise<void>;
}

