// import sharp from "sharp";

// export type PlacementType = "inside" | "on_top" | "around" | "attached" | "none";

// export interface AddAccessoryOptions {
//   /** Background scene (no product) */
//   backgroundBuffer: Buffer;
//   /** Product cutout buffer (transparent PNG) */
//   productBuffer: Buffer;
//   /** Accessory image buffer (from AI generation or predefined PNG) */
//   accessoryBuffer: Buffer;
//   accessoryType: string;
//   placement: PlacementType;
//   /** Scale of accessory relative to product (0.0 to 1.0) */
//   scaleRatio: number;
//   /** Height adjustment multiplier for accessory */
//   heightMultiplier: number;
//   /** Product scale on canvas (0.0 to 1.0), default 0.75 */
//   productScalePercent?: number;
// }

// /**
//  * Adds an accessory to a composited image (background + product)
//  *
//  * Placement rules:
//  * - inside: Center align top cavity (candle in holder, flowers in vase, photo in frame)
//  * - on_top: Top anchor, small vertical offset (cushion on chair, book on table)
//  * - around: Base surrounding (stones around vase, leaves around base)
//  * - attached: Align to product anchor (bulb in lamp, strap on bag, lid on jar)
//  */
// export async function addAccessory({
//   backgroundBuffer,
//   productBuffer,
//   accessoryBuffer,
//   placement,
//   scaleRatio,
//   heightMultiplier,
//   productScalePercent = 0.75,
// }: AddAccessoryOptions): Promise<Buffer> {
//   const baseMeta = await sharp(backgroundBuffer).metadata();
//   const baseWidth = baseMeta.width || 1024;
//   const baseHeight = baseMeta.height || 1024;

//   const productMeta = await sharp(productBuffer).metadata();
//   const productWidth = productMeta.width || 512;
//   const productHeight = productMeta.height || 512;

//   // 1. Resize product and compute product rect
//   const targetHeight = Math.round(baseHeight * productScalePercent);
//   const aspectRatio = productWidth / productHeight;
//   const targetWidth = Math.round(targetHeight * aspectRatio);

//   const resizedProduct = await sharp(productBuffer)
//     .resize(targetWidth, targetHeight, {
//       fit: "contain",
//       background: { r: 0, g: 0, b: 0, alpha: 0 },
//     })
//     .toBuffer();

//   const productLeft = Math.round((baseWidth - targetWidth) / 2);
//   const bottomMargin = Math.round(baseHeight * 0.05);
//   const productTop = baseHeight - targetHeight - bottomMargin;
//   const productWidthOnCanvas = targetWidth;
//   const productHeightOnCanvas = targetHeight;

//   // 2. Resize accessory based on scaleRatio and heightMultiplier
//   const accessoryMeta = await sharp(accessoryBuffer).metadata();
//   const accessoryW = accessoryMeta.width || 256;
//   const accessoryH = accessoryMeta.height || 256;

//   // Accessory scale: relative to product height
//   const targetAccessoryHeight = Math.round(productHeightOnCanvas * scaleRatio * heightMultiplier);
//   const accessoryAspect = accessoryW / accessoryH;
//   const targetAccessoryWidth = Math.round(targetAccessoryHeight * accessoryAspect);

//   const resizedAccessory = await sharp(accessoryBuffer)
//     .resize(targetAccessoryWidth, targetAccessoryHeight, {
//       fit: "contain",
//       background: { r: 0, g: 0, b: 0, alpha: 0 },
//     })
//     .toBuffer();

//   // 3. Compute position based on placement
//   let accessoryLeft: number;
//   let accessoryTop: number;

//   switch (placement) {
//     case "inside": {
//       // Horizontally centered, anchor inside cavity (top 30–40% of product)
//       // Slight depth overlap: accessory sits slightly "in" the product
//       accessoryLeft = Math.round(productLeft + (productWidthOnCanvas - targetAccessoryWidth) / 2);
//       const cavityTop = productTop + Math.round(productHeightOnCanvas * 0.25); // Top cavity zone
//       accessoryTop = cavityTop + Math.round(productHeightOnCanvas * 0.05); // Slight overlap
//       break;
//     }

//     case "on_top": {
//       // Top anchor, small vertical offset above product
//       accessoryLeft = Math.round(productLeft + (productWidthOnCanvas - targetAccessoryWidth) / 2);
//       const offsetPx = Math.max(8, Math.round(productHeightOnCanvas * 0.02));
//       accessoryTop = productTop - targetAccessoryHeight + offsetPx;
//       break;
//     }

//     case "around": {
//       // Base surrounding - behind product layer, at bottom
//       accessoryLeft = Math.round(productLeft + (productWidthOnCanvas - targetAccessoryWidth) / 2);
//       const baseY = productTop + productHeightOnCanvas - Math.round(targetAccessoryHeight * 0.4);
//       accessoryTop = baseY;
//       break;
//     }

//     case "attached": {
//       // Predefined anchor: top-center for lamp bulb, etc.
//       accessoryLeft = Math.round(productLeft + (productWidthOnCanvas - targetAccessoryWidth) / 2);
//       accessoryTop = productTop - Math.round(targetAccessoryHeight * 0.3); // Slight overlap at top
//       break;
//     }

//     case "none":
//     default: {
//       // Fallback: center of product
//       accessoryLeft = Math.round(productLeft + (productWidthOnCanvas - targetAccessoryWidth) / 2);
//       accessoryTop = Math.round(productTop + (productHeightOnCanvas - targetAccessoryHeight) / 2);
//       break;
//     }
//   }

//   // Clamp to canvas
//   accessoryLeft = Math.max(0, Math.min(accessoryLeft, baseWidth - targetAccessoryWidth));
//   accessoryTop = Math.max(0, Math.min(accessoryTop, baseHeight - targetAccessoryHeight));

//   // 3. Composite with sharp
//   // "around" = accessory behind product; others = accessory on top of product
//   const composites: sharp.OverlayOptions[] =
//     placement === "around"
//       ? [
//           { input: resizedAccessory, left: accessoryLeft, top: accessoryTop, blend: "over" },
//           { input: resizedProduct, left: productLeft, top: productTop, blend: "over" },
//         ]
//       : [
//           { input: resizedProduct, left: productLeft, top: productTop, blend: "over" },
//           { input: resizedAccessory, left: accessoryLeft, top: accessoryTop, blend: "over" },
//         ];

//   const result = await sharp(backgroundBuffer)
//     .composite(composites)
//     .png()
//     .toBuffer();

//   return result;
// }
