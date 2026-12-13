export enum UserRole {
  REQUESTER = 'REQUESTER',
  TECHNICIAN = 'TECHNICIAN',
  DISPATCHER = 'DISPATCHER',
}

export enum RequestStatus {
  OPEN = 'OPEN',
  ASSIGNED = 'ASSIGNED',
  IN_PROGRESS = 'IN_PROGRESS',
  RESOLVED = 'RESOLVED',
  CLOSED = 'CLOSED',
  CANCELLED = 'CANCELLED',
}

export enum RequestPriority {
  LOW = 'LOW',
  MEDIUM = 'MEDIUM',
  HIGH = 'HIGH',
}

export interface User {
  id: number;
  fullName: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  supportedCategoryIds?: number[]; // for technicians
  createdAt: Date;
}

export interface Category {
  id: number;
  name: string;
  description: string;
  active: boolean;
}

export interface StatusHistory {
  id: number;
  requestId: number;
  oldStatus: RequestStatus | null;
  newStatus: RequestStatus;
  actorId: number;
  timestamp: Date;
  note?: string;
}

export interface ServiceRequest {
  id: number;
  title: string;
  description: string;
  categoryId: number;
  building: string;
  room: string;
  priority: RequestPriority;
  status: RequestStatus;
  requesterId: number;
  assignedTechnicianId: number | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface Feedback {
  id: number;
  requestId: number;
  requesterId: number;
  technicianId: number;
  rating: number; // 1 - 5
  comment?: string;
  createdAt: Date;
}

