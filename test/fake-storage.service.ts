import { InMemoryStorageService } from '../src/storage/in-memory-storage.service';

/**
 * Secondary Fake In-Memory Storage Implementation for demonstrating
 * the custom FIXFLOW_STORE token replacement capability without changing business logic.
 */
export class FakeAlternativeStorageService extends InMemoryStorageService {
  // Overrides or hooks for alternate storage testing
  override async createRequest(request: any) {
    const created = await super.createRequest(request);
    // Mark with special marker to prove provider replacement
    (created as any).storageProvider = 'FakeAlternativeStorageService';
    return created;
  }
}

