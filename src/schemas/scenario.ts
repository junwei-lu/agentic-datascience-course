/**
 * tsim/v1 — terminal-scenario schema (design/04 §Terminal simulator).
 *
 * Scenarios are scripted simulations: steps gate on learner input, then play
 * frames (typed agent output, tool calls, hook events, approvals…).
 * Validated at build by the `scenarios` collection and again by
 * `scripts/validate-content.ts` (scenarioIds must resolve).
 *
 * Semantic rulings encoded here (frozen at A1):
 * - `input.placeholder` is REQUIRED — it doubles as the guided-mode input,
 *   so a step without one cannot render run-buttons.
 * - frames may carry an optional `text_r` (R-dialect text) ONLY when
 *   `lang_sensitive: true`; R variants override only lang-sensitive frames.
 */
import { z } from 'astro/zod';

export const toolSchema = z.enum(['cc', 'cx']);
export const langSchema = z.enum(['py', 'r', 'any']);

/** Input matching rules — exact string, regex source, or keyword groups. */
export const acceptRuleSchema = z.union([
  z.object({ exact: z.string() }).strict(),
  z.object({ regex: z.string() }).strict(),
  z
    .object({
      keywords: z
        .object({
          /** Outer array = AND groups; inner array = OR synonyms. */
          require: z.array(z.array(z.string().min(1)).min(1)).min(1),
          forbid: z.array(z.string().min(1)).optional(),
        })
        .strict(),
    })
    .strict(),
]);

export const frameTypeSchema = z.enum([
  'banner',
  'system',
  'agent_text',
  'tool_call',
  'tool_result',
  'hook_event',
  'approval',
  'file_diff',
  'error',
  'success',
]);

/** One arm of an approval branch: jump (`goto`) or detour (`frames`+`rejoin`). */
const branchArmSchema = z
  .object({
    /** Step id to jump to, or the keyword "next". */
    goto: z.string().optional(),
    frames: z.lazy(() => z.array(frameSchema)).optional(),
    /** Step id to replay after the detour frames. */
    rejoin: z.string().optional(),
  })
  .strict()
  .refine((arm) => arm.goto !== undefined || arm.frames !== undefined, {
    message: 'branch arm needs `goto` or `frames`',
  });

export type FrameInput = {
  type: z.infer<typeof frameTypeSchema>;
  text: string;
  text_r?: string;
  delay_ms?: number;
  typing?: number | false;
  lang_sensitive?: boolean;
  branch?: { y?: z.input<typeof branchArmSchema>; n?: z.input<typeof branchArmSchema> };
};

export const frameSchema: z.ZodType<FrameInput> = z.lazy(() =>
  z
    .object({
      type: frameTypeSchema,
      text: z.string(),
      /** R-dialect override — allowed only on lang-sensitive frames. */
      text_r: z.string().optional(),
      delay_ms: z.number().int().nonnegative().optional(),
      /** Characters per second, or `false` to print instantly. */
      typing: z.union([z.number().positive(), z.literal(false)]).optional(),
      lang_sensitive: z.boolean().optional(),
      /** Approval frames branch on y/n; "n" detours and rejoins. */
      branch: z
        .object({ y: branchArmSchema.optional(), n: branchArmSchema.optional() })
        .strict()
        .optional(),
    })
    .strict()
    .refine((f) => f.text_r === undefined || f.lang_sensitive === true, {
      message: '`text_r` is only allowed when `lang_sensitive: true`',
    }),
);

export const predictSchema = z
  .object({
    question: z.string(),
    options: z
      .array(
        z
          .object({
            id: z.string(),
            text: z.string(),
            correct: z.boolean().optional(),
            note: z.string().optional(),
          })
          .strict(),
      )
      .min(2),
  })
  .strict();

export const fsEffectSchema = z
  .object({
    op: z.enum(['create', 'modify', 'delete']),
    path: z.string(),
    badge: z.string().optional(),
  })
  .strict();

export const calloutSchema = z
  .object({
    /** "frame:<n>" or "line:/regex/". */
    anchor: z.string().regex(/^(frame:\d+|line:\/.+\/)$/, {
      message: 'anchor must be "frame:<n>" or "line:/regex/"',
    }),
    text: z.string(),
    tone: z.enum(['note', 'warn', 'win']),
  })
  .strict();

export const stepSchema = z
  .object({
    id: z.string(),
    input: z
      .object({
        kind: z.enum(['command', 'agent_prompt', 'approval', 'keypress']),
        accept: z.array(acceptRuleSchema).min(1),
        /** Three-strike hint ladder: nudge → answer shape → show me. */
        hints: z.array(z.string()).max(3).default([]),
        /** REQUIRED — doubles as the guided-mode input (semantic ruling). */
        placeholder: z.string().min(1),
      })
      .strict(),
    /** Predict-observe-explain frame, recorded but never penalized. */
    predict: predictSchema.optional(),
    frames: z.array(frameSchema).min(1),
    fs_effects: z.array(fsEffectSchema).optional(),
    callouts: z.array(calloutSchema).optional(),
  })
  .strict();

