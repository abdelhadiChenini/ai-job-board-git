import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { isR2Configured, uploadAudioToR2 } from "@/lib/r2";

const MAX_AUDIO_SECONDS = 60;

export async function POST(request: Request) {
  const session = await getServerSession(authOptions);
  if (!session?.user?.id) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  if (!isR2Configured()) {
    return NextResponse.json(
      { error: "Audio storage is not configured.", configured: false },
      { status: 503 },
    );
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid upload request." }, { status: 400 });
  }

  const file = form.get("file");
  const durationRaw = form.get("durationSec");
  const durationSec = Number(durationRaw);

  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ error: "No audio file was provided." }, { status: 400 });
  }
  if (!Number.isFinite(durationSec) || durationSec < 0 || durationSec > MAX_AUDIO_SECONDS + 1) {
    return NextResponse.json(
      { error: "Voice sample must be 60 seconds or shorter." },
      { status: 400 },
    );
  }
  if (file.size > 4 * 1024 * 1024) {
    return NextResponse.json({ error: "Audio sample must be 4MB or smaller." }, { status: 413 });
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const uploaded = await uploadAudioToR2(
      buffer,
      file.type || "audio/webm",
      `${session.user.id}-${Math.round(durationSec)}s.webm`,
    );
    return NextResponse.json({
      audioUrl: uploaded.url,
      audioDurationSec: Math.round(durationSec),
    });
  } catch (error) {
    console.error("[assessments] audio upload failed:", error);
    return NextResponse.json(
      { error: "Could not upload the voice sample. You can still submit your written answers." },
      { status: 502 },
    );
  }
}
