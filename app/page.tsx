"use client";

import { useState, useRef, useCallback } from "react";
import Image from "next/image";

// =====================================================
// TYPES
// =====================================================

type ImageVariationType =
  | "main"
  | "lifestyle"
  | "specification"
  | "marketing"
  | "detail";

interface ImageItem {
  url: string;
  name: string;
  description: string;
  type: ImageVariationType;
}

interface Dimensions {
  height: string;
  width: string;
  depth: string;
  weight: string;
}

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
  imageData: ImageItem[];
  productInfo: ProductInfo;
  dimensions: Dimensions;
}

type Step =
  | "idle"
  | "uploading"
  | "identify"
  | "cleaning"
  | "composition"
  | "done"
  | "error";

const STEPS: Record<Step, { label: string; icon: string; pct: number }> = {
  idle: { label: "Ready", icon: "🟢", pct: 0 },
  uploading: { label: "Uploading...", icon: "📤", pct: 15 },
  identify: { label: "Identifying product...", icon: "🔍", pct: 30 },
  cleaning: { label: "Cleaning background...", icon: "🔪", pct: 50 },
  composition: { label: "Composing images...", icon: "🎨", pct: 80 },
  done: { label: "Done!", icon: "✅", pct: 100 },
  error: { label: "Error", icon: "❌", pct: 0 },
};

