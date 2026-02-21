// import sharp from "sharp";

// /**
//  * Composites product onto background with deterministic scaling
//  * 
//  * @param backgroundBase64 - Base64 encoded background image
//  * @param productBase64 - Base64 encoded product image (should be transparent PNG)
//  * @param scalePercent - Scale factor (0.0 to 1.0), e.g., 0.75 = 75% of background height
//  * @returns Base64 encoded final composited image
//  */
// export async function compositeProduct({
//   backgroundBase64,
//   productBase64,
//   scalePercent = 0.75,
// }: {
//   backgroundBase64: string;
//   productBase64: string;
//   scalePercent?: number;
// }): Promise<string> {
//   // 1. Convert base64 to buffer
//   const backgroundBuffer = Buffer.from(backgroundBase64, "base64");
//   const productBuffer = Buffer.from(productBase64, "base64");

//   // Get background dimensions
//   const bgMetadata = await sharp(backgroundBuffer).metadata();
//   const bgWidth = bgMetadata.width || 1024;
//   const bgHeight = bgMetadata.height || 1024;

//   // Get product dimensions
//   const productMetadata = await sharp(productBuffer).metadata();
//   const productWidth = productMetadata.width || 512;
//   const productHeight = productMetadata.height || 512;

//   // 2. Resize product to scalePercent of background height
//   // Maintain aspect ratio
//   const targetHeight = Math.round(bgHeight * scalePercent);
//   const aspectRatio = productWidth / productHeight;
//   const targetWidth = Math.round(targetHeight * aspectRatio);

//   const resizedProduct = await sharp(productBuffer)
//     .resize(targetWidth, targetHeight, {
//       fit: "contain",
//       background: { r: 0, g: 0, b: 0, alpha: 0 },
//     })
//     .toBuffer();

//   // 3. Generate ultra-soft blurred shadow
//   // Extract alpha channel and create shadow
//   const shadowBuffer = await sharp(resizedProduct)
//     .extractChannel("alpha")
//     .blur(25) // Ultra-soft blur
//     .modulate({ brightness: 0.2 }) // Very subtle shadow (20% opacity)
//     .toBuffer();

//   // Create shadow layer with offset
//   const shadowWidth = targetWidth + 40; // Add padding for blur
//   const shadowHeight = targetHeight + 40;
//   const shadowLayer = await sharp({
//     create: {
//       width: shadowWidth,
//       height: shadowHeight,
//       channels: 4,
//       background: { r: 0, g: 0, b: 0, alpha: 0 },
//     },
//   })
//     .composite([
//       {
//         input: shadowBuffer,
//         left: 20, // Center shadow in padded area
//         top: 20,
//         blend: "over",
//       },
//     ])
//     .png()
//     .toBuffer();

//   // 4. Calculate position
//   // Center horizontally
//   const left = Math.round((bgWidth - targetWidth) / 2);
  
//   // Position slightly above bottom (5% margin from bottom)
//   const bottomMargin = Math.round(bgHeight * 0.05);
//   const top = bgHeight - targetHeight - bottomMargin;

//   // Shadow offset (slightly below product)
//   const shadowLeft = Math.round((bgWidth - shadowWidth) / 2);
//   const shadowTop = top + 8; // 8px below product

//   // 5. Composite everything
//   const finalImage = await sharp(backgroundBuffer)
//     .composite([
//       // Shadow layer first (behind product)
//       {
//         input: shadowLayer,
//         left: shadowLeft,
//         top: shadowTop,
//         blend: "over",
//       },
//       // Product on top
//       {
//         input: resizedProduct,
//         left,
//         top,
//         blend: "over",
//       },
//     ])
//     .png()
//     .toBuffer();

//   // 6. Return final image as base64
//   return finalImage.toString("base64");
// }
