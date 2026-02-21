"use client";

import { useState, useRef, useCallback } from "react";
import Image from "next/image";
import JSZip from "jszip";

// =====================================================
// TYPES
// =====================================================

type ImageVariationType = "main" | "lifestyle" | "specification" | "marketing" | "detail";

interface ImageItem {
  url: string;
  name: string;
  description: string;
  type: ImageVariationType;
}

interface Dimensions { height: string; width: string; depth: string; weight: string; }

interface ProductInfo {
  productName: string;
  category: string;
  keyFeatures: string[];
  suggestedEnvironment: string;
  dominantColor: string;
  isLightColor: boolean;
}

interface APIResponse {
  success: boolean;
  textOutput: string;
  parsedContent: any;
  images: { name: string; url: string }[];
  imageData: ImageItem[];
  dimensions: Dimensions;
  productInfo: ProductInfo;
  featureHighlights: string[];
  bannerHeadlines: Record<string, string>;
}

type Step = "idle" | "uploading" | "identify" | "bg" | "text" | "images" | "banners" | "done" | "error";

const STEPS: Record<Step, { label: string; icon: string; pct: number }> = {
  idle: { label: "Ready", icon: "🟢", pct: 0 },
  uploading: { label: "Uploading...", icon: "📤", pct: 8 },
  identify: { label: "Identifying product...", icon: "🔍", pct: 20 },
  bg: { label: "Removing background...", icon: "🔪", pct: 35 },
  text: { label: "Writing SEO copy...", icon: "✍️", pct: 50 },
  images: { label: "Generating 5 images...", icon: "📸", pct: 75 },
  banners: { label: "Creating overlays...", icon: "🎨", pct: 90 },
  done: { label: "Done!", icon: "✅", pct: 100 },
  error: { label: "Error", icon: "❌", pct: 0 },
};

// =====================================================
// COLOR UTILITIES
// =====================================================

function productColorToHex(colorName: string): string {
  const map: Record<string, string> = {
    gold: "#d4a574", "polished gold": "#d4a84b", "champagne gold": "#e8c68e",
    silver: "#c0c0c0", chrome: "#d8d8d8", black: "#1a1a1a",
    white: "#f5f5f0", cream: "#f0e8d8", beige: "#d4c5a9",
    crystal: "#e8e5e0", "crystal clear": "#e0ddd5", glass: "#d8d5d0",
    bronze: "#a0784c", copper: "#b87333", brass: "#cd9b1d",
    wood: "#8b6914", marble: "#e8e0d0", ceramic: "#f0ebe0",
    blue: "#4a6fa5", red: "#a04040", green: "#5a8a5a",
  };
  const lower = colorName.toLowerCase().trim();
  for (const [key, hex] of Object.entries(map)) {
    if (lower.includes(key)) return hex;
  }
  return "#d4a574";
}

function makeGradientColors(productColors: Record<string, string>, isLightColor: boolean): any {
  const dominant = productColors.Dominant || productColors.dominant || "gold";
  const hex = productColorToHex(dominant);
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);

  if (isLightColor) {
    return {
      light: `rgb(${Math.max(r - 80, 20)}, ${Math.max(g - 75, 15)}, ${Math.max(b - 65, 10)})`,
      mid: `rgb(${Math.max(r - 40, 40)}, ${Math.max(g - 35, 35)}, ${Math.max(b - 25, 30)})`,
      dark: `rgb(${Math.max(r - 120, 10)}, ${Math.max(g - 120, 10)}, ${Math.max(b - 100, 10)})`,
      warmLight: `rgb(${Math.max(r - 60, 30)}, ${Math.max(g - 55, 25)}, ${Math.max(b - 40, 20)})`,
      warmDark: `rgb(${Math.max(r - 100, 15)}, ${Math.max(g - 100, 15)}, ${Math.max(b - 80, 10)})`,
      accent: hex,
      surface: `rgb(${Math.max(r - 60, 40)}, ${Math.max(g - 60, 35)}, ${Math.max(b - 50, 30)})`,
    };
  } else {
    return {
      light: `rgb(${Math.min(r + 80, 250)}, ${Math.min(g + 75, 245)}, ${Math.min(b + 65, 240)})`,
      mid: `rgb(${Math.min(r + 40, 230)}, ${Math.min(g + 35, 220)}, ${Math.min(b + 25, 210)})`,
      dark: `rgb(${Math.max(r - 60, 20)}, ${Math.max(g - 65, 15)}, ${Math.max(b - 50, 10)})`,
      warmLight: `rgb(${Math.min(r + 60, 248)}, ${Math.min(g + 55, 242)}, ${Math.min(b + 40, 232)})`,
      warmDark: `rgb(${Math.max(r - 40, 30)}, ${Math.max(g - 50, 20)}, ${Math.max(b - 45, 15)})`,
      accent: hex,
      surface: `rgb(${Math.max(r - 20, 40)}, ${Math.max(g - 25, 35)}, ${Math.max(b - 20, 30)})`,
    };
  }
}

