export const runtime = "nodejs";
export const maxDuration = 300; 

import { NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";


interface ImagePrompt {
  prompt: string;
  name: string;
  description: string;
  type: "variation" | "redesign" | "futuristic";
  keyChanges: string;
  targetAudience: string;
}

interface GeneratedImage {
  url: string;
  name: string;
  description: string;
  type: string;
  keyChanges: string;
  targetAudience: string;
  success: boolean;
  error?: string;
}

interface AnalysisResult {
  analysis: string;
  variations: Array<{
    name: string;
    description: string;
    prompt: string;
    keyChanges: string;
    targetAudience: string;
  }>;
  redesigns: Array<{
    name: string;
    description: string;
    prompt: string;
    keyChanges: string;
    targetAudience: string;
  }>;
  futuristic: {
    name: string;
    description: string;
    prompt: string;
    keyChanges: string;
    targetAudience: string;
  };
}

// ============================================
// STEP 1: ANALYZE PRODUCT WITH GEMINI
// ============================================
async function analyzeProduct(
  apiKey: string,
  imageBase64: string,
  mimeType: string
): Promise<AnalysisResult> {
  const genAI = new GoogleGenerativeAI(apiKey);

  const analysisPrompt = `
You are a professional product designer and photographer. 
Analyze the uploaded product image carefully — note its shape, color, 
material, branding, category, and style.

Generate redesign prompts in JSON format. Each prompt MUST:
- Reference the original product type explicitly
- Describe the EXACT visual appearance (shape, proportions, angles)
- Specify materials, textures, colors, and finishes
- Include lighting setup and background details
- Be self-contained (someone with NO context should understand what to generate)

{b
  "analysis": "Detailed analysis of the product (type, brand, colors, materials, shape, current design language)",
  "variations": [
    {
      "name": "Variation name",
      "description": "What makes this variation different",
      "prompt": "A professional product photo of a [PRODUCT TYPE] with [SPECIFIC CHANGES]. The product has [SHAPE/PROPORTIONS]. Material: [MATERIAL]. Color: [COLOR]. Style: [STYLE]. Shot on white seamless background with soft studio lighting, 85mm lens, shallow depth of field, commercial product photography, 8k resolution",
      "keyChanges": "Bullet points of changes",
      "targetAudience": "Who this appeals to"
    }
  ],
  "redesigns": [
    {
      "name": "Redesign concept name",
      "description": "Creative concept explanation",
      "prompt": "A professional product photo of a completely redesigned [PRODUCT TYPE]. [DETAILED DESIGN DESCRIPTION]. Material: [MATERIAL]. Color palette: [COLORS]. Design language: [STYLE]. Shot on [BACKGROUND] with [LIGHTING], commercial product photography, 8k resolution",
      "keyChanges": "Major design changes",
      "targetAudience": "Target market"
    }
  ],
  "futuristic": {
    "name": "Futuristic concept name",
    "description": "Vision for the future",
    "prompt": "A futuristic reimagining of a [PRODUCT TYPE] set in 2040. [DETAILED FUTURISTIC DESIGN]. Features: [TECH FEATURES]. Materials: [ADVANCED MATERIALS]. Holographic/LED/smart elements. Shot in a minimalist futuristic studio with dramatic rim lighting, octane render quality, 8k resolution",
    "keyChanges": "Futuristic innovations",
    "targetAudience": "Future consumers"
  }
}

Generate exactly:
- 5 variations (color/material/style changes, keep same product form)
- 3 redesigns (bold creative reimaginations)  
- 1 futuristic version (2040+ vision)

CRITICAL: Make prompts extremely detailed and visual. 
Each prompt should be 2-3 sentences minimum.
`;

  const modelsToTry = [
    "gemini-2.5-flash-preview-05-20",
    "gemini-2.0-flash",
    "gemini-1.5-flash",
    "gemini-1.5-pro",
  ];

  for (const modelName of modelsToTry) {
    try {
      console.log(`Trying analysis model: ${modelName}`);

      const model = genAI.getGenerativeModel({
        model: modelName,
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.8,
        },
      });

      const result = await model.generateContent([
        {
          inlineData: {
            data: imageBase64,
            mimeType: mimeType || "image/png",
          },
        },
        analysisPrompt,
      ]);

      const responseText = result.response.text();
      const parsed = JSON.parse(responseText);

      console.log(`✓ Analysis completed with ${modelName}`);
      return parsed as AnalysisResult;
    } catch (err) {
      console.warn(`✗ ${modelName} failed:`, (err as Error).message);
      continue;
    }
  }

  throw new Error("All analysis models failed. Check your GOOGLE_API_KEY.");
}

