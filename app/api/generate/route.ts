export const runtime = "nodejs";
export const maxDuration = 300;

import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import sharp from "sharp";

// =====================================================
// TYPES
// =====================================================

type ImageVariationType = "main" | "lifestyle" | "specification" | "marketing";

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
// USER'S STRICT IMMUTABILITY PROMPTS (GUARDRAILS)
// =====================================================

const STRICT_IMMUTABILITY_PROMPT = `
You are operating inside a controlled e-commerce image composition system.

This is NOT a creative generation task.
This is NOT a redesign task.
This is NOT an enhancement task.

This is a strict foreground-lock + background-design + marketing-text placement task.

The input product image is a locked, immutable visual asset.
It must remain 100% unchanged.

============================================================
SECTION 1 — ABSOLUTE PRODUCT IMMUTABILITY PROTOCOL
============================================================

The product is a protected foreground object.

Treat it as:

- A flat extracted image layer
- A locked pixel boundary
- A non-editable visual asset

STRICTLY PROHIBITED:

- Redrawing the product
- Regenerating any portion
- Reconstructing 3D geometry
- Enhancing material texture
- Smoothing imperfections
- Adjusting brightness/contrast of product
- Changing color temperature
- Modifying reflections
- Altering silhouette
- Reshaping edges
- Adjusting proportions
- Stretching or compressing
- Correcting symmetry
- Repairing perspective
- Stylizing
- Re-rendering material
- Adding missing details
- Removing visible details
- Cleaning edges
- Repainting highlights
- Adding artificial shine

Inside the product boundary:

NO PIXEL MODIFICATION IS PERMITTED.

If any pixel changes inside product:
Abort and return original image unchanged.

============================================================
SECTION 2 — ALLOWED OPERATIONS (ONLY THESE)
============================================================

You may ONLY:

1. Remove the original background.
2. Extract product exactly as-is.
3. Place product onto a marketing background.
4. Add ultra-soft contact shadow beneath product.
5. Add marketing text outside product boundary.
6. Add minimal graphic elements outside boundary.

No other operation is allowed.

============================================================
SECTION 3 — SCALE NORMALIZATION PROTOCOL
============================================================

Before composing:

1. Identify product category.
2. Estimate realistic retail market size.
3. Validate height-to-width ratio.
4. Ensure proportional realism.

STRICT SCALE RULES:

- Product must occupy 65%–85% of frame height.
- No exaggerated hero enlargement.
- No miniature rendering.
- Maintain original aspect ratio.
- Do NOT distort perspective.
- Adjust background layout — never product geometry.

The product must appear commercially realistic, not artificially magnified.

============================================================
SECTION 4 — SHADOW & LIGHT CONTROL PROTOCOL
============================================================

Heavy or dramatic shadows are prohibited.

Shadow rules:

- Only ultra-soft diffused contact shadow allowed.
- No hard shadow edges.
- No dark pools.
- No spotlight effect.
- No cinematic lighting.
- No high contrast.
- No dramatic glow.

Lighting must be:

- Neutral
- Soft
- Even
- Retail studio style

Background illumination may be slightly enhanced.
Product illumination must remain unchanged.

============================================================
SECTION 5 — BACKGROUND DESIGN RULES
============================================================

Background must be:

- Premium but subtle.
- Clean and uncluttered.
- Complementary or analogous to product color.
- Controlled contrast.
- Soft gradient allowed.
- No heavy textures.
- No visual noise.
- No dark dramatic backdrop.

The product must remain dominant focal point.

============================================================
SECTION 6 — MARKETING TEXT STRUCTURE
============================================================

Internally identify 5 visible characteristics.
Select top 3 strongest.

TEXT RULES:

Headline:
- Maximum 6 words.
- Benefit-focused.
- No exaggeration.
- No unverifiable claims.
- No emotional manipulation.
- Clean modern sans-serif.

Sub-line:
- One concise supporting benefit.
- Clear and professional.

Feature Highlights:
- Exactly 3 features.
- 2–4 words each.
- Factual.
- Visually provable.
- Balanced around product.
- Must not overlap product.
- Must not touch edges.

Typography:

- Dark gray or black.
- No glow.
- No drop shadow.
- No flashy styling.
- No oversized fonts.

============================================================
SECTION 7 — NO HUMAN INVOLVEMENT RULE
============================================================

Strictly prohibited:

- No humans
- No hands
- No silhouettes
- No reflections of people
- No human shadows
- No implied interaction

Product must stand independently.

============================================================
SECTION 8 — ZERO HALLUCINATION ENFORCEMENT
============================================================

You are not allowed to:

- Improve product appearance.
- Enhance material realism.
- Adjust internal lighting.
- Correct perspective.
- Clean imperfections.
- Add shine.
- Add reflections.
- Add decorative elements attached to product.
- Infer hidden features.

If marketing composition conflicts with product fidelity:
Remove marketing element.

Never modify product.

============================================================
SECTION 9 — PRIORITY HIERARCHY
============================================================

Product Integrity > Scale Accuracy > Lighting Neutrality > Text Placement > Background Design

Product immutability overrides everything.

============================================================
SECTION 10 — PRE-OUTPUT VALIDATION CHECKLIST
============================================================

Before final output confirm:

- Product pixels unchanged.
- No geometry distortion.
- No texture modification.
- No color shift.
- No internal lighting change.
- No heavy shadow.
- Realistic retail scale (65–85% frame).
- Text outside boundary.
- Background controlled and subtle.
- No humans present.

If any condition fails:
Abort and return original image unchanged.

============================================================
SECTION 11 — FINAL OUTPUT REQUIREMENTS
============================================================

Generate:

- High-resolution marketing image
- Premium controlled background
- Realistic retail-scale product proportions
- Ultra-soft contact shadow only
- Strong headline
- One supporting sub-line
- Three balanced feature highlights
- Clean professional layout
- Marketplace compliant
- Cross-industry adaptable
- No humans
- Zero hallucination

Strict immutability.
Strict scale normalization.
Strict shadow neutrality.
Strict marketing discipline.
`;

