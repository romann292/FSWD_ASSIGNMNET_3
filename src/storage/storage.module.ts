import { Module, Global } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FIXFLOW_STORE } from './storage.constants';
import { TypeOrmStorageService } from './typeorm-storage.service';
import { DATABASE_ENTITIES } from '../database/database.module';

@Global()
@Module({
  imports: [TypeOrmModule.forFeature(DATABASE_ENTITIES)],
  providers: [
    TypeOrmStorageService,
    {
      provide: FIXFLOW_STORE,
      useExisting: TypeOrmStorageService,
    },
  ],
  exports: [FIXFLOW_STORE],
})
export class StorageModule {}
