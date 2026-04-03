import { GoogleGenerativeAI } from '@google/generative-ai';
import type { IAIPostProvider, GeneratePostOptions } from '../core/interfaces.js';
import {
  PROMPT,
  AI_CONFIG,
  PATH_CONFIG,
  ALL_TOPICS,
  HOOK_INTENTS,
  BANNED_PHRASES,
  QUALITY_FILTER,
  CTA_INSTRUCTIONS,
  pickCtaMode,
  type CtaMode,
  POST_MODE_INSTRUCTIONS,
  pickPostMode,
  type PostMode,
} from '../config/index.js';
import { AIProviderError } from '../core/errors.js';
import { logger } from '../utils/logger.js';
import { truncate } from '../utils/string.js';

/**
 * Gemini-based AI post generation service.
 * Combines topic + hook intent + CTA mode + post mode.
 * Enforces banned phrases and quality filter with retries.
 */
export class GeminiService implements IAIPostProvider {
  constructor(private readonly apiKey: string) {}

  async getRandomTopic(): Promise<string> {
    if (!ALL_TOPICS.length) throw new AIProviderError('Topics list is empty');
    return ALL_TOPICS[Math.floor(Math.random() * ALL_TOPICS.length)] ?? '';
  }

  getRandomHookIntent(): string {
    return HOOK_INTENTS[Math.floor(Math.random() * HOOK_INTENTS.length)] ?? 'annoying_truth';
  }

  /**
   * Generates a post using topic + hook intent + CTA mode + post mode.
   * Retries on banned phrases or failed quality checks (up to maxRetries).
   *
   * @param options - Topic string (legacy) or GeneratePostOptions
   */
  async generatePost(options?: string | GeneratePostOptions): Promise<string> {
    const opts: GeneratePostOptions =
      typeof options === 'string' ? { topic: options } : (options ?? {});

    const topic = opts.customAngle ?? opts.topic ?? (await this.getRandomTopic());
    const hookIntent = opts.hookIntent ?? this.getRandomHookIntent();
    const ctaMode = (opts.ctaMode as CtaMode | undefined) ?? pickCtaMode();
    const postMode = (opts.postMode as PostMode | undefined) ?? pickPostMode();

    let lastText = '';

    for (let attempt = 1; attempt <= AI_CONFIG.maxRetries; attempt++) {
      // Vary hook on retries for more diverse attempts
      const currentHook = attempt === 1 ? hookIntent : this.getRandomHookIntent();
      const text = await this.callGemini(topic, currentHook, ctaMode, postMode);
      lastText = text;

      const banned = this.findBannedPhrase(text);
      if (banned) {
        logger.warn({ attempt, banned, topic }, 'Banned phrase — retrying');
        continue;
      }

      const quality = this.checkQuality(text);
      if (!quality.pass) {
        logger.warn({ attempt, reason: quality.reason, topic }, 'Quality check failed — retrying');
        continue;
      }

      logger.debug({ attempt, hookIntent: currentHook, topic, ctaMode, postMode }, 'Post accepted');
      return truncate(text, AI_CONFIG.threadCharLimit);
    }

    // Fallback: use last generated text regardless
    logger.warn({ topic, hookIntent, ctaMode, postMode }, 'Using fallback post after exhausting retries');
    return truncate(
      lastText || (await this.callGemini(topic, hookIntent, ctaMode, postMode)),
      AI_CONFIG.threadCharLimit
    );
  }

  // ── Private ───────────────────────────────────────────────────────────────

  private async callGemini(
    topic: string,
    hookIntent: string,
    ctaMode: CtaMode,
    postMode: PostMode
  ): Promise<string> {
    const genAI = new GoogleGenerativeAI(this.apiKey);
    const model = genAI.getGenerativeModel({ model: AI_CONFIG.model });
    const style = await this.getStyleContext();

    const postModeInstruction = POST_MODE_INSTRUCTIONS[postMode];

    const promptText = PROMPT
      .replace('{TOPIC}', topic)
      .replace('{HOOK_INTENT}', hookIntent)
      .replace('{CTA_INSTRUCTION}', CTA_INSTRUCTIONS[ctaMode])
      .replace('{POST_MODE_INSTRUCTION}', postModeInstruction);

    const fullPrompt = style
      ? `${promptText}\n\nДополнительный контекст голоса:\n${style}`
      : promptText;

    const result = await model.generateContent(fullPrompt);
    return result.response.text().trim();
  }

  private findBannedPhrase(text: string): string | null {
    const lower = text.toLowerCase();
    for (const phrase of BANNED_PHRASES) {
      if (lower.includes(phrase.toLowerCase())) return phrase;
    }
    return null;
  }

  /**
   * Lightweight quality heuristics for viral Russian content.
   * Rejects posts with generic openers, AI patterns, LinkedIn patterns, hollow endings, or excessive length.
   */
  private checkQuality(text: string): { pass: boolean; reason?: string } {
    const lower = text.toLowerCase().trim();
    const sentences = lower.split(/[.!?\n]/).map((s) => s.trim()).filter(Boolean);
    const firstSentence = sentences[0] ?? '';
    const lastSentence = sentences.at(-1) ?? '';

    for (const opener of QUALITY_FILTER.genericOpeners) {
      if (firstSentence.includes(opener)) {
        return { pass: false, reason: `generic opener: "${opener}"` };
      }
    }

    for (const pattern of QUALITY_FILTER.aiPatterns) {
      if (lower.includes(pattern)) {
        return { pass: false, reason: `AI pattern: "${pattern}"` };
      }
    }

    for (const pattern of QUALITY_FILTER.linkedinPatterns) {
      if (lower.includes(pattern)) {
        return { pass: false, reason: `LinkedIn pattern: "${pattern}"` };
      }
    }

    for (const ending of QUALITY_FILTER.weakEndings) {
      if (lastSentence.includes(ending)) {
        return { pass: false, reason: `weak ending: "${ending}"` };
      }
    }

    const newlineCount = (text.match(/\n/g) ?? []).length;
    if (newlineCount > QUALITY_FILTER.maxNewlines) {
      return { pass: false, reason: `too many newlines: ${newlineCount}` };
    }

    return { pass: true };
  }

  private async getStyleContext(): Promise<string> {
    const file = Bun.file(PATH_CONFIG.textStyle);
    if (!(await file.exists())) return '';
    return file.text();
  }
}