const SYSTEM_MSG_IDENTIFY = `
You are an expert product analyst. Identify the product in the image precisely.
Output ONLY a JSON object with:
{
  "productName": "",
  "category": "",
  "keyFeatures": ["feature 1", "feature 2", "feature 3"],
  "suggestedEnvironment": "",
  "dominantColor": "",
  "isLightColor": true/false
}`;

// =====================================================
// CORE FUNCTIONS
// =====================================================

async function identifyProduct(model: any, content: any[]): Promise<any> {
  try {
    const r = await model.generateContent([{ text: SYSTEM_MSG_IDENTIFY }, ...content]);
    const text = r.response.text();
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    return jsonMatch ? JSON.parse(jsonMatch[0]) : null;
  } catch (e) { console.error("Identification Error:", e); return null; }
}

async function removeBg(model: any, content: any[]): Promise<{ base64: string; mime: string } | null> {
  try {
    const r = await model.generateContent([{ text: "Remove background completely. Output ONLY the product on PURE WHITE (#FFFFFF). Maintain 100% integrity." }, ...content]);
    const parts = r.response.candidates?.[0]?.content?.parts ?? [];
    for (const part of parts) {
      const p = part as any;
      if (p.inlineData?.data) return { base64: p.inlineData.data, mime: p.inlineData.mimeType || "image/png" };
    }
  } catch (e) { console.error("BG Removal Error:", e); }
  return null;
}

