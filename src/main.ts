import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { SyncCommand } from './sync/sync.command';

async function bootstrap() {
  const app = await NestFactory.createApplicationContext(AppModule);

  try {
    await app.get(SyncCommand).run();
  } finally {
    await app.close();
  }
}

bootstrap().catch((error) => {
  console.error('Fallo la ejecución de sincronización con Siigo:', error);
  process.exit(1);
});