// ============================================
// STEP 2: IMAGE GENERATION STRATEGIES
// ============================================

/**
 * Strategy A: Gemini's native image generation (Imagen 3 via Gemini)
 * Best quality, uses the original image as reference
 */
async function generateWithGeminiImagen(
  apiKey: string,
  originalImageBase64: string,
  originalMimeType: string,
  prompt: string
): Promise<string | null> {
  try {
    const genAI = new GoogleGenerativeAI(apiKey);

    // Gemini 2.0 Flash with image generation capability
    const model = genAI.getGenerativeModel({
      model: "gemini-2.0-flash-exp-image-generation",
      generationConfig: {
        // @ts-ignore - responseModalities is valid for image generation
        responseModalities: ["TEXT", "IMAGE"],
      },
    });

    const result = await model.generateContent([
      {
        inlineData: {
          data: originalImageBase64,
          mimeType: originalMimeType || "image/png",
        },
      },
      `Based on this product image, generate a new product image: ${prompt}. 
       Keep the same product category and proportions but apply the described changes. 
       Professional product photography style.`,
    ]);

    const response = result.response;
    const candidates = response.candidates;

    if (candidates && candidates[0]?.content?.parts) {
      for (const part of candidates[0].content.parts) {
        // @ts-ignore - inlineData exists on image parts
        if (part.inlineData) {
          // @ts-ignore
          const imgData = part.inlineData.data;
          // @ts-ignore
          const imgMime = part.inlineData.mimeType || "image/png";
          return `data:${imgMime};base64,${imgData}`;
        }
      }
    }

    return null;
  } catch (err) {
    console.warn("Gemini Imagen failed:", (err as Error).message);
    return null;
  }
}

/**
 * Strategy B: Hugging Face Image-to-Image API
 * Uses the original image as init_image for img2img
 */
async function generateWithHuggingFaceImg2Img(
  originalImageBase64: string,
  prompt: string,
  hfApiKey?: string
): Promise<string | null> {
  try {
    const headers: Record<string, string> = {};
    if (hfApiKey) {
      headers["Authorization"] = `Bearer ${hfApiKey}`;
    }

    // Convert base64 to blob for multipart upload
    const imageBuffer = Buffer.from(originalImageBase64, "base64");
    const blob = new Blob([imageBuffer], { type: "image/png" });

    const formData = new FormData();
    formData.append("inputs", blob);

    // img2img endpoint
    const apiUrl =
      "https://api-inference.huggingface.co/models/timbrooks/instruct-pix2pix";

    const response = await fetch(apiUrl, {
      method: "POST",
      headers: {
        ...headers,
      },
      body: JSON.stringify({
        inputs: {
          image: `data:image/png;base64,${originalImageBase64}`,
          prompt: prompt,
        },
        parameters: {
          image_guidance_scale: 1.5,
          guidance_scale: 7.5,
          num_inference_steps: 25,
        },
      }),
    });

    if (response.ok) {
      const imageBlob = await response.blob();
      const arrayBuffer = await imageBlob.arrayBuffer();
      const base64 = Buffer.from(arrayBuffer).toString("base64");
      return `data:image/png;base64,${base64}`;
    }

    console.warn(`HF img2img failed: ${response.status}`);
    return null;
  } catch (err) {
    console.warn("HF img2img error:", (err as Error).message);
    return null;
  }
}

/**
 * Strategy C: Hugging Face text-to-image (fallback)
 */
