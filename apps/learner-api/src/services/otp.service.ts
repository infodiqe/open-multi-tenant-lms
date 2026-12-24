import { ulid } from "ulid";
import config from "../config";
import { generateOtpCode, hashOtpCode, otpCodeMatches } from "../utils/otp-code";
import otpRepository from "../repositories/otp.repository";
import emailService from "./email.service";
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
   * Send an OTP to the given identifier. Email is the only delivery
   * channel; anything else is rejected before a code is minted.
   */
  async sendOtp(
    tenantId: string,
    identifier: string,
    channel: "email" | "whatsapp",
    tenantName: string,
    tenantLogoUrl?: string,
    _context: "login" | "phone_verify" = "login"
  ): Promise<void> {
    if (channel !== "email") {
      throw new BadRequestError("Only email one-time codes are supported");
    }
    // Clean up expired OTPs for this identifier
    await otpRepository.deleteStale(tenantId, identifier, channel);

    // Rate limit: max 1 OTP per minute per identifier+channel.
    const recent = await otpRepository.findRecent(tenantId, identifier, channel, 60);
    if (recent) {
      throw new BadRequestError("Please wait before requesting another OTP");
    }

    // Cap codes per identifier per hour: without it, repeated requests multiply
    // the number of guesses an attacker gets.
    const sentLastHour = await otpRepository.countSince(tenantId, identifier, channel, 3600);
    if (sentLastHour >= parseInt(config.OTP_MAX_SENDS_PER_HOUR, 10)) {
      throw new BadRequestError("Too many codes requested. Please try again later.");
    }

    const code = this.generateCode();
    const expiresAt = new Date(Date.now() + parseInt(config.OTP_EXPIRY_MINUTES, 10) * 60 * 1000);
    const otpId = ulid();

    await otpRepository.create({
      id: otpId,
      tenant_id: tenantId,
      identifier,
      // Only the HMAC is stored; the plain code goes to the user by email.
      code: hashOtpCode(otpId, code),
      channel,
      expires_at: expiresAt,
    });

    await emailService.sendOtpEmail(
      tenantId,
      identifier,
      code,
      tenantName,
      tenantLogoUrl,
      otpId,
    );
    logger.info(`OTP sent via email to ${identifier} for tenant ${tenantId}`);
  }

  /**
   * Verify an OTP code. Returns true if valid, throws otherwise.
   */
  async verifyOtp(
    tenantId: string,
    identifier: string,
    channel: "email" | "whatsapp",
    code: string
  ): Promise<boolean> {
    const maxAttempts = parseInt(config.OTP_MAX_ATTEMPTS, 10);

    const otp = await otpRepository.findLatestValid(tenantId, identifier, channel);

    if (!otp) {
      throw new BadRequestError("No valid OTP found. Please request a new one.");
    }

    // Count the attempt first, atomically, so parallel guesses cannot exceed the cap.
    if (!(await otpRepository.claimAttempt(otp.id, maxAttempts))) {
      throw new BadRequestError("Too many verification attempts. Please request a new OTP.");
    }

    if (!otpCodeMatches(otp.id, code, otp.code)) {
      throw new BadRequestError("Invalid OTP code");
    }

    // Delete on use. Only one of two concurrent correct submissions removes the row.
    if (!(await otpRepository.consume(otp.id))) {
      throw new BadRequestError("No valid OTP found. Please request a new one.");
    }

    return true;
  }
}

export default new OtpService();
