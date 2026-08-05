import 'dotenv/config';
import { NestFactory } from '@nestjs/core';
import { MicroserviceOptions, Transport } from '@nestjs/microservices';
import { MessagingServiceModule } from './messaging-service.module';

async function bootstrap() {
  const app = await NestFactory.create(MessagingServiceModule);
  app.enableCors();

  // Also listen on Redis, so the REST gateway can RPC into this service
  // for things like "create a channel" that don't need to be a live socket
  // event — same pattern as auth-service and workspace-service.
  app.connectMicroservice<MicroserviceOptions>({
    transport: Transport.REDIS,
    options: {
      host: process.env.REDIS_HOST ?? 'localhost',
      port: Number(process.env.REDIS_PORT ?? 6379),
    },
  });

  await app.startAllMicroservices();
  await app.listen(process.env.MESSAGING_WS_PORT ?? 3001);
  console.log(
    `Messaging service: HTTP+WS on ${process.env.MESSAGING_WS_PORT ?? 3001}, RPC on Redis`,
  );
}
bootstrap();
