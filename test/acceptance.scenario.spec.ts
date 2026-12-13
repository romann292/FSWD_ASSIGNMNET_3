import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import * as request from 'supertest';
import { AppModule } from '../src/app.module';
import { FIXFLOW_STORE } from '../src/storage/storage.constants';
import { IFixFlowStorage } from '../src/storage/storage.interface';
import { FakeAlternativeStorageService } from './fake-storage.service';
import { ResponseTransformInterceptor } from '../src/common/interceptors/response-transform.interceptor';
import { AllExceptionsFilter } from '../src/common/filters/http-exception.filter';

describe('FixFlow Acceptance Scenarios (CS-301 Specification)', () => {
  let app: INestApplication;
  let storage: IFixFlowStorage;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        transform: true,
        whitelist: true,
        forbidNonWhitelisted: true,
      }),
    );
    app.useGlobalInterceptors(new ResponseTransformInterceptor());
    app.useGlobalFilters(new AllExceptionsFilter());

    await app.init();
    storage = app.get<IFixFlowStorage>(FIXFLOW_STORE);
  });

  afterAll(async () => {
    await app.close();
  });

  // Helper function to seed fresh environment and accounts
  async function setupFreshDatabase() {
    await storage.clear();

    const catElec = await storage.createCategory({
      name: 'Electrical',
      description: 'Electrical issues and maintenance',
      active: true,
    });

    const catPlumb = await storage.createCategory({
      name: 'Plumbing',
      description: 'Plumbing and water pipe repairs',
      active: true,
    });

    const catFurn = await storage.createCategory({
      name: 'Furniture',
      description: 'Furniture repair and replacement',
      active: true,
    });

    const catIT = await storage.createCategory({
      name: 'IT Support',
      description: 'IT networking and computer hardware',
      active: true,
    });

    const bcrypt = require('bcrypt');
    const pass = await bcrypt.hash('Password123', 10);

    const dispatcher = await storage.createUser({
      fullName: 'Campus Dispatcher',
      email: 'dispatcher@campus.edu',
      passwordHash: pass,
      role: 'DISPATCHER' as any,
    });

    const tech1 = await storage.createUser({
      fullName: 'Electrician Ali',
      email: 'ali@campus.edu',
      passwordHash: pass,
      role: 'TECHNICIAN' as any,
      supportedCategoryIds: [catElec.id, catIT.id],
    });

    const tech2 = await storage.createUser({
      fullName: 'Plumber Hamza',
      email: 'hamza@campus.edu',
      passwordHash: pass,
      role: 'TECHNICIAN' as any,
      supportedCategoryIds: [catPlumb.id, catFurn.id],
    });

    const req1 = await storage.createUser({
      fullName: 'Requester Alice',
      email: 'alice@campus.edu',
      passwordHash: pass,
      role: 'REQUESTER' as any,
    });

    const req2 = await storage.createUser({
      fullName: 'Requester Bob',
      email: 'bob@campus.edu',
      passwordHash: pass,
      role: 'REQUESTER' as any,
    });

    // Obtain access tokens
    const login = async (email: string) => {
      const res = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({ email, password: 'Password123' });
      return res.body.data.accessToken;
    };

    const dispToken = await login('dispatcher@campus.edu');
    const tech1Token = await login('ali@campus.edu');
    const tech2Token = await login('hamza@campus.edu');
    const aliceToken = await login('alice@campus.edu');
    const bobToken = await login('bob@campus.edu');

    return {
      catElec,
      catPlumb,
      catFurn,
      catIT,
      dispatcher,
      tech1,
      tech2,
      req1,
      req2,
      dispToken,
      tech1Token,
      tech2Token,
      aliceToken,
      bobToken,
    };
  }

  // Scenario 1: Register and login; reject duplicate email, incorrect password, and role escalation
  describe('Scenario 1: Authentication & Role Escalation', () => {
    it('should register a new requester, rejecting duplicate emails and password mismatch', async () => {
      await storage.clear();

      // 1. Valid registration
      const regRes = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          fullName: 'Test Requester One',
          email: 'requester1@campus.edu',
          password: 'Password123',
        })
        .expect(201);

      expect(regRes.body.success).toBe(true);
      expect(regRes.body.data.email).toBe('requester1@campus.edu');
      expect(regRes.body.data.role).toBe('REQUESTER');
      expect(regRes.body.data.passwordHash).toBeUndefined();

      // 2. Reject duplicate email (even with case difference)
      const dupRes = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          fullName: 'Test Requester Copy',
          email: 'REQUESTER1@campus.edu',
          password: 'Password123',
        })
        .expect(409);

      expect(dupRes.body.message).toContain('already exists');

      // 3. Reject role escalation (attempting to pass role: DISPATCHER)
      const escRes = await request(app.getHttpServer())
        .post('/api/auth/register')
        .send({
          fullName: 'Hacker Escalator',
          email: 'hacker@campus.edu',
          password: 'Password123',
          role: 'DISPATCHER',
        })
        .expect(400); // forbidNonWhitelisted triggers bad request

      expect(escRes.body.statusCode).toBe(400);

      // 4. Reject incorrect password on login
      await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: 'requester1@campus.edu',
          password: 'WrongPassword999',
        })
        .expect(401);

      // 5. Successful login
      const loginRes = await request(app.getHttpServer())
        .post('/api/auth/login')
        .send({
          email: 'requester1@campus.edu',
          password: 'Password123',
        })
        .expect(200);

      expect(loginRes.body.success).toBe(true);
      expect(loginRes.body.data.accessToken).toBeDefined();
    });
  });

  // Scenario 2: Token verification & Scoped access control
  describe('Scenario 2: Token Verification & Cross-Record Protection', () => {
    it('should reject missing/invalid token and prevent access to another requesters record', async () => {
      const env = await setupFreshDatabase();

      // Create a request owned by Alice
      const reqCreated = await request(app.getHttpServer())
        .post('/api/requests')
        .set('Authorization', `Bearer ${env.aliceToken}`)
        .send({
          title: 'Air conditioner leaking water',
          description: 'The split AC unit in Room 101 is dripping water onto student desks.',
          categoryId: env.catElec.id,
          building: 'Engineering Block',
          room: 'Room-101',
          priority: 'MEDIUM',
        })
        .expect(201);

      const reqId = reqCreated.body.data.id;

      // Missing token -> 401
      await request(app.getHttpServer())
        .get(`/api/requests/${reqId}`)
        .expect(401);

      // Invalid token -> 401
      await request(app.getHttpServer())
        .get(`/api/requests/${reqId}`)
        .set('Authorization', 'Bearer invalid_garbage_token')
        .expect(401);

      // Bob (Requester 2) trying to access Alice (Requester 1) request details -> 403 Forbidden
      await request(app.getHttpServer())
        .get(`/api/requests/${reqId}`)
        .set('Authorization', `Bearer ${env.bobToken}`)
        .expect(403);

      // Bob trying to cancel Alice's request -> 403 Forbidden
      await request(app.getHttpServer())
        .post(`/api/requests/${reqId}/cancel`)
        .set('Authorization', `Bearer ${env.bobToken}`)
        .expect(403);
    });
  });

  // Scenario 3: Complete Lifecycle OPEN -> ASSIGNED -> IN_PROGRESS -> RESOLVED -> CLOSED + Feedback
  describe('Scenario 3: Complete Workflow & Feedback', () => {
    it('should transition through full lifecycle and accept feedback', async () => {
      const env = await setupFreshDatabase();

      // 1. Alice creates request -> OPEN
      const createRes = await request(app.getHttpServer())
        .post('/api/requests')
        .set('Authorization', `Bearer ${env.aliceToken}`)
        .send({
          title: 'Power strip sparking in Physics Lab',
          description: 'The master power strip on bench 4 emits sparks when high voltage apparatus is connected.',
          categoryId: env.catElec.id,
          building: 'Science Block',
          room: 'Lab-4B',
          priority: 'HIGH',
        })
        .expect(201);

      const rId = createRes.body.data.id;
      expect(createRes.body.data.status).toBe('OPEN');

      // 2. Dispatcher assigns technician -> ASSIGNED
      const assignRes = await request(app.getHttpServer())
        .post(`/api/requests/${rId}/assign`)
        .set('Authorization', `Bearer ${env.dispToken}`)
        .send({ technicianId: env.tech1.id })
        .expect(200);
      expect(assignRes.body.data.status).toBe('ASSIGNED');
      expect(assignRes.body.data.assignedTechnicianId).toBe(env.tech1.id);

      // 3. Technician starts work -> IN_PROGRESS
      const startRes = await request(app.getHttpServer())
        .post(`/api/requests/${rId}/start`)
        .set('Authorization', `Bearer ${env.tech1Token}`)
        .expect(200);
      expect(startRes.body.data.status).toBe('IN_PROGRESS');

      // 4. Technician resolves work -> RESOLVED
      const resolveRes = await request(app.getHttpServer())
        .post(`/api/requests/${rId}/resolve`)
        .set('Authorization', `Bearer ${env.tech1Token}`)
        .send({
          resolutionNote: 'Replaced scorched breaker and installed heavy-duty ceramic socket board.',
        })
        .expect(200);
      expect(resolveRes.body.data.status).toBe('RESOLVED');

      // 5. Requester closes request -> CLOSED
      const closeRes = await request(app.getHttpServer())
        .post(`/api/requests/${rId}/close`)
        .set('Authorization', `Bearer ${env.aliceToken}`)
        .expect(200);
      expect(closeRes.body.data.status).toBe('CLOSED');

      // 6. Requester submits feedback (rating 1-5)
      const feedRes = await request(app.getHttpServer())
        .post(`/api/requests/${rId}/feedback`)
        .set('Authorization', `Bearer ${env.aliceToken}`)
        .send({
          rating: 5,
          comment: 'Excellent work and quickly restored lab power safety!',
        })
        .expect(201);
      expect(feedRes.body.data.rating).toBe(5);
      expect(feedRes.body.data.technicianId).toBe(env.tech1.id);

      // Verify dashboard statistics
      const dashRes = await request(app.getHttpServer())
        .get('/api/dashboard')
        .set('Authorization', `Bearer ${env.dispToken}`)
        .expect(200);

      expect(dashRes.body.data.countsByStatus.CLOSED).toBe(1);
      const techStat = dashRes.body.data.technicians.find((t: any) => t.id === env.tech1.id);
      expect(techStat.feedbackCount).toBe(1);
      expect(techStat.averageRating).toBe(5);
    });
  });

  // Scenario 4: Capacity Limit Checks (Max 5 active for Requester, Max 3 for Technician)
  describe('Scenario 4: Capacity Limits & Unsupported Category Assignment', () => {
    it('should enforce 5 active limit for requester and 3 active limit for technician', async () => {
      const env = await setupFreshDatabase();

      // Alice creates 5 active requests
      for (let i = 1; i <= 5; i++) {
        await request(app.getHttpServer())
          .post('/api/requests')
          .set('Authorization', `Bearer ${env.aliceToken}`)
          .send({
            title: `Active Request Number ${i} Title`,
            description: `This is a valid test description for active request number ${i} satisfying length requirement.`,
            categoryId: env.catElec.id,
            building: 'Block A',
            room: `Room-${i}`,
            priority: 'LOW',
          })
          .expect(201);
      }

      // Attempting a 6th active request must be rejected with 409
      const sixthRes = await request(app.getHttpServer())
        .post('/api/requests')
        .set('Authorization', `Bearer ${env.aliceToken}`)
        .send({
          title: 'Sixth Request Trying to Exceed Limit',
          description: 'This is an attempt to create a sixth active request which must be forbidden by the server.',
          categoryId: env.catElec.id,
          building: 'Block A',
          room: 'Room-99',
          priority: 'LOW',
        })
        .expect(409);

      expect(sixthRes.body.message).toContain('capacity limit reached');

      // Now test Technician capacity limit: Max 3 active jobs (ASSIGNED or IN_PROGRESS)
      // Bob creates 4 requests
      const rIds: number[] = [];
      for (let i = 1; i <= 4; i++) {
        const r = await request(app.getHttpServer())
          .post('/api/requests')
          .set('Authorization', `Bearer ${env.bobToken}`)
          .send({
            title: `Tech Workload Test Job ${i}`,
            description: `Valid description for testing technician capacity limit for job ${i} in campus facilities.`,
            categoryId: env.catElec.id,
            building: 'Block B',
            room: `Room-B${i}`,
            priority: 'MEDIUM',
          })
          .expect(201);
        rIds.push(r.body.data.id);
      }

      // Assign first 3 jobs to tech1
      await request(app.getHttpServer())
        .post(`/api/requests/${rIds[0]}/assign`)
        .set('Authorization', `Bearer ${env.dispToken}`)
        .send({ technicianId: env.tech1.id })
        .expect(200);

      await request(app.getHttpServer())
        .post(`/api/requests/${rIds[1]}/assign`)
        .set('Authorization', `Bearer ${env.dispToken}`)
        .send({ technicianId: env.tech1.id })
        .expect(200);

      await request(app.getHttpServer())
        .post(`/api/requests/${rIds[2]}/assign`)
        .set('Authorization', `Bearer ${env.dispToken}`)
        .send({ technicianId: env.tech1.id })
        .expect(200);

      // Attempting to assign a 4th active job to tech1 must be rejected with 409
      const techCapRes = await request(app.getHttpServer())
        .post(`/api/requests/${rIds[3]}/assign`)
        .set('Authorization', `Bearer ${env.dispToken}`)
        .send({ technicianId: env.tech1.id })
        .expect(409);

      expect(techCapRes.body.message).toContain('Technician capacity limit reached');

      // Attempting to assign technician to an unsupported category
      const plumbReq = await storage.createRequest({
        title: 'Broken water tap in lab',
        description: 'Plumbing leak in the basement main pipeline under high pressure.',
        categoryId: env.catPlumb.id,
        building: 'Base',
        room: 'B1',
        priority: 'HIGH' as any,
        status: 'OPEN' as any,
        requesterId: env.req2.id,
        assignedTechnicianId: null,
      });

      // tech1 only supports electrical and IT, not plumbing
      const unsuppRes = await request(app.getHttpServer())
        .post(`/api/requests/${plumbReq.id}/assign`)
        .set('Authorization', `Bearer ${env.dispToken}`)
        .send({ technicianId: env.tech1.id })
        .expect(400);

      expect(unsuppRes.body.message).toContain('does not support category');
    });
  });

  // Scenario 5: Reopening Resolved work and audit preservation
  describe('Scenario 5: Reopen Workflow & Audit Retention', () => {
    it('should reopen resolved work, clear assignment, and retain status history', async () => {
      const env = await setupFreshDatabase();

      // Create a request by Bob
      const req = await storage.createRequest({
        title: 'Projector remote missing in Hall B',
        description: 'Projector remote is missing in Auditorium Hall B during class hours.',
        categoryId: env.catElec.id,
        building: 'Hall Block',
        room: 'Hall-B',
        priority: 'LOW' as any,
        status: 'RESOLVED' as any,
        requesterId: env.req2.id,
        assignedTechnicianId: env.tech1.id,
      });

      await storage.addStatusHistory({
        requestId: req.id,
        oldStatus: 'IN_PROGRESS' as any,
        newStatus: 'RESOLVED' as any,
        actorId: env.tech1.id,
        note: 'Replaced remote with spare unit.',
      });

      // Reopen with reason
      const reopenRes = await request(app.getHttpServer())
        .post(`/api/requests/${req.id}/reopen`)
        .set('Authorization', `Bearer ${env.bobToken}`)
        .send({
          reason: 'The replacement remote does not have working batteries.',
        })
        .expect(200);

      expect(reopenRes.body.data.status).toBe('OPEN');
      expect(reopenRes.body.data.assignedTechnicianId).toBeNull();

      // Check request details and history
      const detailRes = await request(app.getHttpServer())
        .get(`/api/requests/${req.id}`)
        .set('Authorization', `Bearer ${env.bobToken}`)
        .expect(200);

      expect(detailRes.body.data.history.length).toBeGreaterThanOrEqual(1);
      const lastHistory =
        detailRes.body.data.history[detailRes.body.data.history.length - 1];
      expect(lastHistory.oldStatus).toBe('RESOLVED');
      expect(lastHistory.newStatus).toBe('OPEN');
      expect(lastHistory.note).toContain('working batteries');
    });
  });

  // Scenario 6: Custom Provider Replacement Demonstration (FIXFLOW_STORE)
  describe('Scenario 6: Custom Provider Replacement Test', () => {
    it('should dynamically switch FIXFLOW_STORE implementation without touching service code', async () => {
      const customModule = await Test.createTestingModule({
        imports: [AppModule],
      })
        .overrideProvider(FIXFLOW_STORE)
        .useClass(FakeAlternativeStorageService)
        .compile();

      const customApp = customModule.createNestApplication();
      customApp.setGlobalPrefix('api');
      await customApp.init();

      const customStorage = customApp.get<IFixFlowStorage>(FIXFLOW_STORE);
      expect(customStorage).toBeInstanceOf(FakeAlternativeStorageService);

      const testReq = await customStorage.createRequest({
        title: 'Custom Provider Test Request',
        description: 'Testing injection token swap for FixFlow system storage.',
        categoryId: 1,
        building: 'Engineering',
        room: '101',
        priority: 'LOW' as any,
        status: 'OPEN' as any,
        requesterId: 1,
        assignedTechnicianId: null,
      });

      expect((testReq as any).storageProvider).toBe('FakeAlternativeStorageService');

      await customApp.close();
    });
  });
});
