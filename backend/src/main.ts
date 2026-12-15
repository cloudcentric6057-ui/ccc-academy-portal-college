import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import * as cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AppModule } from './app.module';
import { flattenValidationErrors } from './common/validation/field-validators';
import { isAllowedOrigin } from './common/utils/request-meta';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const config = app.get(ConfigService);

  const trustProxyRaw = (config.get<string>('TRUST_PROXY') || config.get<string>('TRUSTED_PROXIES') || '').trim();
  const expressApp = app.getHttpAdapter().getInstance();
  if (trustProxyRaw === 'true' || trustProxyRaw === '1') {
    expressApp.set('trust proxy', 1);
  } else if (trustProxyRaw && trustProxyRaw !== 'false' && trustProxyRaw !== '0') {
    expressApp.set(
      'trust proxy',
      trustProxyRaw.split(',').map((s) => s.trim()).filter(Boolean),
    );
  } else {
    expressApp.set('trust proxy', false);
  }

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' },
    }),
  );
  app.use(cookieParser(config.get<string>('COOKIE_SECRET') || 'dev-cookie-secret'));

  const frontendUrl = config.get<string>('FRONTEND_URL') || 'http://localhost:5173';
  const allowedOrigins = frontendUrl.split(',').map((s) => s.trim().replace(/\/+$/, ''));
  const isProd = config.get<string>('NODE_ENV') === 'production';

  app.enableCors({
    origin: (origin, callback) => {
      if (isAllowedOrigin(origin, allowedOrigins, isProd)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-CSRF-Token'],
  });

  app.setGlobalPrefix('api');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      exceptionFactory: flattenValidationErrors,
    }),
  );

  const swaggerConfig = new DocumentBuilder()
    .setTitle('CloudCentric Salesforce Multi-Sandbox Portal API')
    .setDescription('Centralized portal API for multi-sandbox OAuth PKCE, RBAC, and Salesforce REST/Tooling integration')
    .setVersion('2.0.0')
    .addCookieAuth('ccc_portal_session')
    .build();
  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  const port = Number(config.get('PORT')) || 4000;
  await app.listen(port);
  console.log(`Backend listening on http://localhost:${port}/api (Swagger: /api/docs)`);
}

bootstrap();