// =====================================================
// PREMIUM BANNER ENGINE WITH FEATURE OVERLAYS
// =====================================================

class PremiumBannerEngine {
  private c: HTMLCanvasElement;
  private x: CanvasRenderingContext2D;
  private W: number;
  private H: number;

  constructor(cv: HTMLCanvasElement, w = 1200, h = 1200) {
    this.c = cv; this.W = w; this.H = h;
    cv.width = w; cv.height = h;
    this.x = cv.getContext("2d")!;
  }

  private loadImg(s: string): Promise<HTMLImageElement> {
    return new Promise((r, j) => {
      const i = new window.Image(); i.crossOrigin = "anonymous";
      i.onload = () => r(i); i.onerror = j; i.src = s;
    });
  }

  private drawProduct(img: HTMLImageElement, cx: number, cy: number, maxH: number) {
    const h = maxH; const w = h * (img.width / img.height);
    const x = cx - w / 2; const y = cy - h / 2;
    this.x.drawImage(img, x, y, w, h);
    return { x, y, w, h };
  }

  private realisticShadow(px: number, py: number, pw: number, ph: number, intensity = 0.4) {
    const ctx = this.x;
    const shadowY = py + ph;
    
    const contactGradient = ctx.createRadialGradient(
      px + pw / 2, shadowY, pw * 0.08,
      px + pw / 2, shadowY + 6, pw * 0.32
    );
    contactGradient.addColorStop(0, `rgba(0, 0, 0, ${intensity})`);
    contactGradient.addColorStop(0.6, `rgba(0, 0, 0, ${intensity * 0.4})`);
    contactGradient.addColorStop(1, "rgba(0, 0, 0, 0)");
    
    ctx.fillStyle = contactGradient;
    ctx.fillRect(px - pw * 0.3, shadowY - 2, pw * 1.6, 16);

    const ambientGradient = ctx.createRadialGradient(
      px + pw / 2, py + ph * 0.5, pw * 0.05,
      px + pw / 2, py + ph * 0.5, pw * 0.45
    );
    ambientGradient.addColorStop(0, `rgba(0, 0, 0, ${intensity * 0.1})`);
    ambientGradient.addColorStop(1, "rgba(0, 0, 0, 0)");
    
    ctx.fillStyle = ambientGradient;
    ctx.fillRect(px - pw * 0.25, py - ph * 0.15, pw * 1.5, ph * 1.4);
  }

  async featureOverlay(src: string, features: string[], colors: any) {
    const img = await this.loadImg(src);
    const ctx = this.x;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, this.W, this.H);
    const p = this.drawProduct(img, this.W * 0.35, this.H * 0.5, this.H * 0.8);
    this.realisticShadow(p.x, p.y, p.w, p.h, 0.25);
    const featureX = this.W * 0.62;
    const featureStartY = this.H * 0.15;
    const featureGap = this.H * 0.15;
    features.slice(0, 5).forEach((f, i) => {
      const y = featureStartY + i * featureGap;
      ctx.fillStyle = colors.accent;
      ctx.beginPath(); ctx.arc(featureX - 40, y + 20, 25, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.font = `bold ${Math.floor(this.W / 40)}px Arial`;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.fillText(`${i + 1}`, featureX - 40, y + 20);
      ctx.fillStyle = colors.dark;
      ctx.font = `600 ${Math.floor(this.W / 35)}px 'Segoe UI', sans-serif`;
      ctx.textAlign = "left"; ctx.fillText(f, featureX + 20, y + 20);
    });
  }

  url(): string { return this.c.toDataURL("image/png", 1.0); }
}

