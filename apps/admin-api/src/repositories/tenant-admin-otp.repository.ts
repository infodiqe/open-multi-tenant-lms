import { db } from "../db/connection";

interface OtpRow {
  id: string;
  user_id: string;
  identifier: string;
  code: string;
  channel: string;
  expires_at: Date;
  verified: boolean;
  attempts: number;
  created_at: Date;
}

interface OtpInsert {
  id: string;
  user_id: string;
  identifier: string;
  code: string;
  channel: string;
  expires_at: Date;
}

class TenantAdminOtpRepository {
  async create(data: OtpInsert): Promise<void> {
    await db
      .insertInto("tenant_admin_otp_codes")
      .values({
        ...data,
        verified: false,
        attempts: 0,
        created_at: new Date(),
      })
      .execute();
  }

  /**
   * Find the latest non-expired, non-verified OTP for the given user + identifier + channel.
   */
  async findLatestValid(
    userId: string,
    identifier: string,
    channel: string
  ): Promise<OtpRow | undefined> {
    return db
      .selectFrom("tenant_admin_otp_codes")
      .selectAll()
      .where("user_id", "=", userId)
      .where("identifier", "=", identifier)
      .where("channel", "=", channel)
      .where("verified", "=", false)
      .where("expires_at", ">", new Date())
      .orderBy("created_at", "desc")
      .executeTakeFirst();
  }

  /**
   * Find a recent OTP created within the last `secondsAgo` seconds (for rate limiting).
   */
  async findRecent(
    userId: string,
    identifier: string,
    channel: string,
    secondsAgo: number
  ): Promise<OtpRow | undefined> {
    const cutoff = new Date(Date.now() - secondsAgo * 1000);
    return db
      .selectFrom("tenant_admin_otp_codes")
      .selectAll()
      .where("user_id", "=", userId)
      .where("identifier", "=", identifier)
      .where("channel", "=", channel)
      .where("created_at", ">", cutoff)
      .executeTakeFirst();
  }

  /**
   * Count one verification attempt against a code, atomically. Returns false
   * when the code already used its allowance (or is gone), so concurrent guesses
   * cannot exceed the cap.
   */
  async claimAttempt(id: string, maxAttempts: number): Promise<boolean> {
    const row = await db
      .updateTable("tenant_admin_otp_codes")
      .set((eb) => ({ attempts: eb("attempts", "+", 1) }))
      .where("id", "=", id)
      .where("verified", "=", false)
      .where("attempts", "<", maxAttempts)
      .returning("id")
      .executeTakeFirst();
    return Boolean(row);
  }

  /** Delete a code once it has been used. True only for the caller that removed it. */
  async consume(id: string): Promise<boolean> {
    const res = await db.deleteFrom("tenant_admin_otp_codes").where("id", "=", id).executeTakeFirst();
    return Number(res.numDeletedRows) > 0;
  }

  /** Codes created for this identifier in the last `secondsAgo` seconds, including spent ones. */
  async countSince(userId: string, identifier: string, channel: string, secondsAgo: number): Promise<number> {
    const cutoff = new Date(Date.now() - secondsAgo * 1000);
    const row = await db
      .selectFrom("tenant_admin_otp_codes")
      .select((eb) => eb.fn.countAll<string>().as("n"))
      .where("user_id", "=", userId)
      .where("identifier", "=", identifier)
      .where("channel", "=", channel)
      .where("created_at", ">", cutoff)
      .executeTakeFirst();
    return Number(row?.n ?? 0);
  }

  /**
   * Delete codes older than an hour (kept that long so the hourly send cap can count them) for the given user + identifier + channel.
   */
  async deleteStale(userId: string, identifier: string, channel: string): Promise<void> {
    await db
      .deleteFrom("tenant_admin_otp_codes")
      .where("user_id", "=", userId)
      .where("identifier", "=", identifier)
      .where("channel", "=", channel)
      .where("created_at", "<", new Date(Date.now() - 60 * 60 * 1000))
      .execute();
  }
}

export default new TenantAdminOtpRepository();
