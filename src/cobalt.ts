const DEFAULT_COBALT_API_URLS =
  "https://rue-cobalt.xenon.zone,https://cobaltapi.cjs.nz";

const REQUEST_TIMEOUT_MS = 15_000;

const GENERIC_USER_MESSAGE =
  "I couldn't download this TikTok. Please try again later.";
const BUSY_USER_MESSAGE =
  "The download service is busy right now. Please try again in a minute.";
const UNAVAILABLE_USER_MESSAGE =
  "This TikTok isn't available. It may be private, deleted, or region-locked.";

const configuredApiUrls = process.env.COBALT_API_URLS?.trim();
const apiUrls = (configuredApiUrls || DEFAULT_COBALT_API_URLS)
  .split(",")
  .map((value) => value.trim().replace(/\/+$/, ""))
  .filter(Boolean);

if (apiUrls.length === 0) {
  throw new Error("COBALT_API_URLS must contain at least one URL");
}

for (const apiUrl of apiUrls) {
  let parsed: URL;
  try {
    parsed = new URL(apiUrl);
  } catch {
    throw new Error(`Invalid cobalt API URL: ${apiUrl}`);
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new Error(`Cobalt API URL must use HTTP(S): ${apiUrl}`);
  }
}

const apiKey = process.env.COBALT_API_KEY?.trim() || undefined;

export interface CobaltVideo {
  url: string;
  filename?: string;
}

export class CobaltError extends Error {
  constructor(
    message: string,
    readonly code: string,
    readonly userMessage: string = GENERIC_USER_MESSAGE,
    readonly retryable = false,
  ) {
    super(message);
    this.name = "CobaltError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function describeErrorCode(code: string): string {
  if (
    code.includes("rate_limit") ||
    code.includes("rate-limit") ||
    code.includes("queue")
  ) {
    return BUSY_USER_MESSAGE;
  }
  if (code.includes("content")) {
    return UNAVAILABLE_USER_MESSAGE;
  }
  if (code.includes("auth")) {
    return "The download service requires authentication. The bot owner needs to update its configuration.";
  }
  return GENERIC_USER_MESSAGE;
}

function errorCodeFromPayload(payload: unknown): string | undefined {
  if (!isRecord(payload) || !isRecord(payload.error)) return undefined;
  return typeof payload.error.code === "string" ? payload.error.code : undefined;
}

async function requestVideo(
  baseUrl: string,
  tiktokUrl: string,
): Promise<CobaltVideo> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Content-Type": "application/json",
  };
  if (apiKey) {
    headers.Authorization = `Api-Key ${apiKey}`;
  }

  let response: Response;
  try {
    response = await fetch(`${baseUrl}/`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        url: tiktokUrl,
        videoQuality: "720",
        downloadMode: "auto",
        filenameStyle: "basic",
        allowH265: false,
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (error) {
    throw new CobaltError(
      `request to ${baseUrl} failed: ${error instanceof Error ? error.message : String(error)}`,
      "cobalt.request.failed",
      GENERIC_USER_MESSAGE,
      true,
    );
  }

  let payload: unknown;
  try {
    payload = await response.json();
  } catch {
    payload = undefined;
  }

  if (!response.ok) {
    const code = errorCodeFromPayload(payload);
    throw new CobaltError(
      `cobalt returned HTTP ${response.status}${code ? ` (${code})` : ""}`,
      code ?? `cobalt.http.${response.status}`,
      response.status === 429
        ? BUSY_USER_MESSAGE
        : code
          ? describeErrorCode(code)
          : GENERIC_USER_MESSAGE,
      true,
    );
  }

  if (payload === undefined) {
    throw new CobaltError(
      "cobalt returned invalid JSON",
      "cobalt.invalid-json",
      GENERIC_USER_MESSAGE,
      true,
    );
  }

  if (!isRecord(payload) || typeof payload.status !== "string") {
    throw new CobaltError(
      "cobalt returned an unexpected payload",
      "cobalt.invalid-payload",
      GENERIC_USER_MESSAGE,
      true,
    );
  }

  switch (payload.status) {
    case "tunnel":
    case "redirect": {
      if (typeof payload.url !== "string" || payload.url.length === 0) {
        throw new CobaltError(
          "cobalt returned no video URL",
          "cobalt.missing-url",
          GENERIC_USER_MESSAGE,
          true,
        );
      }
      return {
        url: payload.url,
        filename:
          typeof payload.filename === "string" ? payload.filename : undefined,
      };
    }
    case "picker":
      throw new CobaltError(
        "post is a photo slideshow",
        "picker",
        "This TikTok is a photo slideshow. Only videos are supported.",
      );
    case "local-processing":
      throw new CobaltError(
        "cobalt requires local processing",
        "local-processing",
        "This video needs processing that the bot can't do.",
      );
    case "error": {
      const code = errorCodeFromPayload(payload) ?? "error.unknown";
      throw new CobaltError(
        `cobalt error: ${code}`,
        code,
        describeErrorCode(code),
        true,
      );
    }
    default:
      throw new CobaltError(
        `unexpected cobalt status: ${payload.status}`,
        "cobalt.unexpected-status",
        GENERIC_USER_MESSAGE,
        true,
      );
  }
}

/**
 * Asks the configured community cobalt instances for a downloadable video URL.
 * Instances are tried in order until one responds with a video.
 */
export async function resolveTikTokVideo(
  tiktokUrl: string,
): Promise<CobaltVideo> {
  let lastError: CobaltError | undefined;

  for (const baseUrl of apiUrls) {
    try {
      return await requestVideo(baseUrl, tiktokUrl);
    } catch (error) {
      const cobaltError =
        error instanceof CobaltError
          ? error
          : new CobaltError(
              `unexpected error: ${String(error)}`,
              "cobalt.unknown",
              GENERIC_USER_MESSAGE,
              true,
            );

      if (!cobaltError.retryable) {
        throw cobaltError;
      }

      lastError = cobaltError;
      console.warn(`[cobalt] ${baseUrl} failed (${cobaltError.code})`);
    }
  }

  throw (
    lastError ??
    new CobaltError(
      "no cobalt instance configured",
      "cobalt.no-instance",
      GENERIC_USER_MESSAGE,
    )
  );
}
