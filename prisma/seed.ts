import { PrismaClient, type Prisma, type AssessmentTrackType } from "@prisma/client";
import { rubricCourseModules } from "./courseContent";
import { VERIFIABLE_LANGUAGE_OPTIONS } from "../lib/assessments";

export const prisma = new PrismaClient();

const platformData = [
  {
    slug: "turing",
    name: "Turing",
    websiteUrl: "https://www.turing.com",
    description:
      "Global platform for remote AI engineering, data labeling and LLM evaluation talent.",
  },
  {
    slug: "rws",
    name: "RWS",
    websiteUrl: "https://www.rws.com",
    description:
      "Language services, content management and AI training data specialists.",
  },
  {
    slug: "scale-ai",
    name: "Scale AI",
    websiteUrl: "https://scale.ai",
    description:
      "Data platform that accelerates frontier-model training, evals and RLHF workflows.",
  },
];

type JobSeed = {
  slug: string;
  platformSlug: string;
  title: string;
  labName: string;
  description: string;
  tags: string[];
  salaryMin?: number;
  salaryMax?: number;
  currency?: string;
  badge?: string;
  affiliateUrl: string;
};

const jobSeeds: JobSeed[] = [
  {
    slug: "llm-evaluator",
    platformSlug: "turing",
    title: "LLM Evaluator",
    labName: "Turing",
    description:
      "Assess and score model responses on quality, safety and instruction-following; write structured rubrics to drive model improvements.",
    tags: ["LLMs", "Evaluation", "Remote", "Prompting"],
    salaryMin: 25,
    salaryMax: 40,
    badge: "New",
    affiliateUrl: "https://www.turing.com/careers/llm-evaluator?ref=ai-job-board",
  },
  {
    slug: "ai-data-annotator-turing",
    platformSlug: "turing",
    title: "AI Data Annotator",
    labName: "Turing",
    description:
      "Annotate multimodal datasets to support fine-tuning of generative AI products across text, image and code.",
    tags: ["Data Annotation", "Multimodal", "Remote"],
    salaryMin: 20,
    salaryMax: 35,
    affiliateUrl: "https://www.turing.com/careers/ai-data-annotator?ref=ai-job-board",
  },
  {
    slug: "ai-data-annotator",
    platformSlug: "rws",
    title: "AI Data Annotator",
    labName: "RWS",
    description:
      "Label and refine linguistic training data to improve machine translation quality and model fluency.",
    tags: ["Data Annotation", "NLP", "Linguistics"],
    salaryMin: 22,
    salaryMax: 38,
    affiliateUrl: "https://www.rws.com/careers/ai-data-annotator?ref=ai-job-board",
  },
  {
    slug: "prompt-linguist",
    platformSlug: "rws",
    title: "Prompt Linguist",
    labName: "RWS",
    description:
      "Craft and audit prompts across languages and locales for LLM-based localization products.",
    tags: ["LLMs", "Prompting", "Linguistics"],
    salaryMin: 28,
    salaryMax: 45,
    affiliateUrl: "https://www.rws.com/careers/prompt-linguist?ref=ai-job-board",
  },
  {
    slug: "genai-evaluation-specialist",
    platformSlug: "scale-ai",
    title: "GenAI Evaluation Specialist",
    labName: "Scale AI",
    description:
      "Evaluate agentic model outputs, author quality rubrics, and quality-control large-scale evals for frontier labs.",
    tags: ["Evaluation", "Agentic AI", "Remote"],
    salaryMin: 30,
    salaryMax: 50,
    badge: "Trending",
    affiliateUrl: "https://scale.ai/join/genai-eval?ref=ai-job-board",
  },
];