// =====================================================
// COMPONENT
// =====================================================

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [dims, setDims] = useState<Dimensions>({ height: "", width: "", depth: "", weight: "" });
  const [result, setResult] = useState<APIResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [step, setStep] = useState<Step>("idle");
  const [lightbox, setLightbox] = useState<string | null>(null);
  const [banners, setBanners] = useState<{ url: string; name: string; desc: string }[]>([]);

  const resultRef = useRef<HTMLDivElement>(null);
  const cvRef = useRef<HTMLCanvasElement>(null);

  const pick = useCallback((f: File) => {
    if (!f.type.startsWith("image/")) return setErr("Not an image");
    if (f.size > 20e6) return setErr("Max 20MB");
    setFile(f); setErr(""); setResult(null); setBanners([]);
    const r = new FileReader(); r.readAsDataURL(f);
    r.onloadend = () => setPreview(r.result as string);
  }, []);

  const go = async () => {
    if (!file) return setErr("Select an image");
    setLoading(true); setErr(""); setResult(null); setBanners([]); setStep("uploading");
    const reader = new FileReader(); reader.readAsDataURL(file);
    reader.onloadend = async () => {
      try {
        const b64 = reader.result?.toString().split(",")[1] || "";
        setStep("identify");
        const res = await fetch("/api/image/process", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageBase64: b64,
            mimeType: file.type,
            prompt: text,
            height: dims.height,
            width: dims.width,
            depth: dims.depth,
          }),
        });
        if (!res.ok) throw new Error((await res.json()).error || "Failed");
        setStep("images");
        const data: APIResponse = await res.json();
        setResult(data);
        setStep("done");
        setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth" }), 200);
      } catch (e: any) {
        setErr(e.message);
        setStep("error");
      } finally {
        setLoading(false);
      }
    };
  };

  const dl = (url: string, name: string) => {
    const a = document.createElement("a"); a.href = url;
    a.download = name.replace(/\s+/g, "_") + ".png"; a.click();
  };

  const downloadAllImages = async () => {
    if (!result) return;
    const images = result.images ?? result.imageData?.map((img) => ({ url: img.url, name: img.name })) ?? [];
    if (images.length === 0) return;

    const zip = new JSZip();
    const promises = images.map(async (img, index) => {
      try {
        const response = await fetch(img.url);
        const blob = await response.blob();
        const filename = `${index + 1}_${img.name.replace(/\s+/g, "_")}.png`;
        zip.file(filename, blob);
      } catch (error) {
        console.error(`Failed to download ${img.name}:`, error);
      }
    });

    await Promise.all(promises);
    const zipBlob = await zip.generateAsync({ type: "blob" });
    const url = URL.createObjectURL(zipBlob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "product_images.zip";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-[#f9f7f3] via-[#fcfbf9] to-[#f5f0e8] text-[#2d2a26] font-sans">
      <canvas ref={cvRef} className="hidden" />
      <header className="border-b border-[#e8dfd0] bg-white/80 backdrop-blur-xl sticky top-0 z-40 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-[#d4a574] to-[#b8943e] rounded-xl flex items-center justify-center text-white font-bold text-xl">✨</div>
            <h1 className="text-xl font-bold">ListingGen <span className="text-[#d4a574]">Pro</span></h1>
          </div>
          <button onClick={go} disabled={loading || !file} className="bg-gradient-to-r from-[#d4a574] to-[#b8943e] text-white px-6 py-2.5 rounded-full font-bold hover:shadow-lg disabled:opacity-30">
            {loading ? "Processing..." : "Generate 5 Images"}
          </button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-5 space-y-8">
            <section className="bg-white rounded-3xl p-8 shadow-lg border border-[#e8dfd0]">
              <h2 className="text-lg font-bold mb-6">Product Image</h2>
              <div onClick={() => document.getElementById("file-input")?.click()} className={`relative aspect-square rounded-2xl border-2 border-dashed transition-all cursor-pointer ${preview ? "border-transparent" : "border-[#e8dfd0] hover:border-[#d4a574]"}`}>
                {preview ? <Image src={preview} alt="Preview" fill className="object-contain p-4" /> : <div className="text-center p-8 flex flex-col items-center justify-center h-full"><div className="w-16 h-16 bg-gradient-to-br from-[#d4a574] to-[#b8943e] rounded-2xl shadow-lg flex items-center justify-center mb-4 text-2xl">📸</div><p className="font-semibold">Upload Product Image</p></div>}
                <input id="file-input" type="file" className="hidden" onChange={e => e.target.files?.[0] && pick(e.target.files[0])} accept="image/*" />
              </div>
              <div className="mt-8 space-y-6">
                <textarea value={text} onChange={e => setText(e.target.value)} placeholder="Product details..." className="w-full h-24 bg-[#fcfbf9] border border-[#e8dfd0] rounded-2xl p-4 text-sm outline-none" />
                <div className="grid grid-cols-2 gap-4">
                  {["height", "width", "depth", "weight"].map(k => <input key={k} type="text" value={dims[k as keyof Dimensions]} onChange={e => setDims({...dims, [k]: e.target.value})} placeholder={k} className="bg-[#fcfbf9] border border-[#e8dfd0] rounded-xl px-4 py-2 text-sm outline-none" />)}
                </div>
              </div>
            </section>
            {loading && <div className="bg-gradient-to-br from-[#2d2a26] to-[#1a1a1a] rounded-3xl p-8 text-white shadow-2xl"><div className="h-2 bg-white/10 rounded-full overflow-hidden mb-6"><div className="h-full bg-gradient-to-r from-[#d4a574] to-[#b8943e]" style={{ width: `${STEPS[step].pct}%` }} /></div><div className="space-y-3">{Object.entries(STEPS).filter(([k]) => k !== "idle" && k !== "error").map(([k, v]) => <div key={k} className={`flex items-center gap-3 ${step === k ? "opacity-100" : "opacity-40"}`}><span>{v.icon}</span><span className="text-sm font-medium">{v.label}</span></div>)}</div></div>}
          </div>

          <div className="lg:col-span-7 space-y-12" ref={resultRef}>
            {result ? (
              <>
                {result.productInfo && <div className="bg-gradient-to-br from-[#d4a574]/10 to-[#b8943e]/10 rounded-3xl p-8 border border-[#d4a574]/20"><h3 className="text-2xl font-bold mb-4">{result.productInfo.productName}</h3><p className="text-[#6b665e] mb-4">{result.productInfo.category}</p><div className="space-y-2">{result.productInfo.keyFeatures.map((f, i) => <div key={i} className="flex items-center gap-2"><span className="text-[#d4a574] font-bold">✓</span><span className="text-sm">{f}</span></div>)}</div></div>}
                <div className="flex justify-center">
                  <button onClick={downloadAllImages} className="bg-gradient-to-r from-[#d4a574] to-[#b8943e] text-white px-8 py-3 rounded-full font-bold hover:shadow-lg flex items-center gap-2">
                    📦 Download All Images (ZIP)
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {(result.images ?? result.imageData?.map((img) => ({ url: img.url, name: img.name })) ?? []).map((img, i) => (
                    <div key={i} className="group bg-white rounded-3xl overflow-hidden border border-[#e8dfd0] shadow-lg hover:shadow-2xl transition-all">
                      <div className="relative aspect-square bg-[#fcfbf9] cursor-zoom-in" onClick={() => setLightbox(img.url)}><Image src={img.url} alt={img.name} fill className="object-cover group-hover:scale-105 transition-transform" /></div>
                      <div className="p-6"><div className="flex items-start justify-between gap-4 mb-2"><h3 className="font-bold text-lg">{img.name}</h3><button onClick={() => dl(img.url, img.name)} className="p-2 hover:bg-[#fcfbf9] rounded-full">📥</button></div></div>
                    </div>
                  ))}
                </div>
              </>
            ) : <div className="h-full min-h-[600px] flex flex-col items-center justify-center text-center p-12 bg-white rounded-[40px] border border-[#e8dfd0] border-dashed"><div className="w-24 h-24 bg-gradient-to-br from-[#d4a574] to-[#b8943e] rounded-full flex items-center justify-center text-4xl mb-6">✨</div><h2 className="text-2xl font-bold mb-2">Create 5 Perfect Images</h2><p className="text-[#6b665e]">Upload your product and generate unbeatable marketing assets with strict immutability and realistic placement.</p></div>}
          </div>
        </div>
      </div>
      {lightbox && <div className="fixed inset-0 z-50 bg-black/95 backdrop-blur-xl flex items-center justify-center p-8" onClick={() => setLightbox(null)}><div className="relative w-full max-w-5xl aspect-square"><Image src={lightbox} alt="Enlarged" fill className="object-contain" /></div><button className="absolute top-8 right-8 text-white text-4xl">&times;</button></div>}
    </main>
  );
}