async function generateWithHuggingFaceText2Img(
  prompt: string,
  hfApiKey?: string
): Promise<string | null> {
  const models = [
    "stabilityai/stable-diffusion-xl-base-1.0",
    "runwayml/stable-diffusion-v1-5",
    "CompVis/stable-diffusion-v1-4",
  ];

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (hfApiKey) {
    headers["Authorization"] = `Bearer ${hfApiKey}`;
  }

  for (const model of models) {
    try {
      const response = await fetch(
        `https://api-inference.huggingface.co/models/${model}`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({
            inputs: prompt,
            parameters: {
              num_inference_steps: 30,
              guidance_scale: 7.5,
              width: 768,
              height: 768,
            },
          }),
        }
      );

      if (response.ok) {
        const imageBlob = await response.blob();
        const arrayBuffer = await imageBlob.arrayBuffer();
        const base64 = Buffer.from(arrayBuffer).toString("base64");
        return `data:image/png;base64,${base64}`;
      }

      // If model is still loading, skip to next
      if (response.status === 503) {
        console.log(`${model} is loading, trying next...`);
        continue;
      }
    } catch (err) {
      console.warn(`HF text2img ${model} failed:`, (err as Error).message);
      continue;
    }
  }

  return null;
}

/**
 * Strategy D: Replicate API (if API key provided)
 * High quality SDXL or Flux
 */
async function generateWithReplicate(
  originalImageBase64: string,
  prompt: string,
  replicateApiKey: string
): Promise<string | null> {
  try {
    // Use SDXL img2img on Replicate
    const response = await fetch("https://api.replicate.com/v1/predictions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${replicateApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        // SDXL img2img model
        version:
          "39ed52f2a78e934b3ba6e2a89f5b1c712de7dfea535525255b1aa35c5565e08b",
        input: {
          image: `data:image/png;base64,${originalImageBase64}`,
          prompt: prompt,
          prompt_strength: 0.65,
          num_inference_steps: 30,
          guidance_scale: 7.5,
        },
      }),
    });

    if (!response.ok) return null;

    const prediction = await response.json();

    // Poll for result
    let result = prediction;
    while (
      result.status !== "succeeded" &&
      result.status !== "failed"
    ) {
      await new Promise((r) => setTimeout(r, 2000));
      const pollResponse = await fetch(
        `https://api.replicate.com/v1/predictions/${result.id}`,
        {
          headers: {
            Authorization: `Bearer ${replicateApiKey}`,
          },
        }
      );
      result = await pollResponse.json();
    }

    if (result.status === "succeeded" && result.output?.[0]) {
      // Download the image and convert to base64
      const imgResponse = await fetch(result.output[0]);
      const imgBlob = await imgResponse.blob();
      const arrayBuffer = await imgBlob.arrayBuffer();
      const base64 = Buffer.from(arrayBuffer).toString("base64");
      return `data:image/png;base64,${base64}`;
    }

    return null;
  } catch (err) {
    console.warn("Replicate failed:", (err as Error).message);
    return null;
  }
}

/**
 * Master image generation function — tries strategies in order
 */
async function generateImage(
  originalImageBase64: string,
  originalMimeType: string,
  prompt: string,
  config: {
    googleApiKey: string;
    hfApiKey?: string;
    replicateApiKey?: string;
  }
): Promise<string | null> {
  console.log("  → Trying Gemini Imagen (image-to-image)...");
  const geminiResult = await generateWithGeminiImagen(
    config.googleApiKey,
    originalImageBase64,
    originalMimeType,
    prompt
  );
  if (geminiResult) return geminiResult;

  if (config.replicateApiKey) {
    console.log("  → Trying Replicate SDXL (image-to-image)...");
    const replicateResult = await generateWithReplicate(
      originalImageBase64,
      prompt,
      config.replicateApiKey
    );
    if (replicateResult) return replicateResult;
  }

  console.log("  → Trying Hugging Face img2img...");
  const hfImg2ImgResult = await generateWithHuggingFaceImg2Img(
    originalImageBase64,
    prompt,
    config.hfApiKey
  );
  if (hfImg2ImgResult) return hfImg2ImgResult;

  console.log("  → Trying Hugging Face text2img (fallback)...");
  const hfText2ImgResult = await generateWithHuggingFaceText2Img(
    prompt,
    config.hfApiKey
  );
  if (hfText2ImgResult) return hfText2ImgResult;

  return null;
}

