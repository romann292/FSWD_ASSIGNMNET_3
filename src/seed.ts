import { NestFactory } from '@nestjs/core';
import * as bcrypt from 'bcrypt';
import { AppModule } from './app.module';
import { FIXFLOW_STORE } from './storage/storage.constants';
import { IFixFlowStorage } from './storage/storage.interface';
import {
  UserRole,
  RequestPriority,
  RequestStatus,
} from './common/enums';

async function seed() {
  console.log('--- Starting FixFlow Data Seeding ---');
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });

  const storage = app.get<IFixFlowStorage>(FIXFLOW_STORE);
  await storage.clear();

  const saltRounds = 10;
  const defaultPassword = 'Password123';
  const hashedPassword = await bcrypt.hash(defaultPassword, saltRounds);

  // 1. Seed Categories (at least 4 required: Electrical, Plumbing, IT Support, Furniture)
  console.log('Seeding Categories...');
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

  // 2. Seed Users
  // - At least 1 Dispatcher
  // - At least 3 Technicians with supported categories
  // - At least 2 Requesters
  console.log('Seeding Users...');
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

  // 3. Seed Representative Requests across statuses
  console.log('Seeding Representative Requests...');

  // Req 1: OPEN (by requester1)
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

  // Req 2: ASSIGNED (by requester1, assigned to tech1)
  const req2 = await storage.createRequest({
    title: 'Projector HDMI port flickering in Hall A',
    description: 'The overhead projector in Auditorium Hall A disconnects intermittently when connecting laptops.',
    categoryId: catIT.id,
    building: 'Main Academic Block',
    room: 'Hall-A',
    priority: RequestPriority.HIGH,
    status: RequestStatus.ASSIGNED,
    requesterId: requester1.id,
    assignedTechnicianId: tech1.id,
  });
  await storage.addStatusHistory({
    requestId: req2.id,
    oldStatus: null,
    newStatus: RequestStatus.OPEN,
    actorId: requester1.id,
    note: 'Initial report submitted',
  });
  await storage.addStatusHistory({
    requestId: req2.id,
    oldStatus: RequestStatus.OPEN,
    newStatus: RequestStatus.ASSIGNED,
    actorId: dispatcher.id,
    note: `Assigned to ${tech1.fullName}`,
  });

  // Req 3: IN_PROGRESS (by requester2, assigned to tech2)
  const req3 = await storage.createRequest({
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
    requestId: req3.id,
    oldStatus: null,
    newStatus: RequestStatus.OPEN,
    actorId: requester2.id,
    note: 'Initial report submitted',
  });
  await storage.addStatusHistory({
    requestId: req3.id,
    oldStatus: RequestStatus.OPEN,
    newStatus: RequestStatus.ASSIGNED,
    actorId: dispatcher.id,
    note: `Assigned to ${tech2.fullName}`,
  });
  await storage.addStatusHistory({
    requestId: req3.id,
    oldStatus: RequestStatus.ASSIGNED,
    newStatus: RequestStatus.IN_PROGRESS,
    actorId: tech2.id,
    note: 'Technician has reached location and inspected valves',
  });

  // Req 4: RESOLVED (by requester1, tech3 resolved)
  const req4 = await storage.createRequest({
    title: 'Wi-Fi Access Point offline in Faculty Lounge',
    description: 'The faculty lounge AP-4 is showing solid red light and not broadcasting campus SSID.',
    categoryId: catIT.id,
    building: 'Administration Block',
    room: 'Room-104',
    priority: RequestPriority.MEDIUM,
    status: RequestStatus.RESOLVED,
    requesterId: requester1.id,
    assignedTechnicianId: tech3.id,
  });
  await storage.addStatusHistory({
    requestId: req4.id,
    oldStatus: null,
    newStatus: RequestStatus.OPEN,
    actorId: requester1.id,
    note: 'Initial report submitted',
  });
  await storage.addStatusHistory({
    requestId: req4.id,
    oldStatus: RequestStatus.OPEN,
    newStatus: RequestStatus.ASSIGNED,
    actorId: dispatcher.id,
    note: `Assigned to ${tech3.fullName}`,
  });
  await storage.addStatusHistory({
    requestId: req4.id,
    oldStatus: RequestStatus.ASSIGNED,
    newStatus: RequestStatus.IN_PROGRESS,
    actorId: tech3.id,
    note: 'Resetting PoE switch port and updating router firmware',
  });
  await storage.addStatusHistory({
    requestId: req4.id,
    oldStatus: RequestStatus.IN_PROGRESS,
    newStatus: RequestStatus.RESOLVED,
    actorId: tech3.id,
    note: 'PoE power reset and re-flashed DHCP client configuration. Full signal restored.',
  });

  // Req 5: CLOSED with Feedback (by requester2, tech1 completed)
  const req5 = await storage.createRequest({
    title: 'Broken chair armrest in Room 204',
    description: 'The student desk chair in front row has a broken armrest with exposed sharp metal screw.',
    categoryId: catFurniture.id,
    building: 'CS Block',
    room: 'Room-204',
    priority: RequestPriority.LOW,
    status: RequestStatus.CLOSED,
    requesterId: requester2.id,
    assignedTechnicianId: tech2.id,
  });
  await storage.addStatusHistory({
    requestId: req5.id,
    oldStatus: null,
    newStatus: RequestStatus.OPEN,
    actorId: requester2.id,
    note: 'Initial report submitted',
  });
  await storage.addStatusHistory({
    requestId: req5.id,
    oldStatus: RequestStatus.OPEN,
    newStatus: RequestStatus.ASSIGNED,
    actorId: dispatcher.id,
    note: `Assigned to ${tech2.fullName}`,
  });
  await storage.addStatusHistory({
    requestId: req5.id,
    oldStatus: RequestStatus.ASSIGNED,
    newStatus: RequestStatus.IN_PROGRESS,
    actorId: tech2.id,
    note: 'Repairing armrest clamp and replacing bolt',
  });
  await storage.addStatusHistory({
    requestId: req5.id,
    oldStatus: RequestStatus.IN_PROGRESS,
    newStatus: RequestStatus.RESOLVED,
    actorId: tech2.id,
    note: 'Armrest bracket replaced with brand new reinforced metal joint.',
  });
  await storage.addStatusHistory({
    requestId: req5.id,
    oldStatus: RequestStatus.RESOLVED,
    newStatus: RequestStatus.CLOSED,
    actorId: requester2.id,
    note: 'Requester confirmed completion and closed request',
  });
  await storage.createFeedback({
    requestId: req5.id,
    requesterId: requester2.id,
    technicianId: tech2.id,
    rating: 5,
    comment: 'Prompt response and very solid repair. Thank you!',
  });

  console.log('Seeding completed successfully!');
  console.log('----------------------------------------------------');
  console.log('Demonstration Credentials (Password for all: Password123)');
  console.log('Dispatcher:  dispatcher@fixflow.edu');
  console.log('Technician 1: tech.ali@fixflow.edu    (Electrical, IT Support)');
  console.log('Technician 2: tech.hamza@fixflow.edu  (Plumbing, Furniture)');
  console.log('Technician 3: tech.usman@fixflow.edu  (IT Support, Electrical)');
  console.log('Requester 1:  sarah.ahmed@fixflow.edu');
  console.log('Requester 2:  bilal.hassan@fixflow.edu');
  console.log('----------------------------------------------------');

  await app.close();
}

seed().catch((err) => {
  console.error('Seeding failed:', err);
  process.exit(1);
});

