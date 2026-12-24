"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useT } from "#i18n";
import { Camera } from "lucide-react";
import { Avatar } from "@/components/dashboard/Avatar";
import { uploadImage } from "@/lib/upload-image";

export function AvatarUpload({
  name,
  image,
  size = 96,
  onUploaded,
}: {
  name: string;
  image: string | null;
  size?: number;
  onUploaded?: (image: string) => void;
}) {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const upload = async (file: File) => {
    setBusy(true);
    setError("");
    const { url, error: problem } = await uploadImage("/api/avatar", file);
    setBusy(false);
    if (problem !== undefined) return setError(problem);
    onUploaded?.(url);
    router.refresh();
  };

  return (
    <div className="flex flex-col items-start gap-2">
      <button
        type="button"
        onClick={() => input.current?.click()}
        disabled={busy}
        aria-label={t(image ? "Promijeni sliku" : "Dodaj sliku")}
        className="group relative rounded-full border border-transparent p-1 hover:border-accent-500 disabled:opacity-60"
      >
        <Avatar name={name} image={image} size={size} />
        <span className="absolute right-1 bottom-1 grid size-8 place-items-center rounded-full bg-accent-500 text-white">
          <Camera className="size-4" aria-hidden />
        </span>
      </button>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])}
      />
      {error && <p className="text-sm text-hot-ink">{t(error)}</p>}
    </div>
  );
}
