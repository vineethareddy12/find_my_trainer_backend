import swaggerJsdoc from 'swagger-jsdoc';
import { env } from './env';

const options: swaggerJsdoc.Options = {
  definition: {
    openapi: '3.0.3',
    info: {
      title: `${env.APP_NAME} API`,
      version: '1.0.0',
      description:
        'Centralized REST API for Find My Trainer (Admin Portal, Trainer Portal, Applicant & Public Marketplace)',
    },
    servers: [
      {
        url: `http://localhost:${env.PORT}${env.API_PREFIX}`,
        description: 'Local Development Server',
      },
    ],
    tags: [
      {
        name: '1. Authentication (Public & Session)',
        description: 'Public signup, email verification, login, automatic HttpOnly cookie refresh, logout & password reset',
      },
      {
        name: '2. My Account & Profile (All Logged-In Users)',
        description: 'View/update own User identity & AdminProfile, or change password [Access: Any Authenticated User]',
      },
      {
        name: '3. Admin - Roles & Permissions (ADMIN Only)',
        description: 'Manage permissions catalog, create permissions, and assign permissions to Roles or individual Users [Access: ADMIN]',
      },
      {
        name: '4. Admin - User Access & Approvals (ADMIN Only)',
        description: 'Inspect platform users, suspend/activate accounts, and approve Trainer Stage-1 accounts [Access: ADMIN]',
      },
      {
        name: '5. Admin - Platform Settings & Audit Logs (ADMIN Only)',
        description: 'Edit global platform governance settings and review immutable Admin audit logs [Access: ADMIN]',
      },
    ],
    components: {
      securitySchemes: {
        bearerAuth: {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          description: 'Paste the 15-minute JWT accessToken returned by POST /auth/login or POST /auth/refresh. (HttpOnly refresh cookie is handled automatically by browser.)',
        },
      },
      schemas: {
        ApiError: {
          type: 'object',
          properties: {
            success: { type: 'boolean', example: false },
            code: { type: 'string', example: 'VALIDATION_ERROR' },
            message: { type: 'string', example: 'Invalid request payload' },
          },
        },
        AuthUser: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            email: { type: 'string', format: 'email' },
            fullName: { type: 'string' },
            phone: { type: 'string', nullable: true },
            status: { type: 'string', enum: ['PENDING_VERIFICATION', 'ACTIVE', 'SUSPENDED', 'INACTIVE'] },
            emailVerifiedAt: { type: 'string', format: 'date-time', nullable: true },
            roles: { type: 'array', items: { type: 'string', enum: ['ADMIN', 'TRAINER', 'APPLICANT'] } },
            permissions: { type: 'array', items: { type: 'string' } },
          },
        },
        PermissionRecord: {
          type: 'object',
          properties: {
            id: { type: 'string', format: 'uuid' },
            code: { type: 'string', example: 'trainer.skills.manage' },
            module: { type: 'string', example: 'trainer' },
            description: { type: 'string', nullable: true },
          },
        },
      },
    },
  },
  apis: ['./src/modules/**/*.routes.ts'],
};

export const swaggerSpec = swaggerJsdoc(options);