// ============================================
// MAIN API HANDLER
// ============================================
export async function POST(req: Request) {
  try {
    const { imageBase64, mimeType } = await req.json();

    // --- Validation ---
    if (!imageBase64) {
      return NextResponse.json(
        { error: "Image not provided" },
        { status: 400 }
      );
    }

    const googleApiKey = process.env.GOOGLE_API_KEY;
    if (!googleApiKey) {
      return NextResponse.json(
        {
          error: "GOOGLE_API_KEY is not configured",
          hint: "Add GOOGLE_API_KEY=your_key to .env.local",
        },
        { status: 500 }
      );
    }

    const config = {
      googleApiKey,
      hfApiKey: process.env.HUGGING_FACE_API_KEY,
      replicateApiKey: process.env.REPLICATE_API_TOKEN,
    };

    // --- STEP 1: Analyze product ---
    console.log("\n========== STEP 1: ANALYZING PRODUCT ==========");
    const analysis = await analyzeProduct(
      googleApiKey,
      imageBase64,
      mimeType || "image/png"
    );
    console.log(`Analysis: ${analysis.analysis}`);
    console.log(
      `Generated ${analysis.variations?.length || 0} variations, ` +
        `${analysis.redesigns?.length || 0} redesigns, ` +
        `${analysis.futuristic ? 1 : 0} futuristic`
    );

    // --- Collect all prompts ---
    const imagePrompts: ImagePrompt[] = [];

    analysis.variations?.forEach((v) => {
      imagePrompts.push({ ...v, type: "variation" });
    });
    analysis.redesigns?.forEach((r) => {
      imagePrompts.push({ ...r, type: "redesign" });
    });
    if (analysis.futuristic) {
      imagePrompts.push({ ...analysis.futuristic, type: "futuristic" });
    }

    // --- STEP 2: Generate images (parallel with concurrency limit) ---
    console.log("\n========== STEP 2: GENERATING IMAGES ==========");
    console.log(`Total images to generate: ${imagePrompts.length}`);

    const CONCURRENCY = 3; // Generate 3 at a time
    const results: GeneratedImage[] = [];

    for (let i = 0; i < imagePrompts.length; i += CONCURRENCY) {
      const batch = imagePrompts.slice(i, i + CONCURRENCY);
      const batchResults = await Promise.allSettled(
        batch.map(async (ip, batchIndex) => {
          const index = i + batchIndex;
          console.log(
            `\n[${index + 1}/${imagePrompts.length}] ${ip.type}: ${ip.name}`
          );

          const imageUrl = await generateImage(
            imageBase64,
            mimeType || "image/png",
            ip.prompt,
            config
          );

          const result: GeneratedImage = {
            url: imageUrl || "",
            name: ip.name,
            description: ip.description,
            type: ip.type,
            keyChanges: ip.keyChanges,
            targetAudience: ip.targetAudience,
            success: !!imageUrl,
            error: imageUrl ? undefined : "All generation strategies failed",
          };

          if (imageUrl) {
            console.log(`  ✓ Generated: ${ip.name}`);
          } else {
            console.warn(`  ✗ Failed: ${ip.name}`);
          }

          return result;
        })
      );

      batchResults.forEach((r) => {
        if (r.status === "fulfilled") {
          results.push(r.value);
        } else {
          console.error("Batch item failed:", r.reason);
        }
      });

      // Delay between batches
      if (i + CONCURRENCY < imagePrompts.length) {
        await new Promise((r) => setTimeout(r, 500));
      }
    }

    const successCount = results.filter((r) => r.success).length;
    console.log(
      `\n✓ Step 2 completed: ${successCount}/${imagePrompts.length} images generated`
    );

    // --- Build response ---
    const descriptions = results.map(
      (r) =>
        `[${r.type.toUpperCase()}] ${r.name}\n` +
        `${r.description}\n` +
        `Key Changes: ${r.keyChanges}\n` +
        `Target: ${r.targetAudience}\n` +
        `Status: ${r.success ? "✓ Image generated" : "✗ " + r.error}`
    );

    return NextResponse.json({
      output: `Product Analysis:\n${analysis.analysis}\n\n${descriptions.join("\n\n")}`,
      images: results.filter((r) => r.success).map((r) => r.url),
      imageData: results,
      stats: {
        total: imagePrompts.length,
        successful: successCount,
        failed: imagePrompts.length - successCount,
      },
    });
  } catch (error: unknown) {
    console.error("API Error:", error);
    const message =
      error instanceof Error ? error.message : "Unknown error occurred";
    return NextResponse.json(
      { error: `Failed to generate content: ${message}` },
      { status: 500 }
    );
  }
}