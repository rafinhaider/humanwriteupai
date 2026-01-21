import { A as AI_DETECTOR_API_BASE_URL, a as AI_DETECTOR_API_KEY, c as checkUsageLimit, r as recordUsage, g as getUserType, b as countWords, p as prisma, e as enforceRateLimit } from "../../../../chunks/rateLimit.js";
class DetectorValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = "DetectorValidationError";
  }
}
class DetectorConfigError extends Error {
  constructor(message) {
    super(message);
    this.name = "DetectorConfigError";
  }
}
class DetectorServiceError extends Error {
  constructor(message) {
    super(message);
    this.name = "DetectorServiceError";
  }
}
const REQUEST_TIMEOUT_MS = 2e4;
async function naturalwriteDetect(content) {
  const url = `${AI_DETECTOR_API_BASE_URL}/api/v1/detect`;
  const requestBody = {
    content
  };
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "X-API-KEY": AI_DETECTOR_API_KEY
      },
      body: JSON.stringify(requestBody),
      signal: controller.signal
    });
    if (!response.ok) {
      await handleErrorResponse(response);
    }
    let data;
    try {
      data = await response.json();
    } catch {
      throw new DetectorServiceError("Detector service returned an invalid response. Please try again.");
    }
    if (!data || typeof data.score !== "number") {
      throw new DetectorServiceError("Detector service returned an invalid response. Please try again.");
    }
    if (data.score < 0 || data.score > 1) {
      throw new DetectorServiceError("Detector service returned an invalid response. Please try again.");
    }
    return data.score;
  } catch (error) {
    if (error instanceof DetectorValidationError || error instanceof DetectorConfigError || error instanceof DetectorServiceError) {
      throw error;
    }
    if (error instanceof Error && error.name === "AbortError") {
      throw new DetectorServiceError("Detector service timed out. Please try again with shorter text.");
    }
    if (error instanceof TypeError) {
      throw new DetectorServiceError("Unable to reach detector service. Please try again later.");
    }
    throw new DetectorServiceError("An unexpected error occurred. Please try again.");
  } finally {
    clearTimeout(timeoutId);
  }
}
async function handleErrorResponse(response) {
  const status = response.status;
  switch (status) {
    case 400:
      throw new DetectorValidationError(
        "The text could not be analyzed. Please check your input and try again."
      );
    case 401:
      throw new DetectorConfigError("Detector service is temporarily unavailable. Please try again later.");
    case 402:
      throw new DetectorServiceError("Detector service is temporarily unavailable. Please try again later.");
    case 403:
      throw new DetectorConfigError("Detector service is temporarily unavailable. Please try again later.");
    case 404:
      throw new DetectorConfigError("Detector service is not configured correctly. Please contact support.");
    case 429:
      throw new DetectorServiceError("Detector service is busy. Please try again in a few moments.");
    default:
      throw new DetectorServiceError("Detector service encountered an error. Please try again later.");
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
      message: "Please provide some text to analyze."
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
function generateExplanation(percentage) {
  if (percentage <= 15) {
    return "The text shows patterns typically associated with human writing.";
  }
  if (percentage <= 35) {
    return "The text shows mostly patterns associated with human writing, with some elements that may appear in AI-generated content.";
  }
  if (percentage <= 55) {
    return "The text shows a mix of patterns found in both human and AI-generated writing.";
  }
  if (percentage <= 75) {
    return "The text shows some patterns often associated with AI-generated content.";
  }
  if (percentage <= 90) {
    return "The text shows patterns frequently associated with AI-generated content.";
  }
  return "The text shows patterns commonly associated with AI-generated content.";
}
async function logDetectionHistory(userId, percentage) {
  try {
    await prisma.detectionHistory.create({
      data: {
        userId,
        percentage
      }
    });
  } catch (error) {
    console.error("[DetectorService] Failed to log detection history:", error);
  }
}
async function detectAI(request) {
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
  let score;
  try {
    score = await naturalwriteDetect(validatedText);
  } catch (error) {
    if (error instanceof DetectorValidationError) {
      return {
        error: true,
        message: error.message,
        status: 400
      };
    }
    if (error instanceof DetectorConfigError) {
      console.error("[DetectorService] Config error:", error.message);
      return {
        error: true,
        message: error.message,
        status: 503
      };
    }
    if (error instanceof DetectorServiceError) {
      return {
        error: true,
        message: error.message,
        status: 503
      };
    }
    console.error("[DetectorService] Unexpected error:", error);
    return {
      error: true,
      message: "An unexpected error occurred. Please try again.",
      status: 500
    };
  }
  const percentage = Math.round(score * 100);
  const explanation = generateExplanation(percentage);
  try {
    await recordUsage(identifier, wordCount);
  } catch (usageError) {
    console.error("[DetectorService] Failed to record usage:", usageError);
  }
  if (userId) {
    const userType = await getUserType(userId);
    if (userType === "paid") {
      logDetectionHistory(userId, percentage);
    }
  }
  return {
    percentage,
    explanation
  };
}
function isDetectError(result) {
  return "error" in result && result.error === true;
}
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
  return {
    valid: true,
    text: data.text
  };
}
const POST = async ({ request, locals }) => {
  const rateLimitResponse = enforceRateLimit(locals, "detect");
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
  const { text } = validation;
  const result = await detectAI({
    text,
    userId: locals.user?.id,
    fingerprint: locals.fingerprint || void 0,
    ip: locals.ip
  });
  if (isDetectError(result)) {
    return new Response(
      JSON.stringify({ error: result.message }),
      {
        status: result.status,
        headers: { "Content-Type": "application/json" }
      }
    );
  }
  return new Response(
    JSON.stringify({
      percentage: result.percentage,
      explanation: result.explanation,
      disclaimer: "AI detection tools are experimental and inconsistent. Results are informational only and should not be used as definitive proof."
    }),
    {
      status: 200,
      headers: { "Content-Type": "application/json" }
    }
  );
};
export {
  POST
};
