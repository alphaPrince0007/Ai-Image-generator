export const runtime = "nodejs";
export const maxDuration = 300;

import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";

// =====================================================
// TYPES
// =====================================================

type ImageVariationType =
  | "main"
  | "lifestyle"
  | "specification"
  | "marketing"
  | "detail";

interface GeneratedImage {
  url: string;
  name: string;
  description: string;
  type: ImageVariationType;
  keywords: string[];
}

interface ProductDimensions {
  height?: string;
  width?: string;
  depth?: string;
  weight?: string;
}

// =====================================================
// STRICT IMMUTABILITY & COMPOSITION PROMPTS
// =====================================================

const SYSTEM_MSG_IDENTIFY = `
PRODUCT IDENTIFICATION PROTOCOL:
You are an expert e-commerce product analyst. Analyze the uploaded image and:

1. Identify product category for SCALE VALIDATION:
   - Retail market dimensions (typical height/width ratios)
   - Expected frame occupancy (65-85% of frame)
   - Aspect ratio validation

2. Extract ONLY these 5 visible characteristics (NO ASSUMPTIONS):
   - Material/texture evidence (visually present)
   - Color/finish (observable)
   - Shape/form (apparent from image)
   - Scale indicators if visible
   - Primary use case

3. Output ONLY a JSON object (no additional text):
{
  "productName": "",
  "category": "",
  "keyFeatures": ["feature 1 - visually evident only", "feature 2", "feature 3"],
  "suggestedEnvironment": "",
  "dominantColor": "",
  "isLightColor": true/false
}

Do NOT infer hidden features. Do NOT assume premium qualities. Report ONLY visible evidence.
`;

const SYSTEM_MSG_CLEANING = `
ABSOLUTE PRODUCT IMMUTABILITY PROTOCOL - BACKGROUND & TAG REMOVAL:

PROTECTED ASSET RULES:
- Product is a LOCKED, IMMUTABLE visual asset
- Zero tolerance for pixel modification inside product boundary
- Treat as flat extracted image layer with locked pixel boundary

ALLOWED OPERATIONS ONLY:
1. Remove original background (outside product boundary)
2. Extract product exactly as-is
3. Output on PURE WHITE (#FFFFFF)
4. Remove attached elements ONLY: price tags, barcodes, barcode strings, neck tags, stickers
5. Fill removed areas with natural product texture/color (non-intrusive)

STRICTLY PROHIBITED:
- Redrawing product
- Regenerating any portion
- Reconstructing 3D geometry
- Enhancing material texture
- Smoothing imperfections
- Adjusting product brightness/contrast
- Changing product color temperature
- Modifying reflections
- Altering silhouette
- Reshaping edges
- Adjusting proportions
- Stretching or compressing
- Cleaning edge pixels
- Adding artificial shine

VALIDATION:
If any pixel changes inside product boundary (other than tag removal):
ABORT and return original image unchanged.

If tag removal requires extensive repainting:
PRESERVE product integrity over tag removal.
`;

const SYSTEM_MSG_COMPOSITION = `
STRICT COMPOSITION & PRODUCT IMMUTABILITY PROTOCOL:

ASSET PROTECTION (HIGHEST PRIORITY):
1. Product is 100% LOCKED, IMMUTABLE visual asset
2. DO NOT redraw, regenerate, re-render, or modify any product pixel
3. DO NOT correct perspective, adjust lighting, or enhance textures
4. Product must emerge unchanged from compositional process

SCALE NORMALIZATION (CRITICAL):
- Identify product category
- Estimate realistic retail market dimensions
- Validate height-to-width ratio
- Ensure proportional realism
- Product must occupy 65-85% of frame height
- No exaggerated hero enlargement
- No miniature rendering
- Maintain original aspect ratio
- Adjust background layout, NEVER product geometry
- Commercial realism > artistic interpretation

SHADOW & LIGHT RULES (STRICT):
- ONLY ultra-soft diffused contact shadow allowed
- No hard shadow edges, dark pools, spotlight effects
- No cinematic lighting
- Shadow must appear to ground product naturally
- Neutral, soft, even retail studio style lighting
- DO NOT modify product's internal lighting
- Background illumination may be enhanced
- Product illumination must remain unchanged

BACKGROUND DESIGN:
- Premium but subtle (never dominant)
- Clean and uncluttered
- Complementary or analogous to product color
- Controlled contrast
- Soft gradient allowed
- No heavy textures, visual noise, or dark dramatic backdrops
- Product must remain dominant focal point

PLACEMENT & COMPOSITION:
- Centered or balanced professional arrangement
- Environment logically matches realistic product usage
- Realistic, grounded, proper scale

PROHIBITED ELEMENTS:
- NO humans, hands, silhouettes
- NO human reflections or shadows
- NO implied interaction
- Product must stand independently
- NO decorative elements attached to product

VALIDATION:
If composition conflicts with product fidelity: Remove composition element, preserve product.
`;

