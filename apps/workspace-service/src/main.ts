import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { WorkspaceServiceModule } from './workspace-service.module';

function getRedisOptions() {
  const redisUrl = process.env.REDIS_URL;

  if (redisUrl) {
    const parsedUrl = new URL(redisUrl);

    return {
      host: parsedUrl.hostname,
      port: Number(parsedUrl.port || 6379),
      password: parsedUrl.password || process.env.REDIS_PASSWORD,
      ...(parsedUrl.protocol === 'rediss:' ? { tls: {} } : {}),
    };
  }

  return {
    host: process.env.REDIS_HOST ?? 'localhost',
    port: Number(process.env.REDIS_PORT ?? 6379),
    password: process.env.REDIS_PASSWORD,
  };
}

async function bootstrap() {
  const app = await NestFactory.createMicroservice<MicroserviceOptions>(
    WorkspaceServiceModule,
    {
      transport: Transport.REDIS,
      options: {
        ...getRedisOptions(),
        retryAttempts: 10,
        retryDelay: 3000,
      },
    },
  );

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
    }),
  );

  await app.listen();
  console.log('Workspace service listening on Redis transport');
}
bootstrap();
