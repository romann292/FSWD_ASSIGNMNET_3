import { Injectable, Inject } from '@nestjs/common';
import { FIXFLOW_STORE } from '../storage/storage.constants';
import { IFixFlowStorage } from '../storage/storage.interface';
import { User } from '../common/enums';

@Injectable()
export class UsersService {
  constructor(
    @Inject(FIXFLOW_STORE)
    private readonly storage: IFixFlowStorage,
  ) {}

  async create(user: Omit<User, 'id' | 'createdAt'>): Promise<User> {
    return this.storage.createUser(user);
  }

  async findById(id: number): Promise<User | null> {
    return this.storage.findUserById(id);
  }

  async findByEmail(email: string): Promise<User | null> {
    return this.storage.findUserByEmail(email);
  }

  async getAllTechnicians(): Promise<User[]> {
    return this.storage.getAllTechnicians();
  }

  async getAllUsers(): Promise<User[]> {
    return this.storage.getAllUsers();
  }
}

