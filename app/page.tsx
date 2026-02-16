"use client";

import { useState } from "react";
import Image from "next/image";

export default function Home() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [result, setResult] = useState("");
  const [generatedImages, setGeneratedImages] = useState<string[]>([]);
  const [imageData, setImageData] = useState<Array<{ url: string; name: string; description: string; type: string }>>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = e.target.files?.[0] || null;
    setFile(selected);

    if (selected) {
      const reader = new FileReader();
      reader.readAsDataURL(selected);
      reader.onloadend = () => {
        setPreview(reader.result as string);
      };
    }
  };

  const handleUpload = async () => {
    if (!file) return;

    setLoading(true);
    setResult("");
    setGeneratedImages([]);
    setImageData([]);
    setError("");

    const reader = new FileReader();
    reader.readAsDataURL(file);

    reader.onloadend = async () => {
      try {
        const base64String = reader.result?.toString() || "";
        const parts = base64String.split(",");
        const base64 = parts[1];
        
        // Extract MIME type from data URL format: data:mime/type;base64,data
        let mimeType = file.type || "image/png";
        if (parts[0]) {
          const mimeMatch = parts[0].match(/data:([^;]+)/);
          if (mimeMatch) {
            mimeType = mimeMatch[1];
          }
        }

        if (!base64) {
          throw new Error("Failed to process image");
        }

        const res = await fetch("/api/generate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageBase64: base64, mimeType }),
        });

        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error || "Something went wrong");
        }

        setResult(data.output || "");
        setGeneratedImages(data.images || []);
        setImageData(data.imageData || []);
      } catch (err: unknown) {
        if (err instanceof Error) {
          setError(err.message);
        } else {
          setError("An unknown error occurred");
        }
      } finally {
        setLoading(false);
      }
    };
  };

  return (
    <div className="p-10 max-w-3xl mx-auto">
      <h1 className="text-2xl font-bold mb-6">Product AI Generator</h1>

      <input 
        type="file" 
        accept="image/*" 
        onChange={handleFileChange}
        className="mb-4"
      />

      {preview && (
        <div className="mt-4 w-60 rounded shadow overflow-hidden">
          <Image
            src={preview}
            alt="Preview"
            width={240}
            height={240}
            className="rounded shadow object-cover"
            style={{ width: "100%", height: "auto" }}
          />
        </div>
      )}

      <button
        onClick={handleUpload}
        disabled={loading}
        className="bg-blue-500 text-white px-4 py-2 mt-4 disabled:bg-gray-400"
      >
        {loading ? "Generating..." : "Generate Ideas"}
      </button>

      {loading && (
        <p className="mt-4 text-gray-600">AI is analyzing your product... ⏳</p>
      )}

      {error && <p className="mt-4 text-red-500">{error}</p>}

      {result && (
        <div className="mt-6 p-4 border rounded whitespace-pre-wrap bg-gray-50">
          <h2 className="text-xl font-semibold mb-3">Analysis & Ideas</h2>
          <div className="whitespace-pre-wrap">{result}</div>
        </div>
      )}

      {generatedImages.length > 0 && (
        <div className="mt-6">
          <h2 className="text-xl font-semibold mb-4">Generated Product Images</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {imageData.length > 0 ? (
              // Display with metadata if available
              imageData.map((img, index) => (
                <div key={index} className="border rounded overflow-hidden shadow bg-white">
                  <div className="relative">
                    <Image
                      src={img.url}
                      alt={img.name}
                      width={300}
                      height={300}
                      className="w-full h-auto object-cover"
                      unoptimized
                    />
                    <div className="absolute top-2 left-2 bg-black bg-opacity-70 text-white text-xs px-2 py-1 rounded">
                      {img.type === "variation" ? "Variation" : img.type === "redesign" ? "Redesign" : "Futuristic"}
                    </div>
                  </div>
                  <div className="p-3">
                    <h3 className="font-semibold text-sm mb-1">{img.name}</h3>
                    <p className="text-xs text-gray-600 line-clamp-2">{img.description}</p>
                  </div>
                </div>
              ))
            ) : (
              // Fallback to simple display
              generatedImages.map((imageUrl, index) => (
                <div key={index} className="border rounded overflow-hidden shadow">
                  <Image
                    src={imageUrl}
                    alt={`Generated product ${index + 1}`}
                    width={300}
                    height={300}
                    className="w-full h-auto object-cover"
                    unoptimized
                  />
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
