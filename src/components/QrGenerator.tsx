"use client";

import { useState, useRef, useCallback } from "react";

type Status = "idle" | "loading" | "success" | "error";

export default function QrGenerator() {
  const [inputUrl, setInputUrl] = useState("");
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [errorMsg, setErrorMsg] = useState("");
  const [generatedUrl, setGeneratedUrl] = useState("");
  const imgRef = useRef<HTMLImageElement>(null);

  const handleGenerate = useCallback(async () => {
    const trimmed = inputUrl.trim();
    if (!trimmed) {
      setErrorMsg("Please enter a URL.");
      setStatus("error");
      return;
    }

    setStatus("loading");
    setErrorMsg("");
    setQrDataUrl(null);

    try {
      const res = await fetch("/api/qr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: trimmed }),
      });

      const data: { dataUrl?: string; error?: string } = await res.json();

      if (!res.ok || !data.dataUrl) {
        setErrorMsg(data.error ?? "Something went wrong. Please try again.");
        setStatus("error");
        return;
      }

      setQrDataUrl(data.dataUrl);
      setGeneratedUrl(trimmed);
      setStatus("success");
    } catch {
      setErrorMsg("Network error. Please check your connection and try again.");
      setStatus("error");
    }
  }, [inputUrl]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") handleGenerate();
  };

  const downloadPng = () => {
    if (!qrDataUrl) return;
    const link = document.createElement("a");
    link.href = qrDataUrl;
    link.download = "qrcode.png";
    link.click();
  };

  const downloadPdf = async () => {
    if (!qrDataUrl) return;

    // jsPDF is large — import it only when the user actually wants a PDF
    const { jsPDF } = await import("jspdf");

    // The QR image is square. We'll fit it onto an A4 page centered with margins.
    const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

    const pageWidth = doc.internal.pageSize.getWidth();   // 210 mm
    const pageHeight = doc.internal.pageSize.getHeight(); // 297 mm

    // Determine image dimensions from the img element
    const img = imgRef.current;
    const naturalSize = img ? img.naturalWidth : 330; // fallback: ~330px
    const pxPerMm = naturalSize / 100; // treat QR as 100mm square on the page
    void pxPerMm; // used only for reference; we hard-code 100mm

    const qrSizeMm = 100; // QR printed at 100mm x 100mm
    const xOffset = (pageWidth - qrSizeMm) / 2;
    const yOffset = (pageHeight - qrSizeMm) / 2 - 20; // slightly above center

    // Add a title
    doc.setFontSize(14);
    doc.setFont("helvetica", "bold");
    doc.text("QR Code", pageWidth / 2, yOffset - 10, { align: "center" });

    // Add the QR image — jsPDF accepts a base64 PNG data URL directly
    doc.addImage(qrDataUrl, "PNG", xOffset, yOffset, qrSizeMm, qrSizeMm);

    // Add the URL below the QR code, word-wrapped
    doc.setFontSize(9);
    doc.setFont("helvetica", "normal");
    doc.setTextColor(80, 80, 80);
    const urlLines = doc.splitTextToSize(generatedUrl, qrSizeMm + 20);
    doc.text(urlLines, pageWidth / 2, yOffset + qrSizeMm + 8, {
      align: "center",
    });

    doc.save("qrcode.pdf");
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-lg">
        {/* Header */}
        <div className="text-center mb-10">
          <h1 className="text-3xl font-bold text-gray-900 tracking-tight">
            QR Code Generator
          </h1>
          <p className="mt-2 text-gray-500 text-sm">
            Paste any URL below to generate a downloadable QR code.
          </p>
        </div>

        {/* Input card */}
        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6">
          <label
            htmlFor="url-input"
            className="block text-sm font-medium text-gray-700 mb-2"
          >
            URL
          </label>
          <input
            id="url-input"
            type="url"
            value={inputUrl}
            onChange={(e) => {
              setInputUrl(e.target.value);
              if (status === "error") {
                setStatus("idle");
                setErrorMsg("");
              }
            }}
            onKeyDown={handleKeyDown}
            placeholder="https://example.com"
            className="w-full rounded-lg border border-gray-300 px-4 py-2.5 text-sm text-gray-900 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:border-transparent transition"
            disabled={status === "loading"}
            aria-describedby={status === "error" ? "url-error" : undefined}
          />

          {status === "error" && (
            <p id="url-error" className="mt-2 text-sm text-red-600">
              {errorMsg}
            </p>
          )}

          <button
            onClick={handleGenerate}
            disabled={status === "loading"}
            className="mt-4 w-full bg-indigo-600 hover:bg-indigo-700 disabled:bg-indigo-400 text-white font-semibold rounded-lg py-2.5 text-sm transition focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
          >
            {status === "loading" ? "Generating..." : "Generate QR Code"}
          </button>
        </div>

        {/* QR result */}
        {status === "success" && qrDataUrl && (
          <div className="mt-6 bg-white rounded-2xl shadow-sm border border-gray-200 p-6 flex flex-col items-center">
            <div className="w-64 h-64 flex items-center justify-center">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                ref={imgRef}
                src={qrDataUrl}
                alt="Generated QR code"
                className="w-full h-full object-contain"
                draggable={false}
              />
            </div>

            <p className="mt-3 text-xs text-gray-400 break-all text-center max-w-xs">
              {generatedUrl}
            </p>

            <div className="mt-5 flex gap-3 w-full">
              <button
                onClick={downloadPng}
                className="flex-1 border border-gray-300 hover:border-gray-400 hover:bg-gray-50 text-gray-700 font-medium rounded-lg py-2.5 text-sm transition focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
              >
                Download PNG
              </button>
              <button
                onClick={downloadPdf}
                className="flex-1 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg py-2.5 text-sm transition focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:ring-offset-2"
              >
                Download PDF
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
