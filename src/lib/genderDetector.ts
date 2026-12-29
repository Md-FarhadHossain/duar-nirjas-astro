import { getEnv } from './env';

/**
 * Predicts Bangladeshi customer gender ('m' | 'f' | 'unknown') via Groq with a strict
 * AbortController timeout (default 1.5s) so checkout or partial-order saves never stall.
 */
export async function detectGenderWithTimeout(
  name: string | null | undefined,
  timeoutMs = 1500
): Promise<'m' | 'f' | 'unknown'> {
  const apiKey = getEnv('GROQ_API_KEY');
  if (!name?.trim() || !apiKey) return 'unknown';

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'llama-3.3-70b-versatile',
        messages: [
          {
            role: 'user',
            content: `What is the typical gender for the Bangladeshi name '${name.trim()}'? Reply with ONLY 'm' for male, 'f' for female, or 'unknown'. Do not include any other text.`,
          },
        ],
        temperature: 0.1,
        max_tokens: 10,
      }),
    });

    if (!res.ok) return 'unknown';
    const data = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const reply = data.choices?.[0]?.message?.content?.trim().toLowerCase();
    if (reply === 'm' || reply === 'f') return reply;
    return 'unknown';
  } catch (err) {
    if ((err as Error)?.name === 'AbortError') {
      console.warn(`[Groq] Gender detection timed out after ${timeoutMs}ms — falling back to unknown`);
    } else {
      console.error('[Groq] Gender detection error:', err);
    }
    return 'unknown';
  } finally {
    clearTimeout(timer);
  }
}