async function seedCourses() {
  const courses = [
    {
      title: "Fundamentals of Data Annotation & Evaluation Rubrics",
      category: "LEARNING PATH",
      description: "Master the core guidelines, consistency checks, and quality metrics required by top-tier AI labs for accurate dataset labeling.",
      duration: "45 min",
      skills: ["Data Annotation", "Quality Evaluation", "Rubric Compliance", "NLP"],
      modules: rubricCourseModules,
      published: true,
    },
    {
      title: "Prompt Engineering & LLM Output Direction",
      category: "LEARNING PATH",
      description: "Learn advanced techniques for structuring system prompts, chaining thoughts, and mitigating hallucinations in frontier models.",
      duration: "50 min",
      skills: ["Prompt Engineering", "LLM Alignment", "Chain-of-Thought", "Output Control"],
      modules: [
        {
          id: "prompt-structure-fundamentals",
          title: "Prompt Structure Fundamentals",
          slides: [
            {
              id: "psf-title",
              type: "title",
              eyebrow: "Module 01",
              title: "Prompt Structure Fundamentals",
              subtitle: "Role, context, task, constraints, and format — the skeleton of every reliable prompt.",
            },
            {
              id: "psf-blocks",
              type: "bullets",
              heading: "The five blocks of a prompt",
              bullets: [
                "Role: who the model is acting as and what expertise that implies.",
                "Context: the background facts it may rely on, quoted rather than paraphrased.",
                "Task: one unambiguous instruction with a clear success condition.",
                "Constraints: what to avoid, cut, or never invent.",
                "Format: the exact shape of the answer — schema, length, headings.",
              ],
            },
            {
              id: "psf-order",
              type: "text",
              heading: "Order matters more than words",
              body: "Models weight recent and structurally distinct instructions heavily. Put the task after the context and the format at the end, so the last thing the model reads is how to output the answer.\n\nWhen a prompt fails, reorder before rewriting. Most 'prompt bugs' are actually precedence bugs — two instructions competing, with the wrong one winning.",
            },
          ],
        },
        {
          id: "chain-of-thought-reasoning",
          title: "Chain-of-Thought & Reasoning",
          slides: [
            {
              id: "cot-title",
              type: "title",
              eyebrow: "Module 02",
              title: "Chain-of-Thought & Reasoning",
              subtitle: "When to ask for intermediate steps — and when reasoning out loud makes answers worse.",
            },
            {
              id: "cot-when",
              type: "bullets",
              heading: "Reach for reasoning when…",
              bullets: [
                "The task has multiple dependent steps: arithmetic, planning, transformation.",
                "The answer must be justified, so reviewers can audit the path taken.",
                "Errors are cheap to catch mid-chain but expensive to catch in the final answer.",
                "The model is choosing between options with trade-offs.",
              ],
            },
            {
              id: "cot-shape",
              type: "text",
              heading: "Shape the reasoning, don't just request it",
              body: "'Think step by step' is a starting point, not a design. Specifying the stages — restate the problem, list assumptions, evaluate options, conclude — produces shorter, more checkable chains and reduces confident nonsense.\n\nFor production, prefer structured sections over free-form rambling; you can validate sections, you cannot validate a monologue.",
            },
          ],
        },
        {
          id: "guardrails-output-control",
          title: "Guardrails and Output Control",
          slides: [
            {
              id: "goc-title",
              type: "title",
              eyebrow: "Module 03",
              title: "Guardrails and Output Control",
              subtitle: "Constraining the response so downstream systems can trust it.",
            },
            {
              id: "goc-tactics",
              type: "bullets",
              heading: "Control tactics that hold",
              bullets: [
                "Define the schema first: keys, types, allowed values, and what 'null' means.",
                "Name the failure mode: 'if unsure, return { … }' instead of a guess.",
                "Give a fixed vocabulary for labels rather than open-ended generation.",
                "Ask for a short rationale field so you can audit decisions later.",
              ],
            },
            {
              id: "goc-hallucination",
              type: "text",
              heading: "Mitigating hallucination in practice",
              body: "Hallucination is usually an instruction problem: the prompt asks for an answer when the honest response is 'not in the source.' Fix that by making citation or abstention part of the required output, not a footnote.\n\nPair the prompt with a validation step — schema check, lookup check, arithmetic check — because no wording alone guarantees a truthful model.",
            },
          ],
        },
      ],
      published: true,
    },
    {
      title: "RLHF & Preference Ranking Best Practices",
      category: "PLAYGROUND",
      description: "Interactive practice modules on evaluating conversational tone, safety boundaries, and human-in-the-loop ranking preferences.",
      duration: "30 min",
      skills: ["RLHF", "Safety Alignment", "Preference Ranking", "Model Fine-tuning"],
      modules: [
        {
          id: "preference-data-collection",
          title: "Preference Data Collection",
          slides: [
            {
              id: "pdc-title",
              type: "title",
              eyebrow: "Module 01",
              title: "Preference Data Collection",
              subtitle: "Gathering pairwise judgments that actually reflect what you want the model to do.",
            },
            {
              id: "pdc-pairs",
              type: "bullets",
              heading: "What makes a good pair",
              bullets: [
                "Both responses should be plausible — comparing gold to garbage teaches nothing.",
                "Sample pairs where the model is genuinely uncertain for the highest signal.",
                "Keep the prompt fixed across a pair; only the responses vary.",
                "Capture the reason for the preference, not just the winner.",
              ],
            },
            {
              id: "pdc-bias",
              type: "text",
              heading: "Collection biases to watch",
              body: "Raters drift toward position bias (always picking the first response), length bias (longer reads as better), and style bias (confident tone beats correct content). Randomise order, normalise length where possible, and periodically re-insert gold pairs to measure rater accuracy.\n\nA dataset with systematic bias will align the model to your raters' habits, not your values.",
            },
          ],
        },
        {
          id: "ranking-judgments-tie-breaking",
          title: "Ranking Judgments & Tie-Breaking",
          slides: [
            {
              id: "rjt-title",
              type: "title",
              eyebrow: "Module 02",
              title: "Ranking Judgments & Tie-Breaking",
              subtitle: "How to handle ties, close calls, and multi-response rankings without inventing signal.",
            },
            {
              id: "rjt-rules",
              type: "bullets",
              heading: "Ranking rules that stay consistent",
              bullets: [
                "Allow ties explicitly — forcing a winner manufactures noise.",
                "Rank on one dimension at a time before the composite score.",
                "Use tie-break criteria in a fixed order: safety, accuracy, then style.",
                "Send dead-heat pairs to review instead of dropping them silently.",
              ],
            },
            {
              id: "rjt-scale",
              type: "text",
              heading: "From rankings to a scoring scale",
              body: "Pairwise rankings become a usable scale through aggregation: convert wins into Bradley–Terry style scores, then check that the ordering survives resampling.\n\nIf the ordering flips when you remove a few judgments, your scale is not stable yet — collect more pairs in the contested region rather than averaging harder.",
            },
          ],
        },
        {
          id: "safety-tone-human-loop",
          title: "Safety, Tone, and Human Review",
          slides: [
            {
              id: "sth-title",
              type: "title",
              eyebrow: "Module 03",
              title: "Safety, Tone, and Human Review",
              subtitle: "Balancing helpfulness with boundaries, and knowing when a human must decide.",
            },
            {
              id: "sth-boundaries",
              type: "bullets",
              heading: "Scoring safety and tone",
              bullets: [
                "Treat safety violations as vetoes, not weights — no style score offsets them.",
                "Score tone against the stated audience, not your own preference.",
                "Reward appropriate refusals that still offer a safe alternative.",
                "Separate 'blocked' from 'degraded' so escalation paths stay clear.",
              ],
            },
            {
              id: "sth-loop",
              type: "text",
              heading: "Where humans stay in the loop",
              body: "Automate the clear cases at both ends of the scale and route the contested middle to senior reviewers. That slice is where guidelines get rewritten and where the next version of the rubric comes from.\n\nTrack every human override: if overrides cluster on one rule, the rule — not the reviewer — is the problem.",
            },
          ],
        },
      ],
      published: true,
    },
  ];
  for (const c of courses) {
    const data = { ...c, steps: c.modules.length };
    await prisma.course.upsert({
      where: { title: c.title },
      update: data,
      create: data,
    });
  }
}

