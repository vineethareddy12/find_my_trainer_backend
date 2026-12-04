import nodemailer from 'nodemailer';
import { Resend } from 'resend';
import { env } from '../../config/env';
import { logger } from '../../common/services/logger.service';

export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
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

  async send(message: EmailMessage): Promise<EmailDeliveryResult> {
    if (env.EMAIL_PROVIDER === 'resend') {
      const client = this.getResendClient();
      const response = await client.emails.send({
        from: env.EMAIL_FROM,
        to: message.to,
        subject: message.subject,
        html: message.html,
        text: message.text,
      });

      return {
        delivered: !response.error,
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
    return { delivered: true, provider: 'console' };
  }
}

export const emailService = new EmailIntegrationService();