const STRICT_MARKETING_PROMPT = `
FINAL MARKETING COMPOSITION & TEXT PROTOCOL:

IMMUTABILITY ENFORCEMENT (ABSOLUTE):
- Product remains 100% unchanged - no pixel modification
- No geometry distortion, texture modification, color shift, internal lighting change
- If output cannot preserve product fidelity: abort, return original

SCALE ACCURACY (STRICT):
- Product occupies 65-85% of frame height
- Proportional realism maintained
- No artifical magnification or miniaturization
- Commercial retail appearance

SHADOW CONTROL (NEUTRAL ONLY):
- Ultra-soft diffused contact shadow beneath product only
- No hard edges, dramatic glow, or cinematic effects
- Lighting style: neutral, soft, even retail studio
- Heavy shadows prohibited

BACKGROUND DESIGN (PREMIUM, SUBTLE):
- Clean, uncluttered, professional
- Complementary or analogous color palette to product
- Controlled contrast
- Soft gradient allowed
- NO heavy textures, visual noise, dark backdrops
- Product remains dominant focal point

MARKETING TEXT STRUCTURE (DISCIPLINED):
1. HEADLINE:
   - Maximum 6 words
   - Benefit-focused (not feature-focused)
   - No exaggeration or unverifiable claims
   - No emotional manipulation
   - Clean modern sans-serif, dark gray/black
   - No glow, drop shadow, or flashy styling

2. SUB-LINE:
   - One concise supporting benefit
   - Clear, professional, factual
   - Complements headline without repetition

3. FEATURE HIGHLIGHTS:
   - Exactly 3 features (no more, no less)
   - 2-4 words each
   - Factual and visually provable from product
   - Balanced placement around product
   - Must NOT overlap product boundary
   - Must NOT touch frame edges
   - Small, clean typography

TEXT PLACEMENT RULES:
- All text outside product boundary
- No text overlap with product
- No text touches frame edges
- Balanced, professional layout
- Ensure readability and visual hierarchy

ZERO HALLUCINATION ENFORCEMENT:
- Do NOT improve product appearance
- Do NOT enhance material realism
- Do NOT adjust product lighting
- Do NOT correct perspective or proportions
- Do NOT clean imperfections or add shine
- Do NOT add reflections or decorative elements to product
- Do NOT infer hidden features

CONTENT DISCIPLINE:
- Avoid unverifiable marketing claims
- Avoid emotional manipulation
- Keep language professional and factual
- Verify all claims are visually evident from product
- Maintain marketplace compliance

HUMAN PROHIBITION (ABSOLUTE):
- No humans, hands, silhouettes
- No human reflections or shadows
- To humans in lifestyle or usage scenes
- Product must stand independently

PRE-OUTPUT VALIDATION CHECKLIST:
✓ Product pixels unchanged
✓ No geometry distortion
✓ No texture modification
✓ No color shift
✓ No internal lighting change
✓ No heavy shadow
✓ Realistic retail scale (65-85% frame)
✓ Text outside boundary
✓ Background controlled and subtle
✓ No humans present
✓ Marketplace compliant
✓ Cross-industry adaptable

Result must resemble professionally designed retail marketing visual:
- Scale-accurate
- Shadow-neutral
- Product-faithful
- Strict immutability
`;

// =====================================================
// CORE FUNCTIONS
// =====================================================

async function identifyProduct(model: any, content: any[]): Promise<any> {
  try {
    const r = await model.generateContent([
      { text: SYSTEM_MSG_IDENTIFY },
      ...content,
    ]);
    const text = r.response.text();
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    return jsonMatch ? JSON.parse(jsonMatch[0]) : null;
  } catch (e) {
    console.error("Identification Error:", e);
    return null;
  }
}

async function removeBg(
  model: any,
  content: any[],
): Promise<{ base64: string; mime: string } | null> {
  try {
    const r = await model.generateContent([
      { text: SYSTEM_MSG_CLEANING },
      ...content,
    ]);
    const parts = r.response.candidates?.[0]?.content?.parts ?? [];
    for (const part of parts) {
      const p = part as any;
      if (p.inlineData?.data)
        return {
          base64: p.inlineData.data,
          mime: p.inlineData.mimeType || "image/png",
        };
    }
  } catch (e) {
    console.error("BG Removal Error:", e);
  }
  return null;
}

