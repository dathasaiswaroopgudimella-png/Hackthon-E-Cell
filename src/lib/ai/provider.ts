/**
 * IMPACTCORE AI PROVIDER AGNOSTIC LAYER
 * (Primary: NVIDIA NIM | Fallback: Gemini API)
 */

export interface DecisionExplanation {
  explanation: string;
  providerUsed: 'NVIDIA' | 'GEMINI' | 'MOCK';
  timestamp: string;
}

const NVIDIA_ENDPOINT = 'https://integrate.api.nvidia.com/v1/chat/completions';
const NVIDIA_MODEL = 'meta/llama-3.1-70b-instruct';

const GEMINI_ENDPOINT_BASE = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent';

/**
 * Builds the explanation prompt focusing strictly on trade-offs and reasoning.
 */
function buildPrompt(
  profileName: string,
  changeDescription: string,
  scoreBefore: number,
  scoreAfter: number,
  violations: Array<{ name: string; message: string; severity: string }>,
  options: Array<{ name: string; description: string; score?: number }>,
  selectedOptionName?: string
): { system: string; user: string } {
  const system = `You are the Explainable AI Reasoning subsystem of ImpactCore.
Your purpose is to explain operational consequences, constraint violations, and recovery strategy trade-offs.

ABSOLUTE BEHAVIORAL GUARANTEES:
1. NEVER perform mathematical computations, scheduling logic, or optimization.
2. Rely strictly on the values, scores, and options supplied by the deterministic calculation engine.
3. Keep explanations highly professional, concise, and audit-friendly.
4. Output in clean Markdown prose. Avoid bullet-point overload. Use paragraphs for general explanations, and list elements only when contrasting options.`;

  const violationsStr = violations.length > 0 
    ? violations.map(v => `- [${v.severity.toUpperCase()}] ${v.name}: ${v.message}`).join('\n')
    : 'None (System stabilized)';

  const optionsStr = options.map((opt, i) => 
    `${i + 1}. **${opt.name}**\n   - Strategy: ${opt.description}\n   - Resulting Propagation Score: ${opt.score !== undefined ? opt.score : 'N/A'}`
  ).join('\n');

  const selectedStr = selectedOptionName 
    ? `The decision-maker has selected recovery option: **${selectedOptionName}**.`
    : 'No recovery option has been approved yet.';

  const user = `
[Operational Profile]
${profileName}

[Operational Change Event]
${changeDescription}

[Deterministic Engine Baseline (Post-Change)]
- Propagation Score (Unrecovered): ${scoreBefore}
- Constraint Violations:
${violationsStr}

[Generated Recovery Candidates]
${optionsStr}

[Active Decision State]
${selectedStr}
${selectedOptionName ? `Resulting Score after recovery: ${scoreAfter}` : ''}

Please draft an explanation report answering:
1. Why did this operational cascade occur, and what was the primary constraint failure?
2. What are the key operational trade-offs of the recovery strategies?
3. Why is the recommended option preferred (or why is the selected option the most suitable, if one is selected)?

Limit your response to 300 words of professional, structured prose.
`;

  return { system, user };
}

/**
 * Call NVIDIA NIM API
 */
async function callNvidia(system: string, user: string, apiKey: string): Promise<string> {
  const response = await fetch(NVIDIA_ENDPOINT, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model: NVIDIA_MODEL,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user }
      ],
      temperature: 0.2,
      max_tokens: 800,
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`NVIDIA NIM API error (${response.status}): ${errorText}`);
  }

  const json = await response.json();
  return json.choices[0]?.message?.content || '';
}

/**
 * Call Gemini API
 */
async function callGemini(system: string, user: string, apiKey: string): Promise<string> {
  const url = GEMINI_ENDPOINT_BASE;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    body: JSON.stringify({
      contents: [
        {
          role: 'user',
          parts: [
            { text: `SYSTEM INSTRUCTIONS:\n${system}\n\nUSER PROMPT:\n${user}` }
          ]
        }
      ],
      generationConfig: {
        temperature: 0.2,
        maxOutputTokens: 800,
      }
    })
  });

  if (!response.ok) {
    const errorText = await response.text();
    throw new Error(`Gemini API error (${response.status}): ${errorText}`);
  }

  const json = await response.json();
  return json.candidates?.[0]?.content?.parts?.[0]?.text || '';
}

/**
 * Agnostic entrypoint to generate AI explanations.
 * Automatically tries NVIDIA first, then falls back to Gemini, then falls back to Mock explanation.
 */
export async function explainDecisionImpact(
  profileName: string,
  changeDescription: string,
  scoreBefore: number,
  scoreAfter: number,
  violations: Array<{ name: string; message: string; severity: string }>,
  options: Array<{ name: string; description: string; score?: number }>,
  selectedOptionName?: string
): Promise<DecisionExplanation> {
  const nvidiaKey = process.env.NVIDIA_API_KEY || '';
  const geminiKey = process.env.GEMINI_API_KEY || '';
  
  const { system, user } = buildPrompt(
    profileName,
    changeDescription,
    scoreBefore,
    scoreAfter,
    violations,
    options,
    selectedOptionName
  );

  const timestamp = new Date().toISOString();

  // 1. Try NVIDIA NIM (Primary)
  if (nvidiaKey && !nvidiaKey.startsWith('MOCK_')) {
    try {
      const explanation = await callNvidia(system, user, nvidiaKey);
      return { explanation, providerUsed: 'NVIDIA', timestamp };
    } catch (e) {
      console.warn('NVIDIA NIM API failed, trying Gemini fallback...', e);
    }
  }

  // 2. Try Gemini API (Fallback)
  if (geminiKey && !geminiKey.startsWith('MOCK_')) {
    try {
      const explanation = await callGemini(system, user, geminiKey);
      return { explanation, providerUsed: 'GEMINI', timestamp };
    } catch (e) {
      console.warn('Gemini API fallback failed, using Mock explanation...', e);
    }
  }

  // 3. Fallback to Local Mock Explanation (Offline / Dev Mode)
  const mockExplanation = `### Operational Propagation Analysis (Mock)

**1. Root Cause & Cascading Impact**
The operational change event (*${changeDescription}*) directly triggered a schedule delay downstream. This caused a critical conflict on resources, driving the Propagation Score to **${scoreBefore}**. Primary constraint failures include resource concurrency limits and deadline thresholds.

**2. Recovery Strategy Assessment**
- The primary recommendation resolves the critical constraint violations by allocating alternate standby resources and sliding dependent starts.
- Other strategies require higher buffer trade-offs or expand capacity at increased operational overhead.

**3. Selected Strategy Rationale**
${selectedOptionName ? `The selected option (**${selectedOptionName}**) successfully restores system equilibrium, stabilizing the propagation score down to **${scoreAfter}** and clearing all critical violations.` : 'Selecting the primary recommendation is advised as it resolves the scheduling overlap without extending overall timeline thresholds.'}
`;

  return { explanation: mockExplanation, providerUsed: 'MOCK', timestamp };
}
