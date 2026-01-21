import { PrismaClient, SubscriptionStatus } from "@prisma/client";
const AI_REWRITER_API_KEY = "nw_7975943db1acd19086e1c656c473cc346f5b09c350b554eb";
const AI_REWRITER_API_BASE_URL = "https://naturalwrite.com";
const AI_DETECTOR_API_KEY = "nw_7975943db1acd19086e1c656c473cc346f5b09c350b554eb";
const AI_DETECTOR_API_BASE_URL = "https://naturalwrite.com";
const globalForPrisma = globalThis;
const prisma = globalForPrisma.prisma ?? new PrismaClient({
  log: process.env.NODE_ENV === "development" ? ["query", "error", "warn"] : ["error"]
});
if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
const GUEST_DAILY_LIMIT = 300;
const FREE_USER_DAILY_LIMIT = 500;
function getTodayDate() {
  const now = /* @__PURE__ */ new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}
function toUTCMidnight(date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}
function countWords(text) {
  if (!text || typeof text !== "string") return 0;
  const trimmed = text.trim();
  if (trimmed === "") return 0;
  return trimmed.split(/\s+/).length;
}
async function getUserType(userId) {
  if (!userId) {
    return "guest";
  }
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      planId: true,
      subscription: {
        select: {
          status: true
        }
      }
    }
  });
  if (!user) {
    return "guest";
  }
  if (!user.planId) {
    return "free";
  }
  if (user.subscription?.status === SubscriptionStatus.ACTIVE || user.subscription?.status === SubscriptionStatus.TRIALING) {
    return "paid";
  }
  return "free";
}
async function getWordLimit(userId) {
  const userType = await getUserType(userId);
  if (userType === "guest") {
    return { limit: GUEST_DAILY_LIMIT, period: "daily" };
  }
  if (userType === "free") {
    return { limit: FREE_USER_DAILY_LIMIT, period: "daily" };
  }
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      plan: {
        select: {
          monthlyWordLimit: true
        }
      }
    }
  });
  if (!user?.plan) {
    return { limit: FREE_USER_DAILY_LIMIT, period: "daily" };
  }
  return { limit: user.plan.monthlyWordLimit, period: "monthly" };
}
async function getCurrentUsage(identifier) {
  const { userId, fingerprint } = identifier;
  if (userId) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        planId: true,
        subscription: {
          select: {
            status: true,
            periodStart: true,
            periodEnd: true
          }
        }
      }
    });
    const isPaid = user?.planId && (user.subscription?.status === SubscriptionStatus.ACTIVE || user.subscription?.status === SubscriptionStatus.TRIALING);
    if (isPaid && user.subscription?.periodStart && user.subscription?.periodEnd) {
      const periodStartDate = toUTCMidnight(user.subscription.periodStart);
      const periodEndDate = toUTCMidnight(user.subscription.periodEnd);
      const usage = await prisma.usage.aggregate({
        where: {
          userId,
          date: {
            gte: periodStartDate,
            lt: periodEndDate
          }
        },
        _sum: {
          wordsUsed: true
        }
      });
      return usage._sum.wordsUsed || 0;
    } else {
      const today = getTodayDate();
      const usage = await prisma.usage.findUnique({
        where: {
          userId_date: {
            userId,
            date: today
          }
        },
        select: {
          wordsUsed: true
        }
      });
      return usage?.wordsUsed || 0;
    }
  }
  if (fingerprint) {
    const today = getTodayDate();
    const usage = await prisma.usage.findUnique({
      where: {
        fingerprint_date: {
          fingerprint,
          date: today
        }
      },
      select: {
        wordsUsed: true
      }
    });
    return usage?.wordsUsed || 0;
  }
  return 0;
}
async function checkUsageLimit(identifier, requestedWords) {
  const { userId, fingerprint } = identifier;
  if (!userId && !fingerprint) {
    return {
      allowed: false,
      currentUsage: 0,
      limit: 0,
      remaining: 0,
      message: "Unable to identify user. Please try again."
    };
  }
  const [currentUsage, { limit, period }] = await Promise.all([
    getCurrentUsage(identifier),
    getWordLimit(userId || null)
  ]);
  const remaining = Math.max(0, limit - currentUsage);
  const wouldExceed = currentUsage + requestedWords > limit;
  if (wouldExceed) {
    const userType = await getUserType(userId || null);
    const periodText = period === "daily" ? "today" : "this billing period";
    let message;
    if (currentUsage >= limit) {
      message = `You've reached your ${period} limit of ${limit.toLocaleString()} words. `;
      if (userType === "guest") {
        message += "Sign up for a free account to get more words!";
      } else if (userType === "free") {
        message += "Upgrade to a paid plan for higher limits.";
      } else {
        message += "Your limit will reset at the start of your next billing period.";
      }
    } else {
      message = `This request would exceed your ${period} limit. `;
      message += `You have ${remaining.toLocaleString()} words remaining ${periodText}.`;
    }
    return {
      allowed: false,
      currentUsage,
      limit,
      remaining,
      message
    };
  }
  return {
    allowed: true,
    currentUsage,
    limit,
    remaining: remaining - requestedWords
  };
}
async function recordUsage(identifier, wordsUsed) {
  const { userId, fingerprint } = identifier;
  if (!userId && !fingerprint) {
    throw new Error("Cannot record usage without user ID or fingerprint");
  }
  const today = getTodayDate();
  if (userId) {
    await prisma.usage.upsert({
      where: {
        userId_date: {
          userId,
          date: today
        }
      },
      update: {
        wordsUsed: {
          increment: wordsUsed
        }
      },
      create: {
        userId,
        date: today,
        wordsUsed
      }
    });
  } else if (fingerprint) {
    await prisma.usage.upsert({
      where: {
        fingerprint_date: {
          fingerprint,
          date: today
        }
      },
      update: {
        wordsUsed: {
          increment: wordsUsed
        }
      },
      create: {
        fingerprint,
        date: today,
        wordsUsed
      }
    });
  }
}
const WINDOW_MS = 60 * 1e3;
const MAX_REQUESTS = 10;
const rateLimitStore = /* @__PURE__ */ new Map();
const CLEANUP_INTERVAL_MS = 5 * 60 * 1e3;
let cleanupTimer = null;
function ensureCleanupTimer() {
  if (cleanupTimer === null) {
    cleanupTimer = setInterval(() => {
      const now = Date.now();
      const cutoff = now - WINDOW_MS;
      for (const [key, entry] of rateLimitStore.entries()) {
        entry.timestamps = entry.timestamps.filter((ts) => ts > cutoff);
        if (entry.timestamps.length === 0) {
          rateLimitStore.delete(key);
        }
      }
    }, CLEANUP_INTERVAL_MS);
    if (cleanupTimer.unref) {
      cleanupTimer.unref();
    }
  }
}
function getRateLimitKey(locals, endpoint) {
  const identifier = locals.user?.id || locals.fingerprint || locals.ip;
  return `${endpoint}:${identifier}`;
}
function checkRateLimit(key) {
  ensureCleanupTimer();
  const now = Date.now();
  const windowStart = now - WINDOW_MS;
  let entry = rateLimitStore.get(key);
  if (!entry) {
    entry = { timestamps: [] };
    rateLimitStore.set(key, entry);
  }
  entry.timestamps = entry.timestamps.filter((ts) => ts > windowStart);
  const currentCount = entry.timestamps.length;
  const allowed = currentCount < MAX_REQUESTS;
  const remaining = Math.max(0, MAX_REQUESTS - currentCount - (allowed ? 1 : 0));
  let resetAt;
  let retryAfterMs;
  if (entry.timestamps.length > 0) {
    const oldestTimestamp = entry.timestamps[0];
    resetAt = new Date(oldestTimestamp + WINDOW_MS);
    if (!allowed) {
      retryAfterMs = oldestTimestamp + WINDOW_MS - now;
    }
  } else {
    resetAt = new Date(now + WINDOW_MS);
  }
  if (allowed) {
    entry.timestamps.push(now);
  }
  return {
    allowed,
    remaining,
    resetAt,
    retryAfterMs
  };
}
function createRateLimitResponse(result) {
  const retryAfter = result.retryAfterMs ? Math.ceil(result.retryAfterMs / 1e3) : 60;
  return new Response(
    JSON.stringify({
      error: "Too many requests. Please slow down.",
      retryAfterSeconds: retryAfter
    }),
    {
      status: 429,
      headers: {
        "Content-Type": "application/json",
        "Retry-After": String(retryAfter),
        "X-RateLimit-Limit": String(MAX_REQUESTS),
        "X-RateLimit-Remaining": String(result.remaining),
        "X-RateLimit-Reset": result.resetAt.toISOString()
      }
    }
  );
}
function enforceRateLimit(locals, endpoint) {
  const key = getRateLimitKey(locals, endpoint);
  const result = checkRateLimit(key);
  if (!result.allowed) {
    return createRateLimitResponse(result);
  }
  return null;
}
export {
  AI_DETECTOR_API_BASE_URL as A,
  AI_DETECTOR_API_KEY as a,
  countWords as b,
  checkUsageLimit as c,
  AI_REWRITER_API_BASE_URL as d,
  enforceRateLimit as e,
  AI_REWRITER_API_KEY as f,
  getUserType as g,
  prisma as p,
  recordUsage as r
};
