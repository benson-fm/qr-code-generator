import { NextRequest, NextResponse } from "next/server";
import QRCode from "qrcode";

export const runtime = "nodejs";

function isValidUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  let body: unknown;

  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid request body" },
      { status: 400 }
    );
  }

  if (
    typeof body !== "object" ||
    body === null ||
    !("url" in body) ||
    typeof (body as Record<string, unknown>).url !== "string"
  ) {
    return NextResponse.json(
      { error: "Missing required field: url" },
      { status: 400 }
    );
  }

  const url = ((body as Record<string, unknown>).url as string).trim();

  if (!url) {
    return NextResponse.json({ error: "URL cannot be empty" }, { status: 400 });
  }

  if (!isValidUrl(url)) {
    return NextResponse.json(
      {
        error:
          "Invalid URL. Please enter a valid http:// or https:// URL.",
      },
      { status: 422 }
    );
  }

  // Enforce a reasonable max length to prevent abuse
  if (url.length > 2048) {
    return NextResponse.json(
      { error: "URL is too long (max 2048 characters)" },
      { status: 422 }
    );
  }

  try {
    // Generate QR code as a data URL (PNG, base64-encoded)
    // margin:2 gives a quiet zone around the QR code; scale:10 gives 10px per module
    // at the default 33-module size this produces a ~330px image before scaling
    const dataUrl = await QRCode.toDataURL(url, {
      errorCorrectionLevel: "M",
      margin: 2,
      scale: 10,
      color: {
        dark: "#000000",
        light: "#ffffff",
      },
    });

    return NextResponse.json({ dataUrl });
  } catch (err) {
    // Log full error server-side but return a generic message to the client
    console.error("[/api/qr] QR generation failed:", err);
    return NextResponse.json(
      { error: "QR code generation failed" },
      { status: 500 }
    );
  }
}
