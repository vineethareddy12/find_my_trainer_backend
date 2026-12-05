import nodemailer from 'nodemailer';
import { Resend } from 'resend';
import { prisma } from '../../config/database';
import { env } from '../../config/env';
import { logger } from '../../common/services/logger.service';

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
  templateKey?: string;
}

export interface EmailDeliveryResult {
  delivered: boolean;
  provider: string;
  messageId?: string;
}

class EmailIntegrationService {
  private resendClient: Resend | null = null;

  private getResendClient(): Resend {
    if (!env.RESEND_API_KEY) {
      throw new Error('RESEND_API_KEY is not configured in environment.');
    }
    if (!this.resendClient) {
      this.resendClient = new Resend(env.RESEND_API_KEY);
    }
    return this.resendClient;
  }

  private async logDelivery(
    message: EmailMessage,
    provider: string,
    status: 'SENT' | 'FAILED' | 'LOGGED',
    errorMessage?: string,
  ): Promise<void> {
    if (env.NODE_ENV === 'test') return;
    await prisma.emailDeliveryLog
      .create({
        data: {
          recipientEmail: message.to,
          subject: message.subject,
          provider,
          status,
          templateKey: message.templateKey,
          errorMessage,
        },
      })
      .catch(() => undefined);
  }

  async send(message: EmailMessage): Promise<EmailDeliveryResult> {
    try {
      if (env.EMAIL_PROVIDER === 'resend') {
        const client = this.getResendClient();
        const response = await client.emails.send({
          from: env.EMAIL_FROM,
          to: message.to,
          subject: message.subject,
          html: message.html,
          text: message.text,
        });

        const delivered = !response.error;
        if (response.error) {
          logger.warn('Resend delivery failed', {
            to: message.to,
            error: response.error.message,
          });
        }
        await this.logDelivery(
          message,
          'resend',
          delivered ? 'SENT' : 'FAILED',
          response.error?.message,
        );
        return {
          delivered,
          provider: 'resend',
          messageId: response.data?.id,
        };
      }

      if (env.EMAIL_PROVIDER === 'smtp') {
        if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS) {
          throw new Error('SMTP credentials (SMTP_HOST, SMTP_USER, SMTP_PASS) are not configured.');
        }
        const transporter = nodemailer.createTransport({
          host: env.SMTP_HOST,
          port: env.SMTP_PORT || 587,
          secure: Boolean(env.SMTP_SECURE),
          connectionTimeout: 8000,
          greetingTimeout: 8000,
          socketTimeout: 10000,
          auth: {
            user: env.SMTP_USER,
            pass: env.SMTP_PASS,
          },
        });
        const info = await transporter.sendMail({
          from: env.EMAIL_FROM,
          to: message.to,
          subject: message.subject,
          html: message.html,
          text: message.text,
        });
        await this.logDelivery(message, 'smtp', 'SENT');
        return {
          delivered: true,
          provider: 'smtp',
          messageId: info.messageId,
        };
      }

      logger.info('Email (console dev mode)', {
        to: message.to,
        subject: message.subject,
        previewText: message.text,
      });
      await this.logDelivery(message, 'console', 'LOGGED');
      return { delivered: true, provider: 'console' };
    } catch (error) {
      await this.logDelivery(
        message,
        env.EMAIL_PROVIDER,
        'FAILED',
        error instanceof Error ? error.message : String(error),
      );
      throw error;
    }
  }
}

export const emailService = new EmailIntegrationService();
