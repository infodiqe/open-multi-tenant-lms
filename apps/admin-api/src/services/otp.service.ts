import { ulid } from "ulid";
import config from "../config";
import { generateOtpCode, hashOtpCode, otpCodeMatches } from "../utils/otp-code";
import tenantAdminOtpRepository from "../repositories/tenant-admin-otp.repository";
import notificationService from "./notification.service";
import { BRAND } from "../lib/brand";
import logger from "../utils/logger";
import { BadRequestError } from "../errors/bad-request.error";

class OtpService {
  /**
   * Generate a numeric OTP of configured length from crypto.randomInt.
   */
  generateCode(): string {
    return generateOtpCode(parseInt(config.OTP_LENGTH, 10));
  }

  /**
   * Send an OTP to the given email address.
   * Creates a DB record and dispatches the message.
   */
  async sendOtp(
    userId: string,
    identifier: string,
    channel: "email"
  ): Promise<void> {
    // Clean up expired OTPs for this identifier
    await tenantAdminOtpRepository.deleteStale(userId, identifier, channel);

    // Check for rate limiting, max 1 OTP per minute per identifier+channel
    const recent = await tenantAdminOtpRepository.findRecent(userId, identifier, channel, 60);
    if (recent) {
      throw new BadRequestError("Please wait before requesting another OTP");
    }

    // Cap codes per identifier per hour so repeated requests cannot multiply guesses.
    const sentLastHour = await tenantAdminOtpRepository.countSince(userId, identifier, channel, 3600);
    if (sentLastHour >= parseInt(config.OTP_MAX_SENDS_PER_HOUR, 10)) {
      throw new BadRequestError("Too many codes requested. Please try again later.");
    }

    const code = this.generateCode();
    const expiresAt = new Date(Date.now() + parseInt(config.OTP_EXPIRY_MINUTES, 10) * 60 * 1000);
    const otpId = ulid();

    await tenantAdminOtpRepository.create({
      id: otpId,
      user_id: userId,
      identifier,
      // Only the HMAC is stored; the plain code goes to the user by email.
      code: hashOtpCode(otpId, code),
      channel,
      expires_at: expiresAt,
    });

    const minutes = parseInt(config.OTP_EXPIRY_MINUTES, 10);
    await notificationService.sendCustomEmail(
      identifier,
      `Your ${BRAND.name} verification code`,
      `<p>Your verification code is <strong style="font-size:20px;letter-spacing:2px;">${code}</strong>.</p>` +
        `<p>It expires in ${minutes} minutes. If you did not request it, you can ignore this email.</p>`
    );

    logger.info(`OTP sent via ${channel} to ${identifier} for user ${userId}`);
  }

  /**
   * Verify an OTP code. Returns true if valid, throws otherwise.
   */
  async verifyOtp(
    userId: string,
    identifier: string,
    channel: "email",
    code: string
  ): Promise<boolean> {
    const maxAttempts = parseInt(config.OTP_MAX_ATTEMPTS, 10);

    const otp = await tenantAdminOtpRepository.findLatestValid(userId, identifier, channel);

    if (!otp) {
      throw new BadRequestError("No valid OTP found. Please request a new one.");
    }

    // Count the attempt first, atomically, so parallel guesses cannot exceed the cap.
    if (!(await tenantAdminOtpRepository.claimAttempt(otp.id, maxAttempts))) {
      throw new BadRequestError("Too many verification attempts. Please request a new OTP.");
    }

    if (!otpCodeMatches(otp.id, code, otp.code)) {
      throw new BadRequestError("Invalid OTP code");
    }

    // Delete on use. Only one of two concurrent correct submissions removes the row.
    if (!(await tenantAdminOtpRepository.consume(otp.id))) {
      throw new BadRequestError("No valid OTP found. Please request a new one.");
    }

    return true;
  }
}

export default new OtpService();
