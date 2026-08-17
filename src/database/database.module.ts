import { Global, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { Pool } from 'pg';

export const PG_POOL = 'PG_POOL';

@Global()
@Module({
  imports: [ConfigModule],
  providers: [
    {
      provide: PG_POOL,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const useSsl = config.get<string>('DB_SSL') === 'true';
        return new Pool({
          connectionString: config.get<string>('DATABASE_URL'),
          ssl: useSsl ? { rejectUnauthorized: false } : false,
        });
      },
    },
  ],
  exports: [PG_POOL],
})
export class DatabaseModule {}