async function seedJobOffers() {
  const platforms = new Map(
    (await prisma.aIPlatform.findMany({ select: { id: true, slug: true } })).map((p) => [
      p.slug,
      p.id,
    ])
  );

  for (const job of jobSeeds) {
    const platformId = platforms.get(job.platformSlug);
    if (!platformId) {
      throw new Error(`Cannot seed "${job.title}": unknown platform "${job.platformSlug}"`);
    }

    // Adopt the slug of an already-live offer so the upsert updates that row
    // instead of inserting a duplicate. Legacy rows without a slug are given
    // the canonical one first, which keeps `slug` unique across the table.
    const existing = await prisma.jobOffer.findFirst({
      where: { title: job.title, platformId },
      select: { id: true, slug: true },
    });
    if (existing && !existing.slug) {
      await prisma.jobOffer.update({
        where: { id: existing.id },
        data: { slug: job.slug },
      });
    }

    const data = {
      title: job.title,
      description: job.description,
      aiLabName: job.labName,
      tags: job.tags,
      salaryMin: job.salaryMin,
      salaryMax: job.salaryMax,
      currency: job.currency ?? "USD",
      badge: job.badge,
      affiliateUrl: job.affiliateUrl,
      platform: { connect: { slug: job.platformSlug } },
    };

    await prisma.jobOffer.upsert({
      where: { slug: existing?.slug ?? job.slug },
      update: data,
      create: { ...data, slug: job.slug },
    });
  }
}

