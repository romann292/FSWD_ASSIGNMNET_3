import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import * as fs from 'fs';
import * as path from 'path';
import {
  UserEntity,
  CategoryEntity,
  ServiceRequestEntity,
  StatusHistoryEntity,
  FeedbackEntity,
} from './entities';

export const DATABASE_ENTITIES = [
  UserEntity,
  CategoryEntity,
  ServiceRequestEntity,
  StatusHistoryEntity,
  FeedbackEntity,
];

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const dbType = config.get<string>('DB_TYPE', 'sqljs');
        const isTest = config.get<string>('NODE_ENV') === 'test';
        const synchronize =
          config.get<string>('DB_SYNCHRONIZE', 'true') === 'true';

        if (dbType === 'postgres' || dbType === 'mysql') {
          return {
            type: dbType,
            host: config.get<string>('DB_HOST', 'localhost'),
            port: Number(
              config.get<string>(
                'DB_PORT',
                dbType === 'postgres' ? '5432' : '3306',
              ),
            ),
            username: config.get<string>('DB_USERNAME', 'postgres'),
            password: config.get<string>('DB_PASSWORD', ''),
            database: config.get<string>('DB_NAME', 'fixflow'),
            entities: DATABASE_ENTITIES,
            synchronize,
          };
        }

        // Default: embedded SQLite via sql.js (zero native build dependencies)
        const configuredPath = config.get<string>('DB_PATH');
        if (isTest && !configuredPath) {
          return {
            type: 'sqljs',
            autoSave: false,
            entities: DATABASE_ENTITIES,
            synchronize: true,
          };
        }

        const dbPath = path.resolve(
          process.cwd(),
          configuredPath || 'data/fixflow.sqlite',
        );
        fs.mkdirSync(path.dirname(dbPath), { recursive: true });

        return {
          type: 'sqljs',
          location: dbPath,
          autoSave: true,
          entities: DATABASE_ENTITIES,
          synchronize,
        };
      },
    }),
  ],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}
