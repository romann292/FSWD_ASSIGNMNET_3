import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';

import { ValidationPipe } from '@nestjs/common';
import * as bcrypt from 'bcrypt';
import { AppModule } from './app.module';
import { ResponseTransformInterceptor } from './common/interceptors/response-transform.interceptor';
import { AllExceptionsFilter } from './common/filters/http-exception.filter';
import { FIXFLOW_STORE } from './storage/storage.constants';
import { IFixFlowStorage } from './storage/storage.interface';
import { UserRole, RequestPriority, RequestStatus } from './common/enums';

async function autoSeedOnStartup(storage: IFixFlowStorage) {
  const existingUsers = await storage.getAllUsers();
  if (existingUsers.length > 0) return;

  const saltRounds = 10;
  const defaultPassword = 'Password123';
  const hashedPassword = await bcrypt.hash(defaultPassword, saltRounds);

  const catElectrical = await storage.createCategory({
    name: 'Electrical',
    description: 'Electrical issues, wiring, lighting, outlets, switches',
    active: true,
  });

  const catPlumbing = await storage.createCategory({
    name: 'Plumbing',
    description: 'Water supply, pipe leaks, drainage, washroom fixtures',
    active: true,
  });

  const catIT = await storage.createCategory({
    name: 'IT Support',
    description: 'Campus network, projectors, lab workstations, Wi-Fi routers',
    active: true,
  });

  const catFurniture = await storage.createCategory({
    name: 'Furniture',
    description: 'Desks, lecture chairs, whiteboards, doors, locks',
    active: true,
  });

  const dispatcher = await storage.createUser({
    fullName: 'Facilities Dispatcher Admin',
    email: 'dispatcher@fixflow.edu',
    passwordHash: hashedPassword,
    role: UserRole.DISPATCHER,
  });

  const tech1 = await storage.createUser({
    fullName: 'Ali Khan (Electrical & IT)',
    email: 'tech.ali@fixflow.edu',
    passwordHash: hashedPassword,
    role: UserRole.TECHNICIAN,
    supportedCategoryIds: [catElectrical.id, catIT.id],
  });

  const tech2 = await storage.createUser({
    fullName: 'Hamza Tariq (Plumbing & Furniture)',
    email: 'tech.hamza@fixflow.edu',
    passwordHash: hashedPassword,
    role: UserRole.TECHNICIAN,
    supportedCategoryIds: [catPlumbing.id, catFurniture.id],
  });

  const tech3 = await storage.createUser({
    fullName: 'Usman Farooq (General IT & Electrical)',
    email: 'tech.usman@fixflow.edu',
    passwordHash: hashedPassword,
    role: UserRole.TECHNICIAN,
    supportedCategoryIds: [catIT.id, catElectrical.id],
  });

  const requester1 = await storage.createUser({
    fullName: 'Dr. Sarah Ahmed (Faculty Requester)',
    email: 'sarah.ahmed@fixflow.edu',
    passwordHash: hashedPassword,
    role: UserRole.REQUESTER,
  });

  const requester2 = await storage.createUser({
    fullName: 'Bilal Hassan (Student Requester)',
    email: 'bilal.hassan@fixflow.edu',
    passwordHash: hashedPassword,
    role: UserRole.REQUESTER,
  });

  // Seed sample requests
  const req1 = await storage.createRequest({
    title: 'Ceiling Fan Making Noise in Lab 3',
    description: 'The ceiling fan in Computer Lab 3 is making loud clicking sounds during lectures.',
    categoryId: catElectrical.id,
    building: 'CS Block',
    room: 'Lab-3',
    priority: RequestPriority.MEDIUM,
    status: RequestStatus.OPEN,
    requesterId: requester1.id,
    assignedTechnicianId: null,
  });
  await storage.addStatusHistory({
    requestId: req1.id,
    oldStatus: null,
    newStatus: RequestStatus.OPEN,
    actorId: requester1.id,
    note: 'Initial report submitted',
  });

  const req2 = await storage.createRequest({
    title: 'Water tap leaking heavily in 2nd Floor Washroom',
    description: 'The sink faucet on the 2nd floor male washroom has broken seal and is continuously leaking water.',
    categoryId: catPlumbing.id,
    building: 'Engineering Complex',
    room: 'Washroom-2F',
    priority: RequestPriority.HIGH,
    status: RequestStatus.IN_PROGRESS,
    requesterId: requester2.id,
    assignedTechnicianId: tech2.id,
  });
  await storage.addStatusHistory({
    requestId: req2.id,
    oldStatus: null,
    newStatus: RequestStatus.OPEN,
    actorId: requester2.id,
    note: 'Initial report submitted',
  });
  await storage.addStatusHistory({
    requestId: req2.id,
    oldStatus: RequestStatus.OPEN,
    newStatus: RequestStatus.ASSIGNED,
    actorId: dispatcher.id,
    note: `Assigned to ${tech2.fullName}`,
  });
  await storage.addStatusHistory({
    requestId: req2.id,
    oldStatus: RequestStatus.ASSIGNED,
    newStatus: RequestStatus.IN_PROGRESS,
    actorId: tech2.id,
    note: 'Technician has reached location and inspected valves',
  });
}

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);

  // Global API prefix as required by API contract
  app.setGlobalPrefix('api');

  // Global ValidationPipe strictly configured according to Section 5
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      transformOptions: {
        enableImplicitConversion: false,
      },
    }),
  );

  // Global Interceptor: wrap success responses as { success: true, data, requestId }
  app.useGlobalInterceptors(new ResponseTransformInterceptor());

  // Global Filter: clean error outputs with requestId and status code
  app.useGlobalFilters(new AllExceptionsFilter());

  // Ensure default demo data is populated in memory
  const storage = app.get<IFixFlowStorage>(FIXFLOW_STORE);
  await autoSeedOnStartup(storage);

  const port = process.env.PORT || 3000;
  await app.listen(port);
  console.log(`FixFlow Application is running on: http://localhost:${port}/api`);
}

bootstrap();
