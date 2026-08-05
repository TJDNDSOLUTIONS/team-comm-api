import { Module } from '@nestjs/common';
import { ClientsModule, Transport } from '@nestjs/microservices';
import { AppService } from './app.service';
import { AuthGuard } from './guards/auth.guard';
import { AuthController } from './controllers/auth.controller';
import { WorkspaceController } from './controllers/workspace.controller';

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

@Module({
  imports: [
    ClientsModule.register([
      {
        name: 'AUTH_SERVICE',
        transport: Transport.REDIS,
        options: {
          ...getRedisOptions(),
          retryAttempts: 10,
          retryDelay: 3000,
        },
      },
      {
        name: 'WORKSPACE_SERVICE',
        transport: Transport.REDIS,
        options: {
          ...getRedisOptions(),
          retryAttempts: 10,
          retryDelay: 3000,
        },
      },
      {
        name: 'MESSAGE_SERVICE',
        transport: Transport.REDIS,
        options: {
          ...getRedisOptions(),
          retryAttempts: 10,
          retryDelay: 3000,
        },
      },
    ]),
  ],
  controllers: [AuthController, WorkspaceController],
  providers: [AppService, AuthGuard],
})
export class AppModule {}
