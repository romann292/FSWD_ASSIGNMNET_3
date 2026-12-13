import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import * as fs from 'fs';
import * as path from 'path';
import { AppModule } from '../src/app.module';
import { FIXFLOW_STORE } from '../src/storage/storage.constants';
import { IFixFlowStorage } from '../src/storage/storage.interface';
import {
  UserRole,
  RequestPriority,
  RequestStatus,
} from '../src/common/enums';

describe('Database Persistence Integration (SQLite via TypeORM)', () => {
  const testDbRelativePath = 'data/test-persistence.sqlite';
  const testDbFullPath = path.resolve(process.cwd(), testDbRelativePath);
  const originalDbPath = process.env.DB_PATH;

  beforeAll(() => {
    if (fs.existsSync(testDbFullPath)) {
      fs.unlinkSync(testDbFullPath);
    }
    process.env.DB_PATH = testDbRelativePath;
  });

  afterAll(() => {
    if (originalDbPath === undefined) {
      delete process.env.DB_PATH;
    } else {
      process.env.DB_PATH = originalDbPath;
    }
    if (fs.existsSync(testDbFullPath)) {
      fs.unlinkSync(testDbFullPath);
    }
  });

  it('should persist data to disk and reload it across application restarts', async () => {
    // 1. Boot first app instance and write records
    const module1: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    const app1: INestApplication = module1.createNestApplication();
    await app1.init();

    const store1 = app1.get<IFixFlowStorage>(FIXFLOW_STORE);
    await store1.clear();

    const category = await store1.createCategory({
      name: 'HVAC',
      description: 'Heating, ventilation, and air conditioning',
      active: true,
    });

    const user = await store1.createUser({
      fullName: 'Persistent Tester',
      email: 'persist@fixflow.edu',
      passwordHash: 'hashed_secret',
      role: UserRole.REQUESTER,
    });

    const tech = await store1.createUser({
      fullName: 'HVAC Tech',
      email: 'hvac.tech@fixflow.edu',
      passwordHash: 'hashed_secret',
      role: UserRole.TECHNICIAN,
      supportedCategoryIds: [category.id],
    });

    const req = await store1.createRequest({
      title: 'AC Unit Leaking in Room 101',
      description: 'Water dripping from split AC indoor unit',
      categoryId: category.id,
      building: 'Academic Block',
      room: '101',
      priority: RequestPriority.HIGH,
      status: RequestStatus.CLOSED,
      requesterId: user.id,
      assignedTechnicianId: tech.id,
    });

    await store1.addStatusHistory({
      requestId: req.id,
      oldStatus: null,
      newStatus: RequestStatus.OPEN,
      actorId: user.id,
      note: 'Created ticket',
    });

    await store1.createFeedback({
      requestId: req.id,
      requesterId: user.id,
      technicianId: tech.id,
      rating: 5,
      comment: 'Fixed cleanly',
    });

    await app1.close();
    expect(fs.existsSync(testDbFullPath)).toBe(true);

    // 2. Boot second app instance and verify persisted data
    const module2: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    const app2: INestApplication = module2.createNestApplication();
    await app2.init();

    const store2 = app2.get<IFixFlowStorage>(FIXFLOW_STORE);

    const reloadedUser = await store2.findUserByEmail('PERSIST@fixflow.edu');
    expect(reloadedUser).not.toBeNull();
    expect(reloadedUser!.fullName).toBe('Persistent Tester');

    const reloadedTech = await store2.findUserById(tech.id);
    expect(reloadedTech).not.toBeNull();
    expect(reloadedTech!.supportedCategoryIds).toEqual([category.id]);

    const reloadedCategories = await store2.listCategories();
    expect(reloadedCategories.length).toBe(1);
    expect(reloadedCategories[0].name).toBe('HVAC');

    const reloadedRequests = await store2.findRequests({
      search: 'ac unit',
      page: 1,
      limit: 10,
    });
    expect(reloadedRequests.total).toBe(1);
    expect(reloadedRequests.items[0].title).toBe('AC Unit Leaking in Room 101');

    const reloadedHistory = await store2.getRequestHistory(req.id);
    expect(reloadedHistory.length).toBe(1);
    expect(reloadedHistory[0].note).toBe('Created ticket');

    const reloadedFeedback = await store2.findFeedbackByRequestId(req.id);
    expect(reloadedFeedback).not.toBeNull();
    expect(reloadedFeedback!.rating).toBe(5);

    await app2.close();
  });
});
