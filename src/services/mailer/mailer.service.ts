import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { type Transporter } from 'nodemailer';

@Injectable()
export class MailerService implements OnModuleInit {
  private readonly logger = new Logger(MailerService.name);
  private transporter: Transporter;
  private mailerUser;

  constructor(private config: ConfigService) {
    this.mailerUser = this.config.get('mailer.mailerUser');
    this.transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: this.mailerUser,
        pass: this.config.get('mailer.mailerPass'),
      },
    });
  }

  async onModuleInit() {
    this.transporter.verify((error) => {
      if (error) {
        this.logger.error('Mailer service error :', error);
        throw new Error('Mailer service initalization failed !');
      } else {
        this.logger.verbose('Server is ready to send emails !');
      }
    });
  }

  async SendResetPasswordCode(email: string, verificationCode: string) {
    await this.transporter.sendMail({
      from: this.mailerUser,
      to: email,
      subject: 'MC-Panel Reset Password',
      text: 'below code is to verify that you are the owner of this account',
      html: `
      <div style="font-family: Arial, sans-serif; line-height: 1.5;">
        <h2 style="color:#333;">Identity verification</h2>
        <p>Use the following code to verify your identity:</p>
        <div style="font-size: 22px; font-weight: bold; color: #e63946;">
          ${verificationCode}
        </div>
        <p>This code will expire in <b>15 minutes</b>.</p>
      </div>
    `,
    });
  }
}