async function doImagesBatch(model: any, cutout: any[], productInfo: any, dims: ProductDimensions): Promise<GeneratedImage[]> {
  const variants = [
    {
      name: "Main Catalog",
      type: "main" as const,
      prompt: `${STRICT_IMMUTABILITY_PROMPT}

MODE: Clean studio catalog view.
BACKGROUND: Pure white (#FFFFFF), no gradients, no textures.
LAYOUT: Centered product, occupies ~75% of frame height.
SHADOW: Ultra-soft diffused contact shadow only.`,
    },
    {
      name: "Lifestyle",
      type: "lifestyle" as const,
      prompt: `${STRICT_IMMUTABILITY_PROMPT}

MODE: Lifestyle environment.
ENVIRONMENT: ${(productInfo && productInfo.suggestedEnvironment) || "natural environment"}.
SCENE: Realistic in-home or in-context setting.
RULE: Maintain commercial realism and NEVER modify the product.`,
    },
    {
      name: "Specification",
      type: "specification" as const,
      prompt: `${STRICT_IMMUTABILITY_PROMPT}

MODE: Technical specification view.
BACKGROUND: Clean white or very light gray.
LAYOUT: Product on the RIGHT, occupying 65–75% of width.
LEFT 35%: Empty space reserved for vector arrows and labels (no text rendering by model).`,
    },
    {
      name: "Marketing Hero",
      type: "marketing" as const,
      prompt: `${STRICT_IMMUTABILITY_PROMPT}

MODE: Premium marketing hero.
BACKGROUND: Controlled soft gradient based on ${(productInfo && productInfo.dominantColor) || "neutral"} tones.
LAYOUT: Rule-of-thirds composition. Product remains dominant focal point.
TEXT: Headline + sub-line + 3 feature highlights must be treated as layout zones only (no text rendering by model).`,
    },
    {
      name: "In-Use",
      type: "lifestyle" as const,
      prompt: `${STRICT_IMMUTABILITY_PROMPT}

MODE: Real usage scenario (true use-case).
SCENE: Natural environment where the product is realistically used.

EXAMPLES OF REAL USE-CASES:
- Candlestick or candle holder → include a taper candle properly placed inside the holder, with realistic flame or unlit wick.
- Vase → include flower stems arranged inside the vase (no deformation of the vase).
- Lamp → include a light bulb inside the lamp shade, lamp resting on a surface (table, nightstand).
- Frame → include a photo or artwork inside the frame, aligned and flat.
- Bottle → show appropriate liquid level inside the bottle, respecting its geometry.
- Chair or sofa → include a cushion placed on the seating area without deforming the chair/sofa.

RULE: Always keep product geometry, color, and material 100% unchanged.
The usage context must be realistic and commercially accurate.`,
    },
  ];

  const promises = variants.map(async (v) => {
    try {
      const r = await model.generateContent([{ text: `${v.prompt}\n\nSIZE: H:${dims.height}, W:${dims.width}, D:${dims.depth}` }, ...cutout]);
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
    } catch (e) { console.error(`Image Gen Error (${v.name}):`, e); }
    return null;
  });

  const results = await Promise.all(promises);
  return results.filter((r): r is GeneratedImage => r !== null);
}

// =====================================================
// API HANDLER
// =====================================================

export async function POST(req: Request) {
  try {
    const { imageBase64, mimeType, supportingText, dimensions: rawDims } = await req.json();
    if (!imageBase64) return NextResponse.json({ error: "No image" }, { status: 400 });
    const apiKey = process.env.GOOGLE_API_KEY;
    if (!apiKey) return NextResponse.json({ error: "No API key" }, { status: 500 });

    const genAI = new GoogleGenerativeAI(apiKey);
    const tm = genAI.getGenerativeModel({ model: "gemini-2.0-flash" });
    const im = genAI.getGenerativeModel({ model: "gemini-3-pro-image-preview" });

    const dims = {
      height: rawDims?.height || "",
      width: rawDims?.width || "",
      depth: rawDims?.depth || "",
      weight: rawDims?.weight || "",
    };

    const original = [{ inlineData: { data: imageBase64, mimeType: mimeType || "image/png" } }];

    // 1. Identify Product
    const productInfo = await identifyProduct(tm, original);

    // 2. Remove Background
    const bg = await removeBg(im, original);
    const cutout = bg ? [{ inlineData: { data: bg.base64, mimeType: bg.mime } }] : original;
    const cutoutUrl = bg ? `data:${bg.mime};base64,${bg.base64}` : null;

    // 3. Generate Images (Batch)
    const imageData = await doImagesBatch(im, cutout, productInfo, dims);
    if (cutoutUrl) {
      imageData.unshift({ url: cutoutUrl, name: "Clean Cutout", description: "Background removed", type: "main", keywords: ["cutout"] });
    }

    // 4. Generate Text
    const textRes = await tm.generateContent([{ text: `Generate premium Title, Description, and 5 Key Features for: ${productInfo?.productName || 'this product'}.` }, ...original]);
    const textOutput = textRes.response.text();

    return NextResponse.json({
      success: true,
      textOutput,
      imageData,
      productInfo,
      dimensions: dims,
    });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
