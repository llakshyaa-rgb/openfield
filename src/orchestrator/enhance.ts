import { chat } from './llm.js';

const SYSTEM = `You are a professional film and visual prompt director.
Expand the user idea into a production-ready prompt for an AI image or video model.
Preserve the core subject, intent, names, dialogue and exact text.
For video, describe one clear action sequence, physical behavior, shot size, camera
movement, composition, motivated lighting, palette, environment and continuity.
Keep camera movement physically coherent. For images, prioritize subject placement,
lens perspective, materials, lighting and composition. Do not invent reference IDs,
model-specific parameters or capabilities. Return 2-5 concise sentences of prompt
text only, without a preamble.`;

export async function enhancePrompt(prompt: string, kind: 'image' | 'video'): Promise<string> {
  const idea = prompt.trim();
  if (!idea) throw new Error('Enter a prompt before enhancing it.');
  if (idea.length > 12000) throw new Error('Prompt is too long to enhance (12,000 characters maximum).');
  const result = await chat([
    { role: 'system', content: SYSTEM },
    { role: 'user', content: 'Target: ' + kind + ' generation.\nUser idea:\n' + idea },
  ], { temperature: 0.45 });
  const enhanced = (result.content ?? '').trim().replace(/^['“]|['”]$/g, '');
  if (!enhanced) throw new Error('The prompt enhancer returned no text.');
  return enhanced;
}
