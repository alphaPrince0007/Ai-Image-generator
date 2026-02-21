export const runtime = "nodejs";
export const maxDuration = 300;

import { NextResponse } from "next/server";
import JSZip from "jszip";

interface ImageItem {
  url: string;
  name: string;
  description: string;
  type: string;
  keywords: string[];
}

interface ZipRequest {
  productName: string;
  imageData: ImageItem[];
  includeMetadata?: boolean;
}

/**
 * POST /api/zip
 * Creates a ZIP file containing all generated product images
 *
 * Request Body:
 * {
 *   productName: string,
 *   imageData: ImageItem[],
 *   includeMetadata?: boolean
 * }
 *
 * Response: Binary ZIP file
 */
export async function POST(req: Request) {
  try {
    const body: ZipRequest = await req.json();
    const { productName, imageData, includeMetadata = false } = body;

    if (!productName || !imageData || imageData.length === 0) {
      return NextResponse.json(
        { error: "Missing productName or imageData" },
        { status: 400 },
      );
    }

    // Create ZIP archive
    const zip = new JSZip();

    // Create product folder
    const productFolder = zip.folder(
      productName.replace(/[^a-zA-Z0-9-_]/g, "_"),
    );
    if (!productFolder) {
      throw new Error("Failed to create product folder in ZIP");
    }

    // Create images folder
    const imagesFolder = productFolder.folder("images");
    if (!imagesFolder) {
      throw new Error("Failed to create images folder in ZIP");
    }

    // Create metadata array for tracking
    const metadata: any[] = [];

    // Extract and add each image to ZIP
    for (const img of imageData) {
      try {
        // Extract base64 data from data URL
        let base64Data = img.url;
        if (img.url.startsWith("data:")) {
          const matches = img.url.match(/,(.+)$/);
          if (matches) {
            base64Data = matches[1];
          }
        }

        // Determine file extension from URL or use png as default
        let extension = "png";
        if (img.url.includes("jpeg")) {
          extension = "jpg";
        } else if (img.url.includes("webp")) {
          extension = "webp";
        }

        // Create safe filename
        const safeFileName = img.name
          .toLowerCase()
          .replace(/[^a-zA-Z0-9-_]/g, "_")
          .replace(/_+/g, "_");

        // Add image to ZIP
        imagesFolder.file(
          `${safeFileName}.${extension}`,
          Buffer.from(base64Data, "base64"),
        );

        // Track metadata
        metadata.push({
          fileName: `${safeFileName}.${extension}`,
          originalName: img.name,
          type: img.type,
          description: img.description,
          keywords: img.keywords,
        });
      } catch (imgError) {
        console.error(`Failed to process image ${img.name}:`, imgError);
      }
    }

    // Add metadata JSON if requested
    if (includeMetadata) {
      productFolder.file("metadata.json", JSON.stringify(metadata, null, 2));
    }

    // Create README
    const readmeContent = `# ${productName} - Generated Product Images

## Contents
- images/ - All generated product images (${imageData.length} total)
- metadata.json - Image metadata (if included)

## Image Types
${[...new Set(imageData.map((img) => img.type))]
  .map(
    (type) =>
      `- ${type}: ${imageData.filter((img) => img.type === type).length} image(s)`,
  )
  .join("\n")}

## Generated At
${new Date().toISOString()}

## Modes Used
- CATALOG_STRICT: Clean studio background
- LIFESTYLE_REALISTIC: Realistic environment with surface grounding
- HERO_PREMIUM: Premium aesthetic with depth

All images maintain 100% product integrity with deterministic scaling.
`;

    productFolder.file("README.md", readmeContent);

    // Generate ZIP file
    const zipBuffer = await zip.generateAsync({ type: "nodebuffer" });

    // Return ZIP file as download
    const fileName = `${productName.replace(/[^a-zA-Z0-9-_]/g, "_")}_images.zip`;

    return new NextResponse(Uint8Array.from(zipBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="${fileName}"`,
        "Cache-Control": "no-cache, no-store, must-revalidate",
      },
    });
  } catch (err: any) {
    console.error("ZIP creation error:", err);
    return NextResponse.json(
      { error: err.message || "Failed to create ZIP file" },
      { status: 500 },
    );
  }
}

/**
 * GET /api/zip
 * Health check and documentation
 */
export async function GET() {
  return NextResponse.json({
    endpoint: "/api/zip",
    method: "POST",
    description: "Create a ZIP file containing all generated product images",
    requestBody: {
      productName: "string - Product name (used as folder name)",
      imageData: "ImageItem[] - Array of generated images",
      includeMetadata: "boolean (optional) - Include metadata.json file",
    },
    imageItemSchema: {
      url: "string - Base64 data URL or base64 string",
      name: "string - Image name (used as filename)",
      description: "string - Image description",
      type: "string - Image type (catalog, lifestyle, etc.)",
      keywords: "string[] - Associated keywords",
    },
    response: "Binary ZIP file with folder structure",
    examples: {
      requestBody: {
        productName: "Shiva Idol",
        imageData: [
          {
            url: "data:image/png;base64,iVBORw0KGGoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
            name: "catalog_view",
            description: "Catalog product view",
            type: "main",
            keywords: ["white", "studio"],
          },
        ],
        includeMetadata: true,
      },
      zipStructure: {
        "Shiva_Idol/": {
          "images/": [
            "catalog_view.png",
            "lifestyle_view.png",
            "marketing_hero.png",
          ],
          "metadata.json": "Image metadata",
          "README.md": "Package information",
        },
      },
    },
  });
}