export const scenarioSchema = z
  .object({
    schema: z.literal('tsim/v1'),
    meta: z
      .object({
        id: z.string(),
        title: z.string(),
        /** Lesson code, e.g. "C2". */
        lesson: z.string().regex(/^[A-F]\d$/),
        tool: toolSchema,
        lang: langSchema,
        /** Shared beat-structure parent for CC/CX twins. */
        variant_of: z.string().optional(),
        est_minutes: z.number().positive(),
        milestone: z.string(),
        role: z.string(),
        prereqs: z.array(z.string()).default([]),
        on_complete: z
          .array(
            z.union([
              z.object({ emit: z.string() }).strict(),
              z.object({ unlock: z.string() }).strict(),
              z.object({ journal_stub: z.string() }).strict(),
              z
                .object({
                  loop_iteration: z
                    .object({
                      iteration: z.number().int().positive(),
                      severityBefore: z.number().int().nonnegative(),
                      severityAfter: z.number().int().nonnegative(),
                      humanGated: z.boolean().optional(),
                      note: z.string().optional(),
                    })
                    .strict(),
                })
                .strict(),
            ]),
          )
          .default([]),
      })
      .strict(),
    ui: z
      .object({
        panes: z.array(z.enum(['terminal', 'filetree'])).min(1),
        /** Registry pack ids enabled for free-type interjections. */
        free_registry: z.array(z.string()).default([]),
      })
      .strict(),
    fs_initial: z
      .array(
        z
          .object({ path: z.string(), note: z.string().optional(), badge: z.string().optional() })
          .strict(),
      )
      .default([]),
    steps: z.array(stepSchema).min(1),
    end: z.object({ message: z.string(), markComplete: z.boolean() }).strict(),
  })
  .strict()
  /**
   * Cross-cutting integrity rules (original #13 'Zod superRefine pass'):
   *  - branch only on approval frames;
   *  - every branch `goto`/`rejoin` resolves to a real step id ("next" is a
   *    reserved goto keyword, always legal);
   *  - a predict frame names exactly one correct option.
   * (The three-strike hint cap is enforced inline by `hints` `.max(3)`.)
   */
  .superRefine((scenario, ctx) => {
    const stepIds = new Set(scenario.steps.map((s) => s.id));

    scenario.steps.forEach((step, si) => {
      // predict: exactly one correct option.
      if (step.predict) {
        const correct = step.predict.options.filter((o) => o.correct === true).length;
        if (correct !== 1) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['steps', si, 'predict', 'options'],
            message: `predict must have exactly one correct option (found ${correct})`,
          });
        }
      }

      step.frames.forEach((frame, fi) => {
        if (!frame.branch) return;
        // branch only on approval frames.
        if (frame.type !== 'approval') {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['steps', si, 'frames', fi, 'branch'],
            message: `branch is only allowed on an "approval" frame (found "${frame.type}")`,
          });
        }
        for (const armKey of ['y', 'n'] as const) {
          const arm = frame.branch[armKey];
          if (!arm) continue;
          if (arm.goto !== undefined && arm.goto !== 'next' && !stepIds.has(arm.goto)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['steps', si, 'frames', fi, 'branch', armKey, 'goto'],
              message: `branch goto "${arm.goto}" does not match any step id`,
            });
          }
          if (arm.rejoin !== undefined && !stepIds.has(arm.rejoin)) {
            ctx.addIssue({
              code: z.ZodIssueCode.custom,
              path: ['steps', si, 'frames', fi, 'branch', armKey, 'rejoin'],
              message: `branch rejoin "${arm.rejoin}" does not match any step id`,
            });
          }
        }
      });
    });
  });

export type Scenario = z.infer<typeof scenarioSchema>;

/**
 * Free-type command-registry pack (design/04 §Free-type registry):
 * ordered match rules → static output or a template over the live fs state.
 */
export const registrySchema = z
  .object({
    id: z.string(),
    /** Where the pack's commands are recognized. */
    context: z.enum(['shell', 'session', 'any']).default('any'),
    rules: z
      .array(
        z
          .object({
            match: acceptRuleSchema,
            output: z.string().optional(),
            template: z.enum(['filetree_ls', 'cat_from_fs', 'milestone_check']).optional(),
          })
          .strict()
          .refine((r) => (r.output === undefined) !== (r.template === undefined), {
            message: 'rule needs exactly one of `output` or `template`',
          }),
      )
      .min(1),
    /** Gentle fallback suggesting known commands. */
    fallback: z.string().optional(),
  })
  .strict();

export type RegistryPack = z.infer<typeof registrySchema>;