// =====================================================
// COMPONENT
// =====================================================

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [dims, setDims] = useState<Dimensions>({
    height: "",
    width: "",
    depth: "",
    weight: "",
  });
  const [result, setResult] = useState<APIResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [err, setErr] = useState("");
  const [step, setStep] = useState<Step>("idle");
  const [lightbox, setLightbox] = useState<string | null>(null);

  const resultRef = useRef<HTMLDivElement>(null);

  const pick = useCallback((f: File) => {
    if (!f.type.startsWith("image/")) return setErr("Not an image");
    if (f.size > 20e6) return setErr("Max 20MB");
    setFile(f);
    setErr("");
    setResult(null);
    const r = new FileReader();
    r.readAsDataURL(f);
    r.onloadend = () => setPreview(r.result as string);
  }, []);

  const go = async () => {
    if (!file) return setErr("Select an image");
    setLoading(true);
    setErr("");
    setResult(null);
    setStep("uploading");
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onloadend = async () => {
      try {
        const b64 = reader.result?.toString().split(",")[1] || "";
        setStep("identify");
        const res = await fetch("/api/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            imageBase64: b64,
            mimeType: file.type,
            supportingText: text,
            dimensions:
              dims.height || dims.width || dims.depth ? dims : undefined,
          }),
        });
        if (!res.ok) throw new Error((await res.json()).error || "Failed");
        setStep("cleaning");
        const data: APIResponse = await res.json();
        setStep("composition");
        setResult(data);
        setStep("done");
        setTimeout(
          () => resultRef.current?.scrollIntoView({ behavior: "smooth" }),
          200,
        );
      } catch (e: any) {
        setErr(e.message);
        setStep("error");
      } finally {
        setLoading(false);
      }
    };
  };

  const dl = (url: string, name: string) => {
    const a = document.createElement("a");
    a.href = url;
    a.download = name.replace(/\s+/g, "_") + ".png";
    a.click();
  };

  const downloadZip = async () => {
    if (!result || !result.imageData) return;
    try {
      const response = await fetch("/api/zip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productName: result.productInfo?.productName || "product",
          imageData: result.imageData,
          includeMetadata: true,
        }),
      });

      if (!response.ok) throw new Error("ZIP creation failed");

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${result.productInfo?.productName || "product"}_images.zip`;
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      console.error("ZIP download error:", e);
      setErr("Failed to download ZIP");
    }
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-[#f9f7f3] via-[#fcfbf9] to-[#f5f0e8] text-[#2d2a26] font-sans">
      <header className="border-b border-[#e8dfd0] bg-white/80 backdrop-blur-xl sticky top-0 z-40 shadow-sm">
        <div className="max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-gradient-to-br from-[#d4a574] to-[#b8943e] rounded-xl flex items-center justify-center text-white font-bold text-xl">
              ✨
            </div>
            <h1 className="text-xl font-bold">
              ListingGen <span className="text-[#d4a574]">Pro</span>
            </h1>
          </div>
          <button
            onClick={go}
            disabled={loading || !file}
            className="bg-gradient-to-r from-[#d4a574] to-[#b8943e] text-white px-6 py-2.5 rounded-full font-bold hover:shadow-lg disabled:opacity-30"
          >
            {loading ? "Processing..." : "Generate 5 Images"}
          </button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-6 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-5 space-y-8">
            <section className="bg-white rounded-3xl p-8 shadow-lg border border-[#e8dfd0]">
              <h2 className="text-lg font-bold mb-6">Product Image</h2>
              <div
                onClick={() => document.getElementById("file-input")?.click()}
                className={`relative aspect-square rounded-2xl border-2 border-dashed transition-all cursor-pointer ${preview ? "border-transparent" : "border-[#e8dfd0] hover:border-[#d4a574]"}`}
              >
                {preview ? (
                  <Image
                    src={preview}
                    alt="Preview"
                    fill
                    className="object-contain p-4"
                  />
                ) : (
                  <div className="text-center p-8 flex flex-col items-center justify-center h-full">
                    <div className="w-16 h-16 bg-gradient-to-br from-[#d4a574] to-[#b8943e] rounded-2xl shadow-lg flex items-center justify-center mb-4 text-2xl">
                      📸
                    </div>
                    <p className="font-semibold">Upload Product Image</p>
                  </div>
                )}
                <input
                  id="file-input"
                  type="file"
                  className="hidden"
                  onChange={(e) =>
                    e.target.files?.[0] && pick(e.target.files[0])
                  }
                  accept="image/*"
                />
              </div>
              <div className="mt-8 space-y-6">
                <textarea
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder="Product details..."
                  className="w-full h-24 bg-[#fcfbf9] border border-[#e8dfd0] rounded-2xl p-4 text-sm outline-none"
                />
                <div className="grid grid-cols-2 gap-4">
                  {["height", "width", "depth", "weight"].map((k) => (
                    <input
                      key={k}
                      type="text"
                      value={dims[k as keyof Dimensions]}
                      onChange={(e) =>
                        setDims({ ...dims, [k]: e.target.value })
                      }
                      placeholder={k}
                      className="bg-[#fcfbf9] border border-[#e8dfd0] rounded-xl px-4 py-2 text-sm outline-none"
                    />
                  ))}
                </div>
              </div>
            </section>

            {loading && (
              <div className="bg-gradient-to-br from-[#2d2a26] to-[#1a1a1a] rounded-3xl p-8 text-white shadow-2xl">
                <div className="h-2 bg-white/10 rounded-full overflow-hidden mb-6">
                  <div
                    className="h-full bg-gradient-to-r from-[#d4a574] to-[#b8943e]"
                    style={{ width: `${STEPS[step].pct}%` }}
                  />
                </div>
                <div className="space-y-3">
                  {Object.entries(STEPS)
                    .filter(([k]) => k !== "idle" && k !== "error")
                    .map(([k, v]) => (
                      <div
                        key={k}
                        className={`flex items-center gap-3 ${step === k ? "opacity-100" : "opacity-40"}`}
                      >
                        <span>{v.icon}</span>
                        <span className="text-sm font-medium">{v.label}</span>
                      </div>
                    ))}
                </div>
              </div>
            )}

            {err && (
              <div className="bg-red-50 border border-red-200 rounded-2xl p-4 text-red-700 text-sm">
                {err}
              </div>
            )}
          </div>

          <div className="lg:col-span-7 space-y-12" ref={resultRef}>
            {result ? (
              <>
                {result.productInfo && (
                  <div className="bg-gradient-to-br from-[#d4a574]/10 to-[#b8943e]/10 rounded-3xl p-8 border border-[#d4a574]/20">
                    <div className="flex items-start justify-between gap-6">
                      <div className="flex-1">
                        <h3 className="text-2xl font-bold mb-4">
                          {result.productInfo.productName}
                        </h3>
                        <p className="text-[#6b665e] mb-4">
                          {result.productInfo.category}
                        </p>
                        <div className="space-y-2">
                          {result.productInfo.keyFeatures.map((f, i) => (
                            <div key={i} className="flex items-center gap-2">
                              <span className="text-[#d4a574] font-bold">
                                ✓
                              </span>
                              <span className="text-sm">{f}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                      <button
                        onClick={downloadZip}
                        className="flex items-center gap-2 px-6 py-3 bg-gradient-to-br from-[#d4a574] to-[#b8943e] text-white rounded-full font-semibold hover:shadow-lg hover:scale-105 transition-all whitespace-nowrap"
                      >
                        <span>📦</span>
                        <span>Download All</span>
                      </button>
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {result.imageData.map((img, i) => (
                    <div
                      key={i}
                      className="group bg-white rounded-3xl overflow-hidden border border-[#e8dfd0] shadow-lg hover:shadow-2xl transition-all"
                    >
                      <div
                        className="relative aspect-square bg-[#fcfbf9] cursor-zoom-in"
                        onClick={() => setLightbox(img.url)}
                      >
                        <Image
                          src={img.url}
                          alt={img.name}
                          fill
                          className="object-cover group-hover:scale-105 transition-transform"
                        />
                      </div>
                      <div className="p-6">
                        <div className="flex items-start justify-between gap-4 mb-2">
                          <h3 className="font-bold text-lg">{img.name}</h3>
                          <button
                            onClick={() => dl(img.url, img.name)}
                            className="p-2 hover:bg-[#fcfbf9] rounded-full"
                          >
                            📥
                          </button>
                        </div>
                        <p className="text-sm text-[#6b665e]">
                          {img.description}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="h-full min-h-[600px] flex flex-col items-center justify-center text-center p-12 bg-white rounded-[40px] border border-[#e8dfd0] border-dashed">
                <div className="w-24 h-24 bg-gradient-to-br from-[#d4a574] to-[#b8943e] rounded-full flex items-center justify-center text-4xl mb-6">
                  ✨
                </div>
                <h2 className="text-2xl font-bold mb-2">
                  Create 5 Perfect Images
                </h2>
                <p className="text-[#6b665e]">
                  Upload your product and generate unbeatable marketing assets
                  with strict immutability and realistic placement.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {lightbox && (
        <div
          className="fixed inset-0 z-50 bg-black/95 backdrop-blur-xl flex items-center justify-center p-8"
          onClick={() => setLightbox(null)}
        >
          <div className="relative w-full max-w-5xl aspect-square">
            <Image
              src={lightbox}
              alt="Enlarged"
              fill
              className="object-contain"
            />
          </div>
          <button className="absolute top-8 right-8 text-white text-4xl">
            &times;
          </button>
        </div>
      )}
    </main>
  );
}