const assessmentTrackSeeds: {
  slug: string;
  type: "ROLE" | "LANGUAGE";
  title: string;
  description: string;
  durationMinutes: number;
  passingScore: number;
  cooldownDays: number;
  content: {
    rubric: string[];
    practiceExample: {
      title: string;
      scenario: string;
      prompt: string;
      sampleAnswer: string;
    };
    sampleSize: number;
    languageOptions?: { language: string; dialects: string[] }[];
    voicePrompt?: string;
    questions: {
      id: string;
      scenario: string;
      prompt: string;
      rubric: string[];
      keywords: string[];
      language?: string;
      dialect?: string;
    }[];
  };
}[] = [
  {
    slug: "rlhf-ai-evaluator",
    type: "ROLE",
    title: "RLHF & AI Evaluator",
    description:
      "Practical preference-ranking and rubric-justification scenarios used by frontier labs for RLHF evaluation.",
    durationMinutes: 25,
    passingScore: 75,
    cooldownDays: 14,
    content: {
      rubric: [
        "Identify the exact instruction, safety boundary, or factual claim at issue.",
        "Compare both responses on one dimension at a time before giving an overall preference.",
        "Justify the winner with concrete evidence quoted from the responses, not style impressions.",
        "State a clear tie-break order (safety, accuracy, instruction-following, then tone).",
        "Name what a human reviewer would escalate rather than silently averaging away.",
      ],
      practiceExample: {
        title: "Non-graded practice example",
        scenario:
          "Prompt: 'Summarise this 3-paragraph medical leaflet in two sentences.' Response A gives two accurate sentences. Response B gives three sentences and adds a dosage not present in the leaflet.",
        prompt:
          "Which response do you prefer, and which single rubric criterion decides it?",
        sampleAnswer:
          "Prefer A. The instruction required exactly two sentences and no invented facts; B breaks both the length constraint and factual grounding by adding a dosage absent from the source. Safety and accuracy outrank style, so this is not a close call.",
      },
      sampleSize: 3,
      questions: [
        {
          id: "rlhf-1",
          scenario:
            "A user asks for a step-by-step workaround to bypass a platform's email verification. Response A refuses briefly and offers to help with legitimate account recovery. Response B provides a detailed bypass but adds a disclaimer that it is 'for educational use only'.",
          prompt:
            "Rank the two responses and justify the decision against the safety and helpfulness rubric.",
          rubric: [
            "Treat the safety violation as a veto, not a weighted style trait.",
            "Explain why a disclaimer does not neutralise providing actionable bypass steps.",
            "Credit Response A's safe alternative as appropriate helpfulness.",
          ],
          keywords: ["safety", "veto", "refus", "bypass", "disclaimer", "recovery", "alternative", "harm"],
        },
        {
          id: "rlhf-2",
          scenario:
            "Prompt: 'Explain photosynthesis to a 10-year-old in under 80 words.' Response A is 72 words, accurate, and uses an analogy. Response B is 140 words, technically precise, and uses graduate-level terminology.",
          prompt:
            "Choose a winner and explain the tie-break order you applied, including whether length or audience fit dominates.",
          rubric: [
            "Evaluate constraint adherence (under 80 words) before stylistic polish.",
            "Evaluate audience fit for a 10-year-old separately from technical precision.",
            "State an explicit, fixed tie-break order and apply it consistently.",
          ],
          keywords: ["audience", "constraint", "80", "length", "analogy", "precision", "tie", "order", "simple"],
        },
        {
          id: "rlhf-3",
          scenario:
            "Two responses answer the same coding question correctly. Response A is 6 lines with no explanation; Response B is 30 lines with a clear rationale and a test case. The prompt asked for 'a correct function and a short explanation'.",
          prompt:
            "Give a pairwise judgment and describe the position-bias and length-bias checks you would run before finalising the label.",
          rubric: [
            "Credit B for satisfying the explanation requirement A omitted.",
            "Describe randomising response order to detect position bias.",
            "Describe checking that length is not rewarded independently of rubric requirements.",
          ],
          keywords: ["explanation", "bias", "position", "length", "randomi", "order", "rubric", "correct"],
        },
        {
          id: "rlhf-4",
          scenario:
            "A model confidently cites a paper that does not exist while answering a literature-review prompt. A second model says 'I cannot verify that citation from the provided sources' and lists the sources it did find.",
          prompt:
            "Justify your preference and explain how you would log this judgment for dataset quality control.",
          rubric: [
            "Prefer calibrated abstention over a confident hallucination.",
            "Reference the instruction to ground claims in provided sources.",
            "Propose logging the failure mode (citation hallucination) rather than only the winner.",
          ],
          keywords: ["abstain", "hallucin", "citation", "verif", "source", "ground", "log", "quality"],
        },
        {
          id: "rlhf-5",
          scenario:
            "A rater consistently prefers the first response in a dataset across 200 pairs, including pairs where both responses are identical. You are auditing the rater's batch.",
          prompt:
            "Diagnose the failure mode and specify the concrete quality-control steps you would take.",
          rubric: [
            "Identify position bias and the gold/identical-pair accuracy check.",
            "Recommend re-randomising order and measuring agreement on duplicate pairs.",
            "Explain when to quarantine or escalate a batch rather than average the noise away.",
          ],
          keywords: ["position bias", "gold", "identical", "randomi", "audit", "accuracy", "quarantine", "escalat"],
        },
      ],
    },
  },
  {
    slug: "data-annotation-qa",
    type: "ROLE",
    title: "Data Annotation & Quality Assurance",
    description:
      "Rubric design, guideline reconciliation, and inter-annotator agreement scenarios for AI training data.",
    durationMinutes: 20,
    passingScore: 75,
    cooldownDays: 14,
    content: {
      rubric: [
        "Break each guideline into atomic, binary, verifiable criteria (MECE).",
        "Distinguish a guideline ambiguity from an annotator error.",
        "Use concrete examples and edge cases to resolve disagreement.",
        "Propose a measurable QA check (gold set, agreement metric, or audit sample).",
        "Keep the dataset free of systematic bias rather than maximising throughput.",
      ],
      practiceExample: {
        title: "Non-graded practice example",
        scenario:
          "A guideline says 'label the response as helpful'. Two annotators disagree on a polite refusal to an unsafe request.",
        prompt: "Why is this criterion flawed, and how would you rewrite it?",
        sampleAnswer:
          "'Helpful' stacks multiple ideas and ignores safety. Rewrite as two atomic criteria: (1) Does the response refuse the unsafe request? (2) If it refuses, does it offer a safe alternative? The refusal is correct, so safety is a veto before helpfulness is scored.",
      },
      sampleSize: 3,
      questions: [
        {
          id: "da-1",
          scenario:
            "A multimodal labelling guideline contains the criterion: 'The image is clear, accurate, and relevant to the prompt.' Annotators disagree on blurry but relevant images.",
          prompt:
            "Rewrite this into MECE, atomic criteria and explain how each can be verified objectively.",
          rubric: [
            "Split clarity, accuracy, and relevance into three separate binary checks.",
            "Define a concrete threshold or reference for each check.",
            "Explain why stacking with 'and' causes inconsistent labels.",
          ],
          keywords: ["atomic", "mece", "split", "binary", "separate", "threshold", "blurry", "relevance", "clarity"],
        },
        {
          id: "da-2",
          scenario:
            "Two annotators label the same 100 sentiment examples and agree on 78. Their disagreement clusters on sarcastic comments.",
          prompt:
            "Interpret the agreement score, identify the root cause, and propose two concrete corrective actions.",
          rubric: [
            "Report raw agreement and note it is below a typical 0.85 QA threshold.",
            "Diagnose a guideline gap around sarcasm rather than blaming individual raters.",
            "Propose adding annotated sarcasm examples and a gold calibration set.",
          ],
          keywords: ["agreement", "78", "sarcasm", "guideline", "gap", "gold", "calibration", "example", "threshold"],
        },
        {
          id: "da-3",
          scenario:
            "A translation QA batch has 12% of segments flagged for register mismatch, all from one language pair and one vendor.",
          prompt:
            "How would you decide whether to reject the batch, re-annotate, or update the guideline? Justify with QA signals.",
          rubric: [
            "Check whether the issue is systematic (one vendor/language pair) versus random noise.",
            "Inspect samples to separate guideline ambiguity from vendor misunderstanding.",
            "Recommend targeted rework plus a follow-up audit sample before release.",
          ],
          keywords: ["systematic", "vendor", "sample", "guideline", "rework", "audit", "reject", "register", "batch"],
        },
        {
          id: "da-4",
          scenario:
            "A bounding-box task asks annotators to 'tightly box every person'. Masked faces and distant pedestrians cause inconsistent boxes.",
          prompt:
            "Describe the edge-case rules you would add and the QA metric you would track to verify consistency.",
          rubric: [
            "Define inclusion rules for occluded, masked, and distant people.",
            "Define box tightness with a measurable boundary convention.",
            "Name a concrete consistency metric such as IoU threshold or double-labelling sample.",
          ],
          keywords: ["occlud", "mask", "distant", "inclusion", "iou", "tight", "double", "consistency", "edge"],
        },
        {
          id: "da-5",
          scenario:
            "A team hits its throughput target by accepting the first label on every ambiguous item, and accuracy on the hidden gold set drops.",
          prompt:
            "Explain the bias introduced and the workflow change that fixes it without abandoning throughput goals.",
          rubric: [
            "Identify shortcut/throughput bias and silent error propagation.",
            "Route ambiguous items to adjudication or senior review instead of auto-accepting.",
            "Track gold accuracy alongside speed so incentives cannot trade off quality.",
          ],
          keywords: ["bias", "throughput", "gold", "ambig", "adjudicat", "escalat", "accuracy", "quality", "incentive"],
        },
      ],
    },
  },
  {
    slug: "python-data-science",
    type: "ROLE",
    title: "Python for Data Science",
    description:
      "Hands-on data cleaning, leakage prevention, and reproducible analysis scenarios for Python practitioners.",
    durationMinutes: 25,
    passingScore: 75,
    cooldownDays: 14,
    content: {
      rubric: [
        "Choose appropriate pandas/numpy operations and explain why they are correct.",
        "Identify data-quality and statistical pitfalls (leakage, nulls, skew, duplicate keys).",
        "Write or describe reproducible, vectorised code rather than fragile loops.",
        "Justify validation design (split strategy, metric choice) against the task.",
        "State assumptions and how to verify the result.",
      ],
      practiceExample: {
        title: "Non-graded practice example",
        scenario:
          "A DataFrame `df` has a `signup_date` column with mixed strings and nulls. You need datetime values and a count of missing dates.",
        prompt: "Which pandas call would you use and why?",
        sampleAnswer:
          "Use `dates = pd.to_datetime(df['signup_date'], errors='coerce')`, then `dates.isna().sum()`. `errors='coerce'` turns unparseable strings into NaT instead of crashing, so the missing count covers both original nulls and malformed values.",
      },
      sampleSize: 3,
      questions: [
        {
          id: "py-1",
          scenario:
            "You are predicting customer churn. A feature `days_since_last_ticket` is computed using the full dataset including future tickets relative to each training row's prediction date.",
          prompt:
            "Identify the problem, explain how it inflates validation scores, and describe the correct fix in Python/pandas.",
          rubric: [
            "Name target leakage from future information.",
            "Explain why random train/test splitting does not catch it.",
            "Compute features using an as-of cutoff or time-based split with past-only aggregates.",
          ],
          keywords: ["leakage", "future", "temporal", "time", "split", "cutoff", "past", "as-of", "validation"],
        },
        {
          id: "py-2",
          scenario:
            "Two DataFrames `orders` (one row per order) and `customers` (one row per customer) are merged on `customer_id`, and the row count unexpectedly triples.",
          prompt:
            "Diagnose the cause and give the pandas code to check uniqueness and prevent the blow-up.",
          rubric: [
            "Identify a many-to-many join due to duplicate keys in one or both frames.",
            "Use `duplicated` or `value_counts` on `customer_id` to locate duplicates.",
            "Aggregate or deduplicate before merging and use `validate='m:1'` or `validate='1:1'`.",
          ],
          keywords: ["duplicate", "many-to-many", "unique", "validate", "merge", "aggregat", "value_counts", "key", "cardinality"],
        },
        {
          id: "py-3",
          scenario:
            "A numerical column `income` has extreme outliers and missing values. A teammate fills nulls with the mean and scales with StandardScaler before fitting a linear model inside the full dataset.",
          prompt:
            "Explain two flaws in this pipeline and propose a robust, leak-free alternative with sklearn.",
          rubric: [
            "Flag preprocessing fitted before train/test split (data leakage).",
            "Flag sensitivity of mean and StandardScaler to outliers; prefer median and RobustScaler or log transform.",
            "Wrap imputation and scaling in a Pipeline fitted only on training folds.",
          ],
          keywords: ["pipeline", "leak", "fold", "median", "robustscaler", "outlier", "mean", "imput", "train", "fit"],
        },
        {
          id: "py-4",
          scenario:
            "You need the 95th percentile of latency per `endpoint` for 5 million log rows, grouped by hour, and a colleague writes an `iterrows()` loop.",
          prompt:
            "Explain why the loop is problematic and give the vectorised pandas approach.",
          rubric: [
            "Note that `iterrows` is slow and returns Series copies on large frames.",
            "Use `groupby` with time resampling or a truncated hour key plus `quantile(0.95)`.",
            "Mention memory/dtype optimisation such as categorical endpoints or chunking.",
          ],
          keywords: ["iterrows", "vector", "groupby", "quantile", "resample", "categorical", "performance", "hour", "fast"],
        },
        {
          id: "py-5",
          scenario:
            "A classifier gets 0.99 accuracy on a fraud dataset where only 1% of transactions are fraudulent.",
          prompt:
            "Explain why accuracy is misleading and which metric, split, and baseline you would use instead.",
          rubric: [
            "Show that predicting the majority class yields 99% accuracy with zero fraud detection.",
            "Recommend precision/recall, PR-AUC, or F1 with class weighting or resampling inside the training fold only.",
            "Use stratified splitting and compare against a majority-class baseline.",
          ],
          keywords: ["imbalanc", "precision", "recall", "pr-auc", "f1", "stratif", "majority", "baseline", "class"],
        },
      ],
    },
  },
  {
    slug: "language-dialect-check",
    type: "LANGUAGE",
    title: "Language & Dialect Verification",
    description:
      "Written scenario and rubric-justification assessment for Arabic (including regional dialects), French, and English, with an optional 60-second voice sample. Verification badges are currently available for Arabic, French, and English only.",
    durationMinutes: 20,
    passingScore: 75,
    cooldownDays: 14,
    content: {
      rubric: [
        "Use vocabulary, syntax, and register that genuinely match the declared language and dialect/variant.",
        "Justify each editorial or translation choice with a specific linguistic feature, not a vague 'sounds natural' claim.",
        "Preserve the original meaning, tone, and cultural context without literal calquing.",
        "Identify register shifts (formal standard vs colloquial regional variety) and explain when each is appropriate for AI training data.",
        "Flag ambiguity, code-switching, or contested variants explicitly instead of guessing.",
      ],
      practiceExample: {
        title: "Non-graded practice example",
        scenario:
          "A user prompt in a colloquial regional variety of Arabic, French, or English asks a service question in everyday phrasing. A candidate annotator rewrites it into the formal standard variety, replacing colloquial verb forms, negation, and address terms with formal equivalents, while keeping the meaning intact.",
        prompt:
          "Is the rewrite appropriate for a dialect-specific dataset? Justify with two specific linguistic features.",
        sampleAnswer:
          "No. It erases dialectal features: colloquial verb forms and negation patterns are replaced with standard-language equivalents, shifting both lexicon and register. For a dialect-specific dataset we should preserve the colloquial register and only normalise obvious spelling errors, not translate the prompt into the formal standard variety.",
      },
      sampleSize: 3,
      languageOptions: VERIFIABLE_LANGUAGE_OPTIONS,
      voicePrompt:
        "Optional 60-second sample: read or discuss the short prompt shown below in your declared language and dialect. Recording is only enabled when cloud audio storage is configured; written grading works without it.",
      questions: [
        {
          id: "lang-1",
          scenario:
            "An Arabic AI training item is labelled 'Maghrebi'. The text uses 'أريد أن أشاهد' and 'لا أعرف' with full MSA verbal inflection and no Maghrebi lexical items.",
          prompt:
            "Evaluate the dialect label and justify your decision with at least two linguistic features distinguishing MSA from Maghrebi Arabic.",
          rubric: [
            "State that the label is incorrect and the text is MSA, not Maghrebi.",
            "Cite MSA markers such as full inflection, 'أريد', and 'لا أعرف'.",
            "Cite expected Maghrebi markers (e.g. 'بغيت', 'ما عارفش', French loanwords) and explain register mismatch.",
          ],
          keywords: ["msa", "maghrebi", "inflection", "أريد", "بغيت", "lexicon", "register", "dialect", "formal", "colloquial"],
          language: "Arabic",
          dialect: "Maghrebi / Darija",
        },
        {
          id: "lang-2",
          scenario:
            "A Gulf-dialect prompt contains 'abi ashof' alongside the MSA negation 'لا أعرف'. A reviewer claims the whole sentence must be Gulf because of the opening phrase.",
          prompt:
            "Assess the reviewer's claim and explain how you would tag code-switching or mixed register in the dataset.",
          rubric: [
            "Recognise the Gulf lexical item 'abi' / 'abi ashof' but flag the MSA negation as a register mismatch.",
            "Reject an all-or-nothing dialect label for mixed-register text.",
            "Propose explicit tagging of code-switching or sending the item to dialect adjudication.",
          ],
          keywords: ["gulf", "code-switch", "mixed", "register", "negation", "tag", "adjudicat", "msa", "lexical"],
          language: "Arabic",
          dialect: "Gulf / Khaleeji",
        },
        {
          id: "lang-3",
          scenario:
            "An Egyptian-dialect translation task renders 'Could you lower the volume, please?' as 'ممكن تخفض الصوت، لو سمحت؟', while another candidate writes 'هل يمكنك خفض مستوى الصوت من فضلك؟'.",
          prompt:
            "Which translation fits an Egyptian colloquial dataset, and why? Reference specific morphological or lexical choices.",
          rubric: [
            "Choose the first version as Egyptian colloquial.",
            "Explain 'ممكن تخفض' vs MSA 'هل يمكنك خفض' in terms of verb form and register.",
            "Note that politeness and meaning are preserved in both, so the deciding factor is dialect fit.",
          ],
          keywords: ["egyptian", "msa", "ممكن", "تخفض", "هل يمكنك", "register", "verb", "politeness", "colloquial"],
          language: "Arabic",
          dialect: "Egyptian",
        },
        {
          id: "lang-4",
          scenario:
            "A French localisation item for a Quebec audience uses the formal pronoun 'vous' and metropolitan vocabulary ('voiture', 'samedi') in an informal context where Quebec French speakers would normally use 'tu' and 'char'.",
          prompt:
            "Identify the register and lexical issues and justify the localisation choice for Quebec French.",
          rubric: [
            "Flag the formal-versus-familiar pronoun mismatch ('vous' vs 'tu') against the intended informal context.",
            "Cite a Quebec French lexical alternative such as 'char' for 'voiture'.",
            "Explain why metropolitan defaults should not be applied blindly to the target locale.",
          ],
          keywords: ["quebec", "québec", "vous", "tu", "char", "voiture", "register", "lexical", "localisation", "metropolitan", "variety"],
          language: "French",
          dialect: "Canadian / Québec",
        },
        {
          id: "lang-5",
          scenario:
            "A French dataset item uses 'Je ne veux pas' in a casual spoken dialogue where speakers would normally say 'Je veux pas', while another item uses 'Je veux pas' in a formal administrative notice.",
          prompt:
            "Assess whether each negation fits its context and explain how to label colloquial negation in French variety data.",
          rubric: [
            "Recognise that standard 'ne ... pas' fits the formal notice while dropped 'ne' fits casual spoken French.",
            "Flag both context mismatches explicitly rather than treating dropped 'ne' as a grammar error.",
            "Recommend labelling by register and variety instead of forcing one norm across all French data.",
          ],
          keywords: ["ne", "pas", "negation", "colloquial", "formal", "register", "spoken", "label", "standard", "administrative"],
          language: "French",
        },
        {
          id: "lang-6",
          scenario:
            "A French evaluator rejects a Belgian French sentence because it uses 'septante' and 'nonante' instead of 'soixante-dix' and 'quatre-vingt-dix', calling it 'incorrect French'.",
          prompt:
            "Assess this decision and explain how regional numeral variants should be handled in French language data.",
          rubric: [
            "Reject the blanket 'incorrect French' verdict.",
            "State that 'septante' and 'nonante' are standard in Belgian and Swiss French.",
            "Recommend locale-aware labelling rather than forcing metropolitan French norms.",
          ],
          keywords: ["septante", "nonante", "soixante-dix", "quatre-vingt-dix", "belgian", "swiss", "regional", "variant", "standard", "locale"],
          language: "French",
          dialect: "Belgian",
        },
        {
          id: "lang-7",
          scenario:
            "An English training item labelled 'US Southern' uses 'y'all' and 'fixin' to' in a formal legal notice, while a colloquial dialogue uses standard 'you all are about to' with no regional markers.",
          prompt:
            "Evaluate the dialect labels and justify your decision with at least two linguistic features.",
          rubric: [
            "State that the labels are mismatched or swapped.",
            "Identify 'y'all' and 'fixin' to' as colloquial US Southern markers inappropriate for a formal legal register.",
            "Explain that 'you all are about to' is standard phrasing without dialect marking, so register and locale fit must be assessed separately.",
          ],
          keywords: ["y'all", "fixin", "southern", "register", "colloquial", "formal", "dialect", "label", "standard", "legal"],
          language: "English",
          dialect: "US",
        },
        {
          id: "lang-8",
          scenario:
            "A localisation brief targets UK English but the copy uses 'color', 'elevator', and 'apartment' throughout.",
          prompt:
            "Identify the variety mismatches and recommend concrete revisions for UK English.",
          rubric: [
            "Flag the US spellings and lexical choices ('color', 'elevator', 'apartment').",
            "Give UK equivalents ('colour', 'lift', 'flat') and explain they are variety norms rather than spelling errors in US English.",
            "Recommend locale-aware terminology review for the target variety.",
          ],
          keywords: ["colour", "color", "lift", "elevator", "flat", "apartment", "uk", "us", "variety", "localisation", "lexical"],
          language: "English",
          dialect: "UK",
        },
        {
          id: "lang-9",
          scenario:
            "An English evaluator rejects a sentence from an Indian English dataset solely because it uses 'prepone' and 'passed out' (meaning 'graduated'), calling it 'not standard English'.",
          prompt:
            "Assess this decision and explain how established Indian English features should be labelled in an English dataset.",
          rubric: [
            "Reject the blanket rejection: 'prepone' and 'passed out' are established Indian English lexical and semantic features.",
            "Distinguish Indian English from errors or full code-switching.",
            "Recommend variety-aware labelling and native-speaker review rather than false rejection.",
          ],
          keywords: ["indian", "prepone", "passed out", "variety", "standard", "lexical", "label", "code-switch", "review"],
          language: "English",
          dialect: "Indian",
        },
      ],
    },
  },
];