async function doImagesBatch(
  model: any,
  cutout: any[],
  productInfo: any,
  dims: ProductDimensions,
): Promise<GeneratedImage[]> {
  const variants = [
    {
      name: "Main Catalog",
      type: "main" as const,
      prompt: `
CATALOG IMAGE - IMMUTABILITY LOCKED:
- Product unchanged, positioned on pure white (#FFFFFF)
- Product occupies 75% frame height (exact center)
- Maintain 100% original product integrity
- Ultra-soft contact shadow only (beneath product)
- Professional retail studio lighting (no modification to product illumination)
- Clean, minimal, professional appearance
- Product: ${productInfo.productName}
- Size: H:${dims.height}, W:${dims.width}, D:${dims.depth}
`,
    },
    {
      name: "Lifestyle",
      type: "lifestyle" as const,
      prompt: `
LIFESTYLE IMAGE - IMMUTABILITY LOCKED:
${SYSTEM_MSG_COMPOSITION}

ENVIRONMENT CONTEXT:
- Realistic usage scenario: ${productInfo.suggestedEnvironment || "natural environment"}
- Product must appear naturally grounded
- Scale: 65-85% frame height
- No humans, hands, or people present
- Complementary background (avoid competing colors)
- Premium but subtle environmental elements

Product Safety Check: No product pixel modification allowed. If change detected: abort.
`,
    },
    {
      name: "Specification",
      type: "specification" as const,
      prompt: `
SPECIFICATION SHEET IMAGE - IMMUTABILITY LOCKED:
- White background (#FFFFFF)
- Product positioned on RIGHT side of frame (occupies 65-75% width)
- LEFT 35% empty space reserved for technical annotations/arrows
- Product immutable - no modification
- Ultra-soft contact shadow beneath product
- Professional, clean, technical presentation
- Clear visual hierarchy for specification reference
- Product: ${productInfo.productName}
`,
    },
    {
      name: "Marketing Banner",
      type: "marketing" as const,
      prompt: `
${STRICT_MARKETING_PROMPT}

PRODUCT DETAILS:
- Product Name: ${productInfo.productName}
- Key Features: ${productInfo.keyFeatures.join(", ")}
- Dominant Color: ${productInfo.dominantColor}
- Dimensions: H:${dims.height}, W:${dims.width}, D:${dims.depth}

TEXT COMPOSITION:
- Generate compelling headline (max 6 words, benefit-focused)
- One supporting sub-line (concise benefit statement)
- Three feature highlights (2-4 words each, visually provable)
- Balanced placement around product
- No text overlap with product boundary
`,
    },
    {
      name: "In-Use",
      type: "lifestyle" as const,
      prompt: `
IN-USE SCENARIO IMAGE - IMMUTABILITY LOCKED:
${SYSTEM_MSG_COMPOSITION}

SCENE REQUIREMENTS:
- Natural product usage environment
- Realistic scale (65-85% frame height)
- Professional quality, premium appearance
- Product grounded naturally in environment
- NO humans, hands, or people interaction
- Product demonstrates authentic use case
- Complementary, professional visual styling

Product immutability verified: Zero modification allowed.
`,
    },
  ];

  const promises = variants.map(async (v) => {
    try {
      const r = await model.generateContent([
        {
          text: v.prompt,
        },
        ...cutout,
      ]);
      const parts = r.response.candidates?.[0]?.content?.parts ?? [];
      for (const part of parts) {
        const p = part as any;
        if (p.inlineData?.data) {
          return {
            url: `data:${p.inlineData.mimeType || "image/png"};base64,${p.inlineData.data}`,
            name: v.name,
            description: `Generated ${v.name} image`,
            type: v.type,
            keywords: [v.name.toLowerCase()],
          };
        }
      }
    } catch (e) {
      console.error(`Image Gen Error (${v.name}):`, e);
    }
    return null;
  });

  const results = await Promise.all(promises);
  return results.filter((r) => r !== null) as GeneratedImage[];
}

// =====================================================
// API HANDLER
// =====================================================

export async function POST(req: Request) {
  try {
    const {
      imageBase64,
      mimeType,
      supportingText,
      dimensions: rawDims,
    } = await req.json();
    if (!imageBase64)
      return NextResponse.json({ error: "No image" }, { status: 400 });
    const apiKey = process.env.GOOGLE_API_KEY;
    if (!apiKey)
      return NextResponse.json({ error: "No API key" }, { status: 500 });

    const genAI = new GoogleGenerativeAI(apiKey);
    const tm = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });
    const im = genAI.getGenerativeModel({
      model: "gemini-3-pro-image-preview",
    });

    const dims = {
      height: rawDims?.height || "",
      width: rawDims?.width || "",
      depth: rawDims?.depth || "",
      weight: rawDims?.weight || "",
    };

    const original = [
      { inlineData: { data: imageBase64, mimeType: mimeType || "image/png" } },
    ];

    // 1. Identify Product
    const productInfo = await identifyProduct(tm, original);

    // 2. Remove Background & Tags (CLEANING STEP)
    const bg = await removeBg(im, original);
    const cutout = bg
      ? [{ inlineData: { data: bg.base64, mimeType: bg.mime } }]
      : original;
    const cutoutUrl = bg ? `data:${bg.mime};base64,${bg.base64}` : null;

    // 3. Generate Images (COMPOSITION STEP)
    const imageData = await doImagesBatch(im, cutout, productInfo, dims);
    if (cutoutUrl) {
      imageData.unshift({
        url: cutoutUrl,
        name: "Clean Cutout",
        description: "Background removed and tags cleaned",
        type: "main",
        keywords: ["cutout"],
      });
    }

    // 4. Generate Text
    const textRes = await tm.generateContent([
      {
        text: `Generate premium Title, Description, and 5 Key Features for: ${productInfo?.productName || "this product"}.`,
      },
      ...original,
    ]);
    const textOutput = textRes.response.text();

    return NextResponse.json({
      success: true,
      textOutput,
      imageData,
      productInfo,
      dimensions: dims,
    });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err.message },
      { status: 500 },
    );
  }
}
