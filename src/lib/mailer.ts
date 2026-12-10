import nodemailer from 'nodemailer';

interface SubmissionEmailParams {
  to: string;
  studentName: string;
  testTitle: string;
  score: number;
  maxScore: number;
  percentage: number;
  percentile: number;
  instantResult: boolean;
}

export async function sendSubmissionConfirmationEmail(params: SubmissionEmailParams) {
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    return { sent: false, reason: 'SMTP not configured' };
  }

  try {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    const summaryHtml = params.instantResult
      ? `<p><strong>Score:</strong> ${params.score} / ${params.maxScore} (${params.percentage}%)</p>
         <p><strong>Percentile:</strong> ${params.percentile}%ile</p>`
      : `<p>Your responses have been recorded. Results will be shared by the test conductor.</p>`;

    await transporter.sendMail({
      from: process.env.SMTP_FROM || 'ExamForge <noreply@examforge.local>',
      to: params.to,
      subject: `ExamForge Submission Confirmed: ${params.testTitle}`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto;">
          <h2 style="color: #4f46e5;">ExamForge — Test Submission Confirmed</h2>
          <p>Hi ${params.studentName},</p>
          <p>Your attempt for <strong>${params.testTitle}</strong> has been submitted.</p>
          ${summaryHtml}
          <p style="color: #6b7280; font-size: 12px;">This is an automated confirmation from ExamForge.</p>
        </div>
      `,
    });

    return { sent: true };
  } catch (err) {
    console.error('Failed to send confirmation email:', err);
    return { sent: false, reason: 'SMTP send failed' };
  }
}
