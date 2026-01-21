import { d as AI_REWRITER_API_BASE_URL, f as AI_REWRITER_API_KEY, c as checkUsageLimit, r as recordUsage, b as countWords, e as enforceRateLimit } from "../../../../chunks/rateLimit.js";
class RewriterValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "RewriterValidationError";
  }
}
class RewriterConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = "RewriterConfigError";
  }
}
class RewriterServiceError extends Error {
  constructor(message) {
    super(message);
    this.name = "RewriterServiceError";
  }
}
const REQUEST_TIMEOUT_MS = 6e4;
async function naturalwriteHumanize(content) {
  const url = `${AI_REWRITER_API_BASE_URL}/api/v1/humanize`;
  const requestBody = {
    content,
    style: "default"
    // MVP: always use default style
  };
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${AI_REWRITER_API_KEY}`
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal
    });
    clearTimeout(timeoutId);
    if (!response.ok) {
      await handleErrorResponse(response);
    }
    const data = await response.json();
    if (!data || typeof data.output !== "string") {
      throw new RewriterServiceError("Rewriter service returned an invalid response. Please try again.");
    }
    return data.output;
  } catch (error) {
    clearTimeout(timeoutId);
    if (error instanceof RewriterValidationError || error instanceof RewriterConfigError || error instanceof RewriterServiceError) {
      throw error;
    }
    if (error instanceof Error && error.name === "AbortError") {
      throw new RewriterServiceError("Rewriter service timed out. Please try again with shorter text.");
    }
    if (error instanceof TypeError) {
      throw new RewriterServiceError("Unable to reach rewriter service. Please try again later.");
    }
    throw new RewriterServiceError("An unexpected error occurred. Please try again.");
  }
}
async function handleErrorResponse(response) {
  const status = response.status;
  switch (status) {
    case 400:
      throw new RewriterValidationError(
        "The text could not be processed. Please check your input and try again."
      );
    case 401:
      throw new RewriterConfigError("Rewriter service is temporarily unavailable. Please try again later.");
    case 402:
      throw new RewriterServiceError("Rewriter service is temporarily unavailable. Please try again later.");
    case 403:
      throw new RewriterConfigError("Rewriter service is temporarily unavailable. Please try again later.");
    case 404:
      throw new RewriterConfigError("Rewriter service is not configured correctly. Please contact support.");
    case 429:
      throw new RewriterServiceError("Rewriter service is busy. Please try again in a few moments.");
    default:
      throw new RewriterServiceError("Rewriter service encountered an error. Please try again later.");
  }
}
const MIN_WORDS = 20;
const MIN_CHARS = 100;
const MAX_CHARS = 1e4;
function validateInput(text) {
  if (typeof text !== "string") {
    return {
      valid: false,
      message: "Text must be a string."
    };
  }
  const trimmed = text.trim();
  if (trimmed.length === 0) {
    return {
      valid: false,
      message: "Please provide some text to rewrite."
    };
  }
  if (trimmed.length < MIN_CHARS) {
    return {
      valid: false,
      message: `Text must be at least ${MIN_CHARS} characters. You provided ${trimmed.length} characters.`
    };
  }
  if (trimmed.length > MAX_CHARS) {
    return {
      valid: false,
      message: `Text must not exceed ${MAX_CHARS.toLocaleString()} characters. You provided ${trimmed.length.toLocaleString()} characters.`
    };
  }
  const wordCount = countWords(trimmed);
  if (wordCount < MIN_WORDS) {
    return {
      valid: false,
      message: `Text must be at least ${MIN_WORDS} words. You provided ${wordCount} words.`
    };
  }
  return {
    valid: true,
    text: trimmed,
    wordCount
  };
}
async function rewriteText(request) {
  const { text, userId, fingerprint, ip } = request;
  const validation = validateInput(text);
  if (!validation.valid) {
    return {
      error: true,
      message: validation.message,
      status: 400
    };
  }
  const { text: validatedText, wordCount } = validation;
  const identifier = userId ? { userId } : { fingerprint, ip };
  if (!userId && (!fingerprint || !ip)) {
    return {
      error: true,
      message: "Unable to identify user. Please try again.",
      status: 400
    };
  }
  const usageCheck = await checkUsageLimit(identifier, wordCount);
  if (!usageCheck.allowed) {
    return {
      error: true,
      message: usageCheck.message || "Usage limit exceeded.",
      status: 403
    };
  }
  let rewrittenText;
  try {
    rewrittenText = await naturalwriteHumanize(validatedText);
  } catch (error) {
    if (error instanceof RewriterValidationError) {
      return {
        error: true,
        message: error.message,
        status: 400
      };
    }
    if (error instanceof RewriterConfigError) {
      console.error("[RewriterService] Config error:", error.message);
      return {
        error: true,
        message: error.message,
        status: 503
      };
    }
    if (error instanceof RewriterServiceError) {
      return {
        error: true,
        message: error.message,
        status: 503
      };
    }
    console.error("[RewriterService] Unexpected error:", error);
    return {
      error: true,
      message: "An unexpected error occurred. Please try again.",
      status: 500
    };
  }
  try {
    await recordUsage(identifier, wordCount);
  } catch (usageError) {
    console.error("[RewriterService] Failed to record usage:", usageError);
  }
  return {
    text: rewrittenText
  };
}
function isRewriteError(result) {
  return "error" in result && result.error === true;
}
const VALID_MODES = ["standard", "fluent", "formal", "simple", "creative"];
const VALID_READING_LEVELS = ["elementary", "middle_school", "high_school", "college", "professional"];
function validateRequestBody(body) {
  if (!body || typeof body !== "object") {
    return { valid: false, message: "Request body must be a JSON object." };
  }
  const data = body;
  if (!("text" in data)) {
    return { valid: false, message: "Missing required field: text" };
  }
  if (typeof data.text !== "string") {
    return { valid: false, message: 'Field "text" must be a string.' };
  }
  let mode = "standard";
  if ("mode" in data && data.mode !== void 0 && data.mode !== null) {
    if (typeof data.mode !== "string") {
      return { valid: false, message: 'Field "mode" must be a string.' };
    }
    if (!VALID_MODES.includes(data.mode)) {
      return {
        valid: false,
        message: `Invalid mode. Must be one of: ${VALID_MODES.join(", ")}`
      };
    }
    mode = data.mode;
  }
  let preserveMeaning = true;
  if ("preserveMeaning" in data && data.preserveMeaning !== void 0 && data.preserveMeaning !== null) {
    if (typeof data.preserveMeaning !== "boolean") {
      return { valid: false, message: 'Field "preserveMeaning" must be a boolean.' };
    }
    preserveMeaning = data.preserveMeaning;
  }
  let targetReadingLevel;
  if ("targetReadingLevel" in data && data.targetReadingLevel !== void 0 && data.targetReadingLevel !== null) {
    if (typeof data.targetReadingLevel !== "string") {
      return { valid: false, message: 'Field "targetReadingLevel" must be a string.' };
    }
    if (!VALID_READING_LEVELS.includes(data.targetReadingLevel)) {
      return {
        valid: false,
        message: `Invalid targetReadingLevel. Must be one of: ${VALID_READING_LEVELS.join(", ")}`
      };
    }
    targetReadingLevel = data.targetReadingLevel;
  }
  return {
    valid: true,
    text: data.text,
    mode,
    preserveMeaning,
    targetReadingLevel
  };
}
const POST = async ({ request, locals }) => {
  const rateLimitResponse = enforceRateLimit(locals, "rewrite");
  if (rateLimitResponse) {
    return rateLimitResponse;
  }
  let body;
  try {
    body = await request.json();
  } catch {
    return new Response(
      JSON.stringify({ error: "Invalid JSON in request body." }),
      {
        status: 400,
        headers: { "Content-Type": "application/json" }
      }
    );
  }
  const validation = validateRequestBody(body);
  if (!validation.valid) {
    return new Response(
      JSON.stringify({ error: validation.message }),
      {
        status: 400,
        headers: { "Content-Type": "application/json" }
      }
    );
  }
  const { text, mode, preserveMeaning, targetReadingLevel } = validation;
  const result = await rewriteText({
    text,
    userId: locals.user?.id,
    fingerprint: locals.fingerprint || void 0,
    ip: locals.ip
  });
  if (isRewriteError(result)) {
    return new Response(
      JSON.stringify({ error: result.message }),
      {
        status: result.status,
        headers: { "Content-Type": "application/json" }
      }
    );
  }
  return new Response(
    JSON.stringify({ text: result.text }),
    {
      status: 200,
      headers: { "Content-Type": "application/json" }
    }
  );
};
export {
  POST
};
