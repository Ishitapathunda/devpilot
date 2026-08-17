const SENSITIVE_KEY_PATTERN = /(key|secret|token|password|authorization|passwordhash)/i;
const REDACTED = "[REDACTED]";

/**
 * Deep-clones a value, replacing any object property whose *key* looks
 * sensitive with a redaction marker. This is deliberately conservative —
 * it can over-redact (a field innocently named "keyboard" gets caught)
 * but that's the safer failure mode for something that guards secrets
 * in logs. Used before console.error'ing anything that might contain
 * tool inputs/outputs, since a file the agent reads could itself
 * contain an API key.
 */
export function redact(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(redact);
  }
  if (value && typeof value === "object") {
    const result: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value)) {
      result[key] = SENSITIVE_KEY_PATTERN.test(key) ? REDACTED : redact(val);
    }
    return result;
  }
  return value;
}