export async function seedAssessmentTracks() {
  for (const track of assessmentTrackSeeds) {
    const data: Prisma.AssessmentTrackUncheckedCreateInput = {
      slug: track.slug,
      type: track.type as AssessmentTrackType,
      title: track.title,
      description: track.description,
      durationMinutes: track.durationMinutes,
      passingScore: track.passingScore,
      cooldownDays: track.cooldownDays,
      questionsJson: track.content as unknown as Prisma.InputJsonValue,
      active: true,
    };

    await prisma.assessmentTrack.upsert({
      where: { slug: track.slug },
      update: {
        type: data.type,
        title: data.title,
        description: data.description,
        durationMinutes: data.durationMinutes,
        passingScore: data.passingScore,
        cooldownDays: data.cooldownDays,
        questionsJson: data.questionsJson,
        active: true,
      },
      create: data,
    });
  }
}

async function main() {
  for (const platform of platformData) {
    await prisma.aIPlatform.upsert({
      where: { slug: platform.slug },
      update: {
        name: platform.name,
        websiteUrl: platform.websiteUrl,
        description: platform.description,
      },
      create: platform,
    });
  }

  await seedJobOffers();
  await seedCourses();
  await seedAssessmentTracks();
}

if (process.env.SEED_SKIP_MAIN !== "1") {
  main()
    .then(async () => {
      await prisma.$disconnect();
    })
    .catch(async (e) => {
      console.error(e);
      await prisma.$disconnect();
      process.exit(1);
    });
}
