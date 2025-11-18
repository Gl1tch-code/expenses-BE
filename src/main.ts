import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { Logger, ValidationPipe } from '@nestjs/common';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors();
  app.useGlobalPipes(new ValidationPipe());
  const port = process.env.PORT ?? 8080;
  await app.listen(port);
  const logger = new Logger('NestApplication');
  logger.log(`Application is running on: ${await app.getUrl()}`);
}
bootstrap();
