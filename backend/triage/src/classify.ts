import * as z from 'zod';
import type { CallModel } from './claude.ts';
import { escapeXml, type PromptTemplate, render } from './template.ts';

export const CATEGORIES = [
  'cancel_booking',
  'change_dates',
  'policy_question',
  'complaint',
  'unclear',
] as const;

export type Category = (typeof CATEGORIES)[number];

/** The output contract, enforced in code: unknown fields are rejected. */
export const ClassificationSchema = z.strictObject({
  evidence: z.string().min(1).max(200),
  category: z.enum(CATEGORIES),
  booking_id: z
    .string()
    .regex(/^BK-\d+$/, 'phải có dạng BK- kèm số')
    .nullable(),
  confidence: z.enum(['high', 'low']),
  needs_human: z.boolean(),
});

export type Classification = z.infer<typeof ClassificationSchema>;

/** The model gets the first try plus at most this many corrections. */
export const MAX_REPROMPTS = 2;

export interface Attempt {
  reply: string;
  /** The JSON the model sent, before any check. Undefined if it was not JSON. */
  parsed?: unknown;
  errors: string[];
}

export interface TriageResult {
  status: 'ok' | 'failed';
  classification?: Classification;
  /** Decided in code, not by the model: see route(). */
  needsHuman: boolean;
  attempts: Attempt[];
}

const normalize = (value: string) =>
  value.replace(/\s+/g, ' ').trim().toLowerCase();

export function parseJson(reply: string): unknown {
  const text = reply
    .trim()
    .replace(/^```(?:json)?\s*\n?/, '')
    .replace(/\n?```$/, '')
    .trim();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('Câu trả lời không phải JSON hợp lệ.');
  }
}

/** Rules the schema cannot express. Each returns a message the model can act on. */
export function checkRules(result: Classification, message: string): string[] {
  const errors: string[] = [];
  const haystack = normalize(message);
  const quoted = normalize(result.evidence);
  if (
    !haystack.includes(quoted) &&
    !normalize(escapeXml(message)).includes(quoted)
  ) {
    errors.push(
      'evidence phải là một đoạn liền mạch chép nguyên văn từ tin nhắn, không sửa chữ và không ghép nhiều đoạn.',
    );
  }
  if (
    result.booking_id !== null &&
    !haystack.includes(result.booking_id.toLowerCase())
  ) {
    errors.push(
      `booking_id "${result.booking_id}" không có trong tin nhắn; chỉ ghi mã có trong tin nhắn, không có thì ghi null.`,
    );
  }
  return errors;
}

/**
 * Who handles the message is a business rule, so code decides it. The model's
 * needs_human can only add an escalation, never remove one.
 */
export function route(result: Classification): boolean {
  return (
    result.needs_human ||
    result.category === 'complaint' ||
    result.category === 'unclear' ||
    result.confidence === 'low'
  );
}

export function validate(
  reply: string,
  message: string,
): { attempt: Attempt; classification?: Classification } {
  let parsed: unknown;
  try {
    parsed = parseJson(reply);
  } catch (error) {
    return { attempt: { reply, errors: [(error as Error).message] } };
  }
  const schema = ClassificationSchema.safeParse(parsed);
  if (!schema.success) {
    const errors = schema.error.issues.map(
      (issue) => `${issue.path.join('.') || '(object)'}: ${issue.message}`,
    );
    return { attempt: { reply, parsed, errors } };
  }
  const errors = checkRules(schema.data, message);
  return {
    attempt: { reply, parsed, errors },
    classification: errors.length === 0 ? schema.data : undefined,
  };
}

export async function classify(
  message: string,
  deps: { template: PromptTemplate; callModel: CallModel; messageId?: string },
): Promise<TriageResult> {
  const system = render(deps.template.system, {});
  const firstUser = render(deps.template.user, {
    message_id: deps.messageId ?? 'm1',
    message,
  });
  const attempts: Attempt[] = [];
  let user = firstUser;

  for (let attemptNo = 0; attemptNo <= MAX_REPROMPTS; attemptNo++) {
    const { text } = await deps.callModel({ system, user });
    const { attempt, classification } = validate(text, message);
    attempts.push(attempt);
    if (classification) {
      return {
        status: 'ok',
        classification,
        needsHuman: route(classification),
        attempts,
      };
    }
    // Re-prompt with the exact errors; never resend the same prompt as is.
    user = `${firstUser}\n\n<previous_answer>\n${escapeXml(text)}\n</previous_answer>\n\n<validation_errors>\n${attempt.errors.map((error) => `- ${escapeXml(error)}`).join('\n')}\n</validation_errors>\n\nCâu trả lời trước bị chương trình từ chối vì các lỗi trên. Trả lại object JSON đã sửa theo output_contract.`;
  }
  // Fail visibly: a person looks at it instead of the program guessing.
  return { status: 'failed', needsHuman: true, attempts };
}
