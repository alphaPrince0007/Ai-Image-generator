// /**
//  * Deterministic accessory rules based on product category
//  * 
//  * Combines AI classification with rule-based logic for:
//  * - Stability: Same category = same accessory rules
//  * - Predictability: No AI randomness in accessory selection
//  * - Consistency: All products of same type get same treatment
//  */

// export interface AccessoryRules {
//   accessoryType: string;
//   placement: "inside" | "on_top" | "around" | "attached" | "none";
//   scaleRatio: number; // Scale of accessory relative to product (0.0 to 1.0)
//   heightMultiplier: number; // Height adjustment multiplier for accessory
// }

// export function getAccessoryRules(category: string): AccessoryRules | null {
//   const cat = category.toLowerCase();

//   if (cat.includes("candlestick") || cat.includes("candle holder")) {
//     return {
//       accessoryType: "taper candle",
//       placement: "inside",
//       scaleRatio: 0.6,
//       heightMultiplier: 1.5,
//     };
//   }

//   if (cat.includes("lamp")) {
//     return {
//       accessoryType: "light bulb",
//       placement: "inside",
//       scaleRatio: 0.8,
//       heightMultiplier: 1,
//     };
//   }

//   if (cat.includes("frame")) {
//     return {
//       accessoryType: "photo insert",
//       placement: "inside",
//       scaleRatio: 0.95,
//       heightMultiplier: 1,
//     };
//   }

//   if (cat.includes("vase")) {
//     return {
//       accessoryType: "flower stems",
//       placement: "inside",
//       scaleRatio: 0.7,
//       heightMultiplier: 1.8,
//     };
//   }

//   if (cat.includes("bottle")) {
//     return {
//       accessoryType: "liquid fill",
//       placement: "inside",
//       scaleRatio: 1,
//       heightMultiplier: 1,
//     };
//   }

//   if (cat.includes("chair") || cat.includes("sofa")) {
//     return {
//       accessoryType: "cushion",
//       placement: "on_top",
//       scaleRatio: 0.4,
//       heightMultiplier: 1,
//     };
//   }

//   return null;
// }
